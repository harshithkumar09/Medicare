import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import {
  createDoctor,
  createService,
  deleteDoctor,
  deleteService,
  getAdminCredentialByEmail,
  hasClaimedAdminCredential,
  listDoctors,
  listPaymentTransactions,
  listServices,
  recordAttemptedTransaction,
  saveAdminCredential,
  updateDoctor,
  updateService,
  updateTransactionOutcome,
} from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral fallback signing key when ADMIN_SESSION_SECRET is not set in Secrets
const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getAdminSessionSecret(): string {
  return cleanSecretValue(process.env.ADMIN_SESSION_SECRET) || IN_MEMORY_SESSION_SECRET;
}

function getAllowedAdminEmails(): string[] {
  const configured = [
    cleanSecretValue(process.env.ADMIN_EMAIL),
    ...cleanSecretValue(process.env.ADMIN_EMAILS)
      .split(',')
      .map((s) => s.trim()),
  ]
    .filter(Boolean)
    .map((e) => e.toLowerCase());

  if (configured.length > 0) {
    return Array.from(new Set(configured));
  }
  return ['harshithworkspace09@gmail.com'];
}

function isAllowedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return getAllowedAdminEmails().includes(normalized);
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function verifyTimingSafePlaintext(provided: string, expected: string): boolean {
  const a = crypto.scryptSync(provided, 'medicare-env-admin-salt', 32);
  const b = crypto.scryptSync(expected, 'medicare-env-admin-salt', 32);
  return crypto.timingSafeEqual(a, b);
}

function issueAdminBearerToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: email.trim().toLowerCase(),
      role: 'admin',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAdminSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminBearerToken(token: string): { email: string; role: 'admin' } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAdminSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(expectedSig, 'utf8');
  const b = Buffer.from(providedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      email?: string;
      role?: string;
      exp?: number;
    };
    if (!parsed.email || parsed.role !== 'admin' || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    if (!isAllowedAdminEmail(parsed.email)) {
      return null;
    }
    return { email: parsed.email, role: 'admin' };
  } catch {
    return null;
  }
}

interface AdminAuthenticatedRequest extends Request {
  adminUser?: { email: string; role: 'admin' };
}

function requireAdminAuth(
  req: AdminAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authorization token required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifyAdminBearerToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired admin session token.' });
    return;
  }
  req.adminUser = verified;
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanSecretValue(val: string | undefined): string {
  const trimmed = (val ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getRazorpayCredentials(): {
  keyId: string;
  keySecret: string;
  keyIdSource: string | null;
  keySecretSource: string | null;
} {
  // Check if someone stored "rzp_test_...,secret" comma-separated in one secret
  for (const [envName, rawVal] of Object.entries(process.env)) {
    if (!/razor|rzp|key/i.test(envName)) continue;
    const cleaned = cleanSecretValue(rawVal);
    if (cleaned.includes(',') && /^rzp_(test|live)_/i.test(cleaned)) {
      const [idPart, secPart] = cleaned.split(',').map((s) => s.trim());
      if (idPart && secPart && !secPart.includes('*')) {
        return {
          keyId: idPart,
          keySecret: secPart,
          keyIdSource: envName,
          keySecretSource: envName,
        };
      }
    }
  }

  const isNonMasked = (v: string | undefined) => {
    const c = cleanSecretValue(v);
    return c.length > 0 && !c.includes('*');
  };

  // Prefer matched (id, secret) pairs where BOTH values are non-empty and unmasked
  const pairedCandidates: Array<[string, string | undefined, string, string | undefined]> = [
    ['RAZORPAY_KEY_ID', process.env.RAZORPAY_KEY_ID, 'RAZORPAY_KEY_SECRET', process.env.RAZORPAY_KEY_SECRET],
    ['key_id', process.env.key_id, 'key_secret', process.env.key_secret],
    ['KEY_ID', process.env.KEY_ID, 'KEY_SECRET', process.env.KEY_SECRET],
    ['RAZORPAY_API_KEY', process.env.RAZORPAY_API_KEY, 'RAZORPAY_API_SECRET', process.env.RAZORPAY_API_SECRET],
    ['RAZORPAY_KEY', process.env.RAZORPAY_KEY, 'RAZORPAY_SECRET', process.env.RAZORPAY_SECRET],
    ['VITE_RAZORPAY_KEY_ID', process.env.VITE_RAZORPAY_KEY_ID, 'RAZORPAY_KEY_SECRET', process.env.RAZORPAY_KEY_SECRET],
  ];

  for (const [idName, rawId, secName, rawSec] of pairedCandidates) {
    if (isNonMasked(rawId) && isNonMasked(rawSec)) {
      return {
        keyId: cleanSecretValue(rawId),
        keySecret: cleanSecretValue(rawSec),
        keyIdSource: idName,
        keySecretSource: secName,
      };
    }
  }

  const idCandidates: Array<[string, string | undefined]> = [
    ['RAZORPAY_KEY_ID', process.env.RAZORPAY_KEY_ID],
    ['key_id', process.env.key_id],
    ['KEY_ID', process.env.KEY_ID],
    ['RAZORPAY_API_KEY', process.env.RAZORPAY_API_KEY],
    ['RAZORPAY_KEY', process.env.RAZORPAY_KEY],
    ['VITE_RAZORPAY_KEY_ID', process.env.VITE_RAZORPAY_KEY_ID],
    ['VITE_RAZORPAY_API_KEY', process.env.VITE_RAZORPAY_API_KEY],
  ];
  const secretCandidates: Array<[string, string | undefined]> = [
    ['RAZORPAY_KEY_SECRET', process.env.RAZORPAY_KEY_SECRET],
    ['key_secret', process.env.key_secret],
    ['KEY_SECRET', process.env.KEY_SECRET],
    ['RAZORPAY_SECRET_KEY', process.env.RAZORPAY_SECRET_KEY],
    ['RAZORPAY_SECRET', process.env.RAZORPAY_SECRET],
    ['RAZORPAY_API_SECRET', process.env.RAZORPAY_API_SECRET],
  ];

  const foundId =
    idCandidates.find(([, v]) => isNonMasked(v)) ??
    idCandidates.find(([, v]) => cleanSecretValue(v).length > 0);
  const foundSecret =
    secretCandidates.find(([, v]) => isNonMasked(v)) ??
    secretCandidates.find(([, v]) => cleanSecretValue(v).length > 0);

  return {
    keyId: foundId ? cleanSecretValue(foundId[1]) : '',
    keySecret: foundSecret ? cleanSecretValue(foundSecret[1]) : '',
    keyIdSource: foundId ? foundId[0] : null,
    keySecretSource: foundSecret ? foundSecret[0] : null,
  };
}

interface DoctorContextItem {
  id: string;
  full_name: string;
  speciality: string;
  consultation_fee: number;
  slot_duration_mins: number;
  available_today?: boolean;
  languages?: string[];
  experience_years?: number;
}

interface ServiceContextItem {
  id: string;
  name: string;
  fee: number;
  duration_mins: number;
  speciality?: string | null;
}

interface BookedSlotItem {
  doctor_id: string;
  appointment_date: string;
  start_time: string;
  status: string;
}

function computeDoctorOpenSlots(
  doctorId: string,
  dateStr: string,
  slotDurationMins: number,
  bookedSlots: BookedSlotItem[]
): string[] {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime()) || d.getDay() === 0) {
    return [];
  }
  const taken = new Set(
    bookedSlots
      .filter(
        (b) =>
          b.doctor_id === doctorId &&
          b.appointment_date === dateStr &&
          b.status !== 'cancelled' &&
          b.status !== 'no_show'
      )
      .map((b) => b.start_time.slice(0, 5))
  );

  const step = Math.max(15, slotDurationMins || 30);
  const windows: Array<[number, number]> = [
    [9 * 60, 13 * 60],
    [14 * 60 + 30, 18 * 60],
  ];

  const open: string[] = [];
  for (const [startMin, endMin] of windows) {
    let cursor = startMin;
    while (cursor + step <= endMin) {
      const hh = String(Math.floor(cursor / 60)).padStart(2, '0');
      const mm = String(cursor % 60).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;
      if (!taken.has(hhmm)) {
        open.push(hhmm);
      }
      cursor += step;
    }
  }
  return open;
}

function addMinutesToTime(startTime: string, durationMins: number): string {
  const [hStr, mStr] = startTime.split(':');
  const h = Number.parseInt(hStr ?? '10', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  const total = (Number.isNaN(h) ? 10 : h) * 60 + (Number.isNaN(m) ? 0 : m) + durationMins;
  const endH = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const endM = String(total % 60).padStart(2, '0');
  return `${endH}:${endM}:00`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // 1. Voice Transcription Endpoint (English, Kannada, Tulu via gemini-3.5-transcribe)
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        needsConfig: true,
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    try {
      const { audioBase64, mimeType, languageHint } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        languageHint?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Audio payload is required.' });
        return;
      }

      const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim();
      const hintInstruction =
        languageHint === 'kn'
          ? 'The speaker is likely speaking Kannada (ಕನ್ನಡ). Transcribe accurately in Kannada script.'
          : languageHint === 'tulu'
            ? 'The speaker is likely speaking Tulu (ತುಳು). Transcribe accurately in Kannada script preserving natural Tulu words and phrasing.'
            : languageHint === 'en'
              ? 'The speaker is likely speaking English. Transcribe accurately in English.'
              : 'The speaker may speak English, Kannada (ಕನ್ನಡ), or Tulu (ತುಳು). Detect the exact language spoken and transcribe it verbatim in its native script (Latin for English, Kannada script for Kannada or Tulu).';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: `${hintInstruction} Output ONLY the transcribed words without quotes, labels, or extra commentary.`,
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'Could not hear clear speech in the recording. Please try speaking again.',
        });
        return;
      }

      res.json({ transcript });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Audio transcription failed.';
      console.error('Transcribe error:', message);
      res.status(500).json({ error: message });
    }
  });

  // 2. Multilingual Clinic AI Chatbot API (English, Kannada, Tulu + Live Doctor/Slot Check + Booking Confirmation)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        needsConfig: true,
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    try {
      const {
        message,
        history = [],
        languageHint = 'auto',
        doctors = [],
        services = [],
        bookedSlots = [],
        pendingProposal = null,
        todayDate,
      } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
        languageHint?: string;
        doctors?: DoctorContextItem[];
        services?: ServiceContextItem[];
        bookedSlots?: BookedSlotItem[];
        pendingProposal?: {
          doctorId?: string;
          doctorName?: string;
          serviceId?: string;
          serviceName?: string;
          appointmentDate?: string;
          startTime?: string;
          endTime?: string;
          consultationFee?: number;
        } | null;
        todayDate?: string;
      };

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const activeToday =
        todayDate && /^\d{4}-\d{2}-\d{2}$/.test(todayDate)
          ? todayDate
          : new Date().toISOString().split('T')[0];

      const doctorSnapshot = doctors.map((doc) => {
        const openSlotsToday = computeDoctorOpenSlots(
          doc.id,
          activeToday,
          doc.slot_duration_mins || 30,
          bookedSlots
        );
        return {
          id: doc.id,
          name: doc.full_name,
          speciality: doc.speciality,
          fee_inr: doc.consultation_fee,
          duration_mins: doc.slot_duration_mins,
          experience_years: doc.experience_years ?? 10,
          languages: doc.languages ?? ['English'],
          available_today: doc.available_today !== false && openSlotsToday.length > 0,
          open_slots_today_24h: openSlotsToday,
        };
      });

      const systemInstruction = `You are MEDICARE AI Appointment Care assistant for a clinic in coastal Karnataka (supporting English, Kannada, and Tulu).

CRITICAL LANGUAGE RULE:
- Detect the language of the user's latest message: English ("en"), Kannada ("kn"), or Tulu ("tulu").
- If languageHint is "kn" or user writes/speaks Kannada, respond STRICTLY in natural, polite Kannada (ಕನ್ನಡ script).
- If languageHint is "tulu" or user writes/speaks Tulu (e.g. Tulu words like "ಏರ್", "ಉಲ್ಲೆರ್", "ಅಂದ್", "ಬೋಡು", "ಪಣ್ಲೆ", "ಕಾಂಡೆ", "ಮದ್ಯಾಹ್ನ", "ಬುಕ್ ಮಲ್ಪುಲೆ", "yenk", "yereg", "andh", "malpule"), respond STRICTLY in natural, polite Tulu (written in Kannada script so it is easy to read, e.g., "ಡಾ. ರಾಹುಲ್ ಮೆಹ್ತಾ 10:00 AM ಗ್ ಉಲ್ಲೆರ್...").
- If user asks in English, respond in English.
- NEVER respond in English when the user asked in Kannada or Tulu!

CLINIC CONTEXT (Today's Date: ${activeToday}):
Available Doctors & Today's Open Slots:
${JSON.stringify(doctorSnapshot, null, 2)}

Medical Services:
${JSON.stringify(services, null, 2)}

Booked Slots Already Taken:
${JSON.stringify(bookedSlots, null, 2)}

Current Pending Appointment Proposal (if user was already asked to confirm):
${JSON.stringify(pendingProposal, null, 2)}

BOOKING & PAYMENT WORKFLOW RULES:
1. Checking Doctors: When the user asks which doctors are available or asks about a specialty/symptom, list ONLY doctors from the CLINIC CONTEXT above along with their specialty, consultation fee (₹), and open time slots.
2. Time Selection -> Ask Confirmation FIRST: When the user specifies a time (for example "10:00 a.m." / "10:00 AM" / "ಬೆಳಿಗ್ಗೆ 10 ಗಂಟೆಗೆ") and a doctor (or if only one doctor fits / pick the top matching available doctor and mention their name clearly), verify that the slot is in open_slots_today_24h. Do NOT confirm or finalize booking yet! Set:
   - intent = "ask_confirmation"
   - readyForPayment = false
   - proposedBooking = { doctorId, doctorName, serviceId, serviceName, appointmentDate, startTime ("HH:MM:00"), endTime ("HH:MM:00"), consultationFee }
   - Ask the user in their language to confirm this doctor, date, time, and fee (e.g., ₹800), telling them they will proceed to payment next.
3. User Confirms ("Yes", "Confirm", "Okay", "ಹೌದು", "ಸರಿ", "ಅಂದ್", "ಬುಕ್ ಮಾಡಿ"):
   - If there is a Current Pending Appointment Proposal (or the user confirmed both slot & doctor in one step), set:
     - intent = "user_confirmed"
     - readyForPayment = true
     - proposedBooking = the exact confirmed proposal details (keep doctorId, doctorName, appointmentDate, startTime, endTime, consultationFee).
   - IMPORTANT: Tell the user in their language that their slot is ready and they should click the Pay button (e.g., Pay ₹800) below to complete payment and confirm the appointment. NEVER claim the appointment or payment is already paid/confirmed yet!
4. Keep replies concise (2-4 sentences), clear, and helpful. Include 2-3 short suggestedQuickReplies in the detected language.`;

      const recentHistory = history
        .slice(-8)
        .map((h) => `${h.role === 'user' ? 'Patient' : 'Assistant'}: ${h.text}`)
        .join('\n');

      const prompt = recentHistory
        ? `Conversation so far:\n${recentHistory}\n\nLatest Patient Message: ${message.trim()}`
        : `Latest Patient Message: ${message.trim()}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: {
                type: Type.STRING,
                description: 'Must be one of: en, kn, tulu',
              },
              reply: {
                type: Type.STRING,
                description:
                  'Conversational response strictly matching the user language (English, Kannada script, or Tulu in Kannada script).',
              },
              intent: {
                type: Type.STRING,
                description:
                  'One of: check_doctors, ask_confirmation, user_confirmed, need_more_info, general_help',
              },
              readyForPayment: {
                type: Type.BOOLEAN,
                description:
                  'True ONLY when a specific doctor + date + startTime are selected AND the user explicitly confirmed (said yes/confirm) to proceed to payment.',
              },
              proposedBooking: {
                type: Type.OBJECT,
                properties: {
                  doctorId: { type: Type.STRING },
                  doctorName: { type: Type.STRING },
                  serviceId: { type: Type.STRING },
                  serviceName: { type: Type.STRING },
                  appointmentDate: { type: Type.STRING },
                  startTime: { type: Type.STRING },
                  endTime: { type: Type.STRING },
                  consultationFee: { type: Type.NUMBER },
                },
              },
              suggestedQuickReplies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['detectedLanguage', 'reply', 'intent', 'readyForPayment'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        detectedLanguage?: string;
        reply?: string;
        intent?: string;
        readyForPayment?: boolean;
        proposedBooking?: {
          doctorId?: string;
          doctorName?: string;
          serviceId?: string;
          serviceName?: string;
          appointmentDate?: string;
          startTime?: string;
          endTime?: string;
          consultationFee?: number;
        };
        suggestedQuickReplies?: string[];
      };

      // Normalize proposedBooking against authoritative doctor list so fees/IDs are exact
      let normalizedProposal = parsed.proposedBooking ?? null;
      if (normalizedProposal && (normalizedProposal.doctorId || normalizedProposal.doctorName)) {
        const matchedDoc =
          doctors.find((d) => d.id === normalizedProposal?.doctorId) ??
          doctors.find((d) =>
            d.full_name
              .toLowerCase()
              .includes((normalizedProposal?.doctorName ?? '').toLowerCase())
          );

        if (matchedDoc) {
          const matchedService =
            services.find((s) => s.id === normalizedProposal?.serviceId) ??
            services.find(
              (s) =>
                s.speciality?.toLowerCase() === matchedDoc.speciality.toLowerCase()
            );
          const rawStart = normalizedProposal.startTime || '';
          const cleanStart =
            rawStart.length === 5 ? `${rawStart}:00` : rawStart || '10:00:00';
          normalizedProposal = {
            doctorId: matchedDoc.id,
            doctorName: matchedDoc.full_name,
            serviceId: matchedService?.id ?? '',
            serviceName: matchedService?.name ?? matchedDoc.speciality,
            appointmentDate:
              normalizedProposal.appointmentDate &&
              /^\d{4}-\d{2}-\d{2}$/.test(normalizedProposal.appointmentDate)
                ? normalizedProposal.appointmentDate
                : activeToday,
            startTime: cleanStart,
            endTime:
              normalizedProposal.endTime && normalizedProposal.endTime.length >= 5
                ? normalizedProposal.endTime.length === 5
                  ? `${normalizedProposal.endTime}:00`
                  : normalizedProposal.endTime
                : addMinutesToTime(cleanStart, matchedDoc.slot_duration_mins || 30),
            consultationFee: matchedDoc.consultation_fee,
          };
        }
      }

      res.json({
        detectedLanguage:
          parsed.detectedLanguage === 'kn' || parsed.detectedLanguage === 'tulu'
            ? parsed.detectedLanguage
            : 'en',
        reply: parsed.reply || 'How can I help you book an appointment today?',
        intent: parsed.intent || 'general_help',
        readyForPayment: Boolean(parsed.readyForPayment && normalizedProposal?.doctorId),
        proposedBooking: normalizedProposal?.doctorId ? normalizedProposal : null,
        suggestedQuickReplies: Array.isArray(parsed.suggestedQuickReplies)
          ? parsed.suggestedQuickReplies.slice(0, 4)
          : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI assistant error.';
      console.error('AI chat error:', message);
      res.status(500).json({ error: message });
    }
  });

  // 3. Optional Text-to-Speech endpoint using gemini-3.8-flash-lite-tts
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        needsConfig: true,
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    try {
      const { text } = req.body as { text?: string };
      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Text is required for speech output.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [{ text: text.trim().slice(0, 600) }],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const audioBase64 =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        res.status(500).json({ error: 'Could not generate audio response.' });
        return;
      }

      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed.';
      console.error('TTS error:', message);
      res.status(500).json({ error: message });
    }
  });

  // 4. Razorpay Order Creation (Server-side secret only)
  app.post('/api/payments/create-order', async (req: Request, res: Response) => {
    const { keyId, keySecret, keyIdSource } = getRazorpayCredentials();
    if (!keyId || !keySecret) {
      res.status(503).json({
        needsConfig: true,
        error:
          'Razorpay API credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not set in Settings > Secrets.',
      });
      return;
    }

    try {
      const {
        amount,
        doctorId,
        doctorName,
        serviceName,
        appointmentDate,
        startTime,
        patientName,
        patientEmail,
        bookingSource,
      } = req.body as {
        amount?: number;
        doctorId?: string;
        doctorName?: string;
        serviceName?: string;
        appointmentDate?: string;
        startTime?: string;
        patientName?: string;
        patientEmail?: string;
        bookingSource?: string;
      };

      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        res.status(400).json({ error: 'Valid positive consultation fee is required.' });
        return;
      }

      const amountPaise = Math.round(numericAmount * 100);
      const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `medicare_${Date.now()}`,
          notes: {
            doctor: doctorName ?? 'Clinic Doctor',
            date: appointmentDate ?? '',
            time: startTime ?? '',
          },
        }),
      });

      const rzpBody = (await rzpRes.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!rzpRes.ok || !rzpBody.id) {
        const rawErr =
          rzpBody.error?.description ??
          'Razorpay order creation failed. Verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.';
        const friendlyErr =
          rzpRes.status === 401
            ? !keyId.startsWith('rzp_')
              ? `Razorpay Authentication failed: ${keyIdSource ?? 'RAZORPAY_KEY_ID'} does not start with "rzp_test_" or "rzp_live_". Check your Key ID and Key Secret in Settings > Secrets.`
              : keySecret.startsWith('rzp_')
                ? 'Razorpay Authentication failed: RAZORPAY_KEY_SECRET appears to contain a Key ID ("rzp_...") instead of the Key Secret. Check Settings > Secrets.'
                : `Razorpay Authentication failed for Key ID (${keyId.slice(0, 12)}...). Ensure RAZORPAY_KEY_SECRET in Settings > Secrets is the exact matching secret for this Key ID (no asterisks/masking or extra spaces) and that the key is active in Razorpay Dashboard.`
            : rawErr;
        res.status(rzpRes.status >= 400 ? rzpRes.status : 502).json({
          error: friendlyErr,
        });
        return;
      }

      // Log attempted payment immediately in SQLite transaction history
      try {
        recordAttemptedTransaction({
          razorpay_order_id: rzpBody.id,
          patient_name: patientName ?? null,
          patient_email: patientEmail ?? null,
          doctor_id: doctorId ?? null,
          doctor_name: doctorName ?? 'Clinic Doctor',
          service_name: serviceName ?? null,
          appointment_date: appointmentDate ?? null,
          start_time: startTime ?? null,
          amount: numericAmount,
          currency: rzpBody.currency ?? 'INR',
          booking_source: bookingSource ?? null,
        });
      } catch (logErr) {
        console.error('Transaction log insert error:', logErr);
      }

      res.json({
        orderId: rzpBody.id,
        amount: rzpBody.amount ?? amountPaise,
        currency: rzpBody.currency ?? 'INR',
        keyId,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to initialize Razorpay order.';
      console.error('Razorpay order error:', message);
      res.status(500).json({ error: message });
    }
  });

  // 5. Razorpay HMAC-SHA256 Payment Verification
  app.post('/api/payments/verify', (req: Request, res: Response) => {
    const { keySecret } = getRazorpayCredentials();
    if (!keySecret) {
      res.status(503).json({
        needsConfig: true,
        error: 'RAZORPAY_KEY_SECRET is not configured in Settings > Secrets.',
      });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    if (
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_signature !== 'string' ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      res.status(400).json({ verified: false, error: 'Missing Razorpay verification fields.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'utf8');
    const providedBuf = Buffer.from(razorpay_signature, 'utf8');

    const isValid =
      expectedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!isValid) {
      try {
        updateTransactionOutcome({
          razorpay_order_id,
          razorpay_payment_id,
          status: 'failed',
          failure_reason: 'Payment signature verification failed.',
        });
      } catch {
        // Ignore logging error
      }
      res.status(400).json({
        verified: false,
        error: 'Razorpay payment signature verification failed.',
      });
      return;
    }

    try {
      updateTransactionOutcome({
        razorpay_order_id,
        razorpay_payment_id,
        status: 'paid',
        failure_reason: null,
      });
    } catch {
      // Ignore logging error
    }

    res.json({
      verified: true,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      paymentStatus: 'paid',
    });
  });

  // 5b. Record cancelled / failed Razorpay checkout attempts for Admin Transaction Log
  app.post('/api/payments/record-outcome', (req: Request, res: Response) => {
    const { orderId, status, reason } = req.body as {
      orderId?: string;
      status?: 'failed' | 'cancelled';
      reason?: string;
    };
    if (!orderId || (status !== 'failed' && status !== 'cancelled')) {
      res.status(400).json({ error: 'Valid orderId and outcome status required.' });
      return;
    }
    const updated = updateTransactionOutcome({
      razorpay_order_id: orderId,
      status,
      failure_reason: reason ?? (status === 'cancelled' ? 'User closed Razorpay modal' : 'Payment failed'),
    });
    res.json({ ok: true, transaction: updated });
  });

  // 6. Safe Payment Gateway Status Endpoint (never exposes secret values)
  app.get('/api/payments/status', (_req: Request, res: Response) => {
    const { keyId, keySecret, keyIdSource, keySecretSource } =
      getRazorpayCredentials();
    const detectedEnvNames = Object.keys(process.env)
      .filter((k) => /razor|rzp|key_id|key_secret/i.test(k))
      .sort();
    res.json({
      configured: Boolean(keyId && keySecret),
      keyIdConfigured: Boolean(keyId),
      keySecretConfigured: Boolean(keySecret),
      keyIdSource,
      keySecretSource,
      keyIdPrefix: keyId ? `${keyId.slice(0, 12)}...` : null,
      keyIdValidFormat: keyId.startsWith('rzp_test_') || keyId.startsWith('rzp_live_'),
      keySecretLength: keySecret.length,
      keySecretLooksMasked: keySecret.includes('*'),
      detectedEnvNames,
    });
  });

  // 7. Public Clinic Catalog Read Routes (synced with Admin SQLite DB)
  app.get('/api/catalog/doctors', (_req: Request, res: Response) => {
    res.json({ doctors: listDoctors(false) });
  });

  app.get('/api/catalog/services', (_req: Request, res: Response) => {
    res.json({ services: listServices(false) });
  });

  // 8. Admin Authentication & First-Run Setup Routes
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envPassword =
      cleanSecretValue(process.env.ADMIN_PASSWORD) ||
      cleanSecretValue(process.env.ADMIN_PASSCODE);
    const hasClaimed = hasClaimedAdminCredential();
    res.json({
      envConfigured: Boolean(envPassword),
      hasClaimedPassword: hasClaimed,
      needsSetup: !envPassword && !hasClaimed,
      allowedAdminEmails: getAllowedAdminEmails(),
    });
  });

  app.post('/api/admin/bootstrap', (req: Request, res: Response) => {
    const envPassword =
      cleanSecretValue(process.env.ADMIN_PASSWORD) ||
      cleanSecretValue(process.env.ADMIN_PASSCODE);
    if (envPassword || hasClaimedAdminCredential()) {
      res.status(403).json({
        error: 'Admin password is already claimed or configured. Please sign in normally.',
      });
      return;
    }

    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email ?? '').trim().toLowerCase();
    if (!cleanEmail || !isAllowedAdminEmail(cleanEmail)) {
      res.status(403).json({
        error: `Admin setup is restricted to authorized clinic admin email (${getAllowedAdminEmails()[0]}).`,
      });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
      return;
    }

    const passwordHash = hashPasswordScrypt(password);
    saveAdminCredential(cleanEmail, passwordHash);
    const token = issueAdminBearerToken(cleanEmail);
    res.json({ ok: true, email: cleanEmail, token });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email ?? '').trim().toLowerCase();

    if (!cleanEmail || !isAllowedAdminEmail(cleanEmail)) {
      res.status(401).json({
        isAdminEmail: false,
        error: 'Not an authorized admin email.',
      });
      return;
    }

    const envPassword =
      cleanSecretValue(process.env.ADMIN_PASSWORD) ||
      cleanSecretValue(process.env.ADMIN_PASSCODE);

    if (envPassword) {
      if (typeof password !== 'string' || !verifyTimingSafePlaintext(password, envPassword)) {
        res.status(401).json({ isAdminEmail: true, error: 'Invalid admin password.' });
        return;
      }
      const token = issueAdminBearerToken(cleanEmail);
      res.json({ ok: true, isAdminEmail: true, email: cleanEmail, token });
      return;
    }

    if (!hasClaimedAdminCredential()) {
      res.status(428).json({
        isAdminEmail: true,
        needsSetup: true,
        email: cleanEmail,
        error: 'First-run admin password not claimed yet. Complete one-time setup below to lock your admin account.',
      });
      return;
    }

    const stored =
      getAdminCredentialByEmail(cleanEmail) ??
      getAdminCredentialByEmail(getAllowedAdminEmails()[0]);
    if (!stored || typeof password !== 'string' || !verifyPasswordScrypt(password, stored.password_hash)) {
      res.status(401).json({ isAdminEmail: true, error: 'Invalid admin email or password.' });
      return;
    }

    const token = issueAdminBearerToken(cleanEmail);
    res.json({ ok: true, isAdminEmail: true, email: cleanEmail, token });
  });

  app.get('/api/admin/verify', requireAdminAuth, (req: AdminAuthenticatedRequest, res: Response) => {
    res.json({ ok: true, admin: req.adminUser });
  });

  app.post('/api/admin/change-password', requireAdminAuth, (req: AdminAuthenticatedRequest, res: Response) => {
    const envPassword =
      cleanSecretValue(process.env.ADMIN_PASSWORD) ||
      cleanSecretValue(process.env.ADMIN_PASSCODE);
    if (envPassword) {
      res.status(400).json({
        error: 'ADMIN_PASSWORD is managed via Settings > Secrets and overrides database credentials.',
      });
      return;
    }
    const { newPassword } = req.body as { newPassword?: string };
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const targetEmail = req.adminUser?.email ?? getAllowedAdminEmails()[0];
    saveAdminCredential(targetEmail, hashPasswordScrypt(newPassword));
    res.json({ ok: true });
  });

  // 9. Protected Admin CRUD & Transaction Log Routes (Bearer token required)
  app.get('/api/admin/doctors', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ doctors: listDoctors(true) });
  });

  app.post('/api/admin/doctors', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
    const speciality = typeof body.speciality === 'string' ? body.speciality.trim() : '';
    if (!fullName || !speciality) {
      res.status(400).json({ error: 'Doctor name and specialty are required.' });
      return;
    }
    const fee = Number(body.consultation_fee ?? 500);
    if (!Number.isFinite(fee) || fee < 0) {
      res.status(400).json({ error: 'Valid consultation fee is required.' });
      return;
    }
    const languages = Array.isArray(body.languages)
      ? body.languages.map(String).filter(Boolean)
      : typeof body.languages === 'string'
        ? body.languages
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : ['English'];

    const doctor = createDoctor({
      full_name: fullName,
      speciality,
      qualification: typeof body.qualification === 'string' ? body.qualification : null,
      experience_years: Number(body.experience_years ?? 5) || 5,
      bio: typeof body.bio === 'string' ? body.bio : null,
      consultation_fee: fee,
      slot_duration_mins: Number(body.slot_duration_mins ?? 30) || 30,
      languages,
      photo_url: typeof body.photo_url === 'string' ? body.photo_url : null,
      rating: body.rating !== undefined ? Number(body.rating) : 4.8,
      available_today: body.available_today !== false,
      is_active: body.is_active !== false,
    });
    res.status(201).json({ doctor });
  });

  app.put('/api/admin/doctors/:id', requireAdminAuth, (req: Request, res: Response) => {
    const { id } = req.params;
    const body = req.body as Record<string, unknown>;
    const languages = Array.isArray(body.languages)
      ? body.languages.map(String).filter(Boolean)
      : typeof body.languages === 'string'
        ? body.languages
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    const updated = updateDoctor(id, {
      full_name: typeof body.full_name === 'string' ? body.full_name : undefined,
      speciality: typeof body.speciality === 'string' ? body.speciality : undefined,
      qualification:
        body.qualification !== undefined
          ? (body.qualification as string | null)
          : undefined,
      experience_years:
        body.experience_years !== undefined ? Number(body.experience_years) : undefined,
      bio: body.bio !== undefined ? (body.bio as string | null) : undefined,
      consultation_fee:
        body.consultation_fee !== undefined ? Number(body.consultation_fee) : undefined,
      slot_duration_mins:
        body.slot_duration_mins !== undefined ? Number(body.slot_duration_mins) : undefined,
      languages,
      photo_url:
        body.photo_url !== undefined ? (body.photo_url as string | null) : undefined,
      rating: body.rating !== undefined ? Number(body.rating) : undefined,
      available_today:
        typeof body.available_today === 'boolean' ? body.available_today : undefined,
      is_active: typeof body.is_active === 'boolean' ? body.is_active : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    res.json({ doctor: updated });
  });

  app.delete('/api/admin/doctors/:id', requireAdminAuth, (req: Request, res: Response) => {
    const deleted = deleteDoctor(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/services', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ services: listServices(true) });
  });

  app.post('/api/admin/services', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Service name is required.' });
      return;
    }
    const fee = Number(body.fee ?? 500);
    if (!Number.isFinite(fee) || fee < 0) {
      res.status(400).json({ error: 'Valid service fee is required.' });
      return;
    }
    const service = createService({
      name,
      description: typeof body.description === 'string' ? body.description : null,
      icon_name: typeof body.icon_name === 'string' ? body.icon_name : 'stethoscope',
      duration_mins: Number(body.duration_mins ?? 30) || 30,
      fee,
      speciality: typeof body.speciality === 'string' ? body.speciality : name,
      is_active: body.is_active !== false,
    });
    res.status(201).json({ service });
  });

  app.put('/api/admin/services/:id', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const updated = updateService(req.params.id, {
      name: typeof body.name === 'string' ? body.name : undefined,
      description:
        body.description !== undefined ? (body.description as string | null) : undefined,
      icon_name: typeof body.icon_name === 'string' ? body.icon_name : undefined,
      duration_mins:
        body.duration_mins !== undefined ? Number(body.duration_mins) : undefined,
      fee: body.fee !== undefined ? Number(body.fee) : undefined,
      speciality:
        body.speciality !== undefined ? (body.speciality as string | null) : undefined,
      is_active: typeof body.is_active === 'boolean' ? body.is_active : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Medical service not found.' });
      return;
    }
    res.json({ service: updated });
  });

  app.delete('/api/admin/services/:id', requireAdminAuth, (req: Request, res: Response) => {
    const deleted = deleteService(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Medical service not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/transactions', requireAdminAuth, (req: Request, res: Response) => {
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status : undefined;
    const allTransactions = listPaymentTransactions();
    const filtered = statusFilter
      ? listPaymentTransactions(statusFilter)
      : allTransactions;

    const paidList = allTransactions.filter((t) => t.status === 'paid');
    const attemptedList = allTransactions.filter((t) => t.status === 'attempted');
    const failedList = allTransactions.filter((t) => t.status === 'failed');
    const cancelledList = allTransactions.filter((t) => t.status === 'cancelled');

    res.json({
      transactions: filtered,
      summary: {
        totalCount: allTransactions.length,
        paidCount: paidList.length,
        attemptedCount: attemptedList.length,
        failedCount: failedList.length,
        cancelledCount: cancelledList.length,
        paidRevenueInr: paidList.reduce((acc, t) => acc + t.amount, 0),
        attemptedVolumeInr: attemptedList.reduce((acc, t) => acc + t.amount, 0),
      },
    });
  });

  // Prevent unknown /api/* requests from falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite middleware in dev, or serve built dist/ in production
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MEDICARE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import type { AppointmentRecord, Doctor, MedicalService } from '../types/database';

export type VoiceLanguageChoice = 'auto' | 'en' | 'kn' | 'tulu';

export interface ProposedBookingDraft {
  doctorId: string;
  doctorName: string;
  serviceId?: string;
  serviceName?: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  consultationFee: number;
}

export interface AiChatResponsePayload {
  detectedLanguage: 'en' | 'kn' | 'tulu';
  reply: string;
  intent:
    | 'check_doctors'
    | 'ask_confirmation'
    | 'user_confirmed'
    | 'need_more_info'
    | 'general_help';
  readyForPayment: boolean;
  proposedBooking: ProposedBookingDraft | null;
  suggestedQuickReplies: string[];
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

async function parseJsonSafely<T>(res: Response): Promise<T | null> {
  const raw = await res.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function transcribeVoiceAudio(
  audioBlob: Blob,
  languageHint: VoiceLanguageChoice
): Promise<{ ok: boolean; transcript?: string; error?: string; needsConfig?: boolean }> {
  try {
    const audioBase64 = await blobToBase64(audioBlob);
    const res = await fetch('/api/ai/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType: audioBlob.type || 'audio/webm',
        languageHint,
      }),
    });
    const data = await parseJsonSafely<{
      transcript?: string;
      error?: string;
      needsConfig?: boolean;
    }>(res);
    if (!data) {
      return {
        ok: false,
        error: 'Voice API is restarting or unreachable. Please refresh the page and try again.',
      };
    }
    if (!res.ok || !data.transcript) {
      return {
        ok: false,
        needsConfig: data.needsConfig,
        error: data.error ?? 'Could not transcribe voice input.',
      };
    }
    return { ok: true, transcript: data.transcript };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Voice transcription request failed.',
    };
  }
}

export async function sendClinicAiChat(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  languageHint: VoiceLanguageChoice;
  doctors: Doctor[];
  services: MedicalService[];
  appointments: AppointmentRecord[];
  pendingProposal: ProposedBookingDraft | null;
  todayDate: string;
}): Promise<{
  ok: boolean;
  data?: AiChatResponsePayload;
  error?: string;
  needsConfig?: boolean;
}> {
  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: params.message,
        history: params.history,
        languageHint: params.languageHint,
        doctors: params.doctors.map((d) => ({
          id: d.id,
          full_name: d.full_name,
          speciality: d.speciality,
          consultation_fee: d.consultation_fee,
          slot_duration_mins: d.slot_duration_mins,
          available_today: d.available_today,
          languages: d.languages,
          experience_years: d.experience_years,
        })),
        services: params.services.map((s) => ({
          id: s.id,
          name: s.name,
          fee: s.fee,
          duration_mins: s.duration_mins,
          speciality: s.speciality,
        })),
        bookedSlots: params.appointments.map((a) => ({
          doctor_id: a.doctor_id,
          appointment_date: a.appointment_date,
          start_time: a.start_time,
          status: a.status,
        })),
        pendingProposal: params.pendingProposal,
        todayDate: params.todayDate,
      }),
    });

    const data = await parseJsonSafely<
      Partial<AiChatResponsePayload> & {
        error?: string;
        needsConfig?: boolean;
      }
    >(res);

    if (!data) {
      return {
        ok: false,
        error: 'AI Assistant API is restarting or unreachable. Please refresh the page and try again.',
      };
    }

    if (!res.ok || !data.reply) {
      return {
        ok: false,
        needsConfig: data.needsConfig,
        error: data.error ?? 'AI assistant request failed.',
      };
    }

    return {
      ok: true,
      data: {
        detectedLanguage: data.detectedLanguage ?? 'en',
        reply: data.reply,
        intent: data.intent ?? 'general_help',
        readyForPayment: Boolean(data.readyForPayment),
        proposedBooking: data.proposedBooking ?? null,
        suggestedQuickReplies: Array.isArray(data.suggestedQuickReplies)
          ? data.suggestedQuickReplies
          : [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach AI assistant API.',
    };
  }
}

export async function synthesizeSpeechReply(
  text: string
): Promise<{ ok: boolean; audioBase64?: string; mimeType?: string }> {
  try {
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) return { ok: false };
    const data = await parseJsonSafely<{ audioBase64?: string; mimeType?: string }>(res);
    if (!data?.audioBase64) return { ok: false };
    return { ok: true, audioBase64: data.audioBase64, mimeType: data.mimeType ?? 'audio/wav' };
  } catch {
    return { ok: false };
  }
}

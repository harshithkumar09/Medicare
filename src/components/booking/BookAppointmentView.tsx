import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Stethoscope,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  sendClinicAiChat,
  synthesizeSpeechReply,
  transcribeVoiceAudio,
  type ProposedBookingDraft,
  type VoiceLanguageChoice,
} from '../../lib/aiAssistant';
import {
  createPatientAppointment,
  fetchDoctorAvailableSlots,
  type TimeSlotOption,
} from '../../lib/clinicData';
import { processRazorpayCheckout } from '../../lib/razorpay';
import type {
  AppointmentRecord,
  BookingSource,
  Doctor,
  MedicalService,
  SupportedLanguage,
} from '../../types/database';
import type { PatientRoute } from '../layout/types';
import { DoctorAvatar } from '../doctors/DoctorAvatar';

interface BookAppointmentViewProps {
  userId: string | null;
  patientName?: string | null;
  patientEmail?: string | null;
  doctors: Doctor[];
  services: MedicalService[];
  doctorServices?: Array<{ doctor_id: string; service_id: string }>;
  appointments: AppointmentRecord[];
  selectedDoctorId: string;
  selectedServiceId: string;
  onSelectDoctorId: (id: string) => void;
  onSelectServiceId: (id: string) => void;
  language: SupportedLanguage;
  initialMode?: 'ai' | 'manual';
  fullScreenChat?: boolean;
  onAppointmentCreated?: () => Promise<void>;
  onNavigate?: (route: PatientRoute) => void;
}

interface ChatBubble {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  language?: 'en' | 'kn' | 'tulu';
}

interface PendingPaymentDetails {
  doctor: Doctor;
  service: MedicalService | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  fee: number;
  bookingSource: BookingSource;
  notes: string;
}

function formatSlot12h(timeStr: string): string {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  if (Number.isNaN(h)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${(mStr ?? '00').slice(0, 2)} ${suffix}`;
}

function getConfirmedMessageByLanguage(
  lang: 'en' | 'kn' | 'tulu',
  doctorName: string,
  dateStr: string,
  startTime: string,
  fee: number,
  paymentId: string
): string {
  const timeLabel = formatSlot12h(startTime);
  if (lang === 'kn') {
    return `ನಿಮ್ಮ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ! ${doctorName} ಅವರೊಂದಿಗೆ ${dateStr} ರಂದು ${timeLabel} ಕ್ಕೆ ಬುಕಿಂಗ್ ಪೂರ್ಣಗೊಂಡಿದೆ. ₹${fee} ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿದೆ (Payment ID: ${paymentId}).`;
  }
  if (lang === 'tulu') {
    return `ಈರೆನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಕನ್ಫರ್ಮ್ ಆತ್ಂಡ್! ${doctorName} ಒಟ್ಟುಗು ${dateStr} ಗ್ ${timeLabel} ಗ್ ಬುಕಿಂಗ್ ಆತ್ಂಡ್. ₹${fee} ಪೇಮೆಂಟ್ ಪೂರ್ತಿ ಆತ್ಂಡ್ (Payment ID: ${paymentId}).`;
  }
  return `Appointment confirmed! Payment of ₹${fee} is paid (Payment ID: ${paymentId}). Your booking with ${doctorName} on ${dateStr} at ${timeLabel} is ready.`;
}

export function BookAppointmentView({
  userId,
  patientName,
  patientEmail,
  doctors,
  services,
  doctorServices = [],
  appointments,
  selectedDoctorId,
  selectedServiceId,
  onSelectDoctorId,
  onSelectServiceId,
  language,
  initialMode = 'ai',
  fullScreenChat = false,
  onAppointmentCreated,
  onNavigate,
}: BookAppointmentViewProps) {
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [mobileTab, setMobileTab] = useState<'ai' | 'manual'>(initialMode);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [slots, setSlots] = useState<TimeSlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedStartTime, setSelectedStartTime] = useState('');
  const [notes, setNotes] = useState('');

  // Manual booking + payment state
  const [pendingManualPayment, setPendingManualPayment] =
    useState<PendingPaymentDetails | null>(null);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<AppointmentRecord | null>(null);

  // AI Chatbot + Voice state (English, Kannada, Tulu)
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguageChoice>(
    language === 'kn' || language === 'tulu' || language === 'en' ? language : 'auto'
  );
  const [speakReplies, setSpeakReplies] = useState(false);
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'greeting',
      role: 'assistant',
      language: 'en',
      text: 'Hello! Ask me in English, ಕನ್ನಡ (Kannada), or ತುಳು (Tulu) to check available doctors, pick a slot (e.g., 10:00 AM), and pay to confirm your appointment.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [aiThinking, setAiThinking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [quickReplies, setQuickReplies] = useState<string[]>([
    'Which doctors are available today?',
    'ಇಂದು ಯಾವ ವೈದ್ಯರು ಲಭ್ಯವಿದ್ದಾರೆ?',
    'ಇನಿ ಏರ್ ಡಾಕ್ಟರ್ ಉಲ್ಲೆರ್?',
    'Book Dr. Rahul Mehta at 10:00 AM',
  ]);
  const [pendingProposal, setPendingProposal] =
    useState<ProposedBookingDraft | null>(null);
  const [aiReadyForPayment, setAiReadyForPayment] = useState(false);
  const [activeDetectedLang, setActiveDetectedLang] = useState<'en' | 'kn' | 'tulu'>(
    'en'
  );

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileTab(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (selectedDoctorId && !selectedDate) {
      setSelectedDate(todayStr);
    }
  }, [selectedDoctorId, selectedDate, todayStr]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, aiThinking, pendingProposal, aiReadyForPayment]);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) ?? null,
    [doctors, selectedDoctorId]
  );

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  // Auto-suggest doctor when a service is selected
  useEffect(() => {
    if (!selectedServiceId || selectedDoctorId) return;
    const mapped = doctorServices.find((ds) => ds.service_id === selectedServiceId);
    if (mapped) {
      onSelectDoctorId(mapped.doctor_id);
      return;
    }
    const srv = services.find((s) => s.id === selectedServiceId);
    if (srv?.speciality) {
      const matchingDoc = doctors.find(
        (d) => d.speciality.toLowerCase() === srv.speciality?.toLowerCase()
      );
      if (matchingDoc) onSelectDoctorId(matchingDoc.id);
    }
  }, [
    selectedServiceId,
    selectedDoctorId,
    doctorServices,
    services,
    doctors,
    onSelectDoctorId,
  ]);

  // Load real slots whenever doctor + date change
  useEffect(() => {
    if (!selectedDoctor || !selectedDate) {
      setSlots([]);
      setSelectedStartTime('');
      return;
    }

    let active = true;
    setLoadingSlots(true);

    void fetchDoctorAvailableSlots(
      selectedDoctor.id,
      selectedDate,
      selectedDoctor.slot_duration_mins,
      appointments
    ).then((res) => {
      if (!active) return;
      setSlots(res.data);
      setSelectedStartTime((prev) => {
        if (prev && res.data.some((s) => s.start_time === prev && s.is_available)) {
          return prev;
        }
        const firstOpen = res.data.find((s) => s.is_available);
        return firstOpen ? firstOpen.start_time : '';
      });
      setLoadingSlots(false);
    });

    return () => {
      active = false;
    };
  }, [selectedDoctor, selectedDate, appointments]);

  const maybeSpeakText = async (text: string) => {
    if (!speakReplies) return;
    const ttsRes = await synthesizeSpeechReply(text);
    if (ttsRes.ok && ttsRes.audioBase64) {
      try {
        const audio = new Audio(
          `data:${ttsRes.mimeType ?? 'audio/wav'};base64,${ttsRes.audioBase64}`
        );
        await audio.play();
      } catch {
        // Ignore browser autoplay block
      }
    }
  };

  const syncProposalToManualForm = (proposal: ProposedBookingDraft) => {
    if (proposal.doctorId) {
      onSelectDoctorId(proposal.doctorId);
    }
    if (proposal.serviceId) {
      onSelectServiceId(proposal.serviceId);
    }
    if (proposal.appointmentDate) {
      setSelectedDate(proposal.appointmentDate);
    }
    if (proposal.startTime) {
      setSelectedStartTime(proposal.startTime);
    }
  };

  const sendChatMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || aiThinking) return;

    setAiError(null);
    const userMsg: ChatBubble = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput('');
    setAiThinking(true);

    const res = await sendClinicAiChat({
      message: trimmed,
      history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
      languageHint: voiceLanguage,
      doctors,
      services,
      appointments,
      pendingProposal,
      todayDate: todayStr,
    });

    setAiThinking(false);

    if (!res.ok || !res.data) {
      setAiError(res.error ?? 'Unable to connect to the AI chatbot API.');
      return;
    }

    const aiData = res.data;
    setActiveDetectedLang(aiData.detectedLanguage);

    const botBubble: ChatBubble = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      language: aiData.detectedLanguage,
      text: aiData.reply,
    };
    setMessages((prev) => [...prev, botBubble]);

    if (aiData.proposedBooking) {
      setPendingProposal(aiData.proposedBooking);
      setAiReadyForPayment(aiData.readyForPayment);
      syncProposalToManualForm(aiData.proposedBooking);
    } else if (aiData.intent === 'check_doctors') {
      setPendingProposal(null);
      setAiReadyForPayment(false);
    }

    if (aiData.suggestedQuickReplies.length > 0) {
      setQuickReplies(aiData.suggestedQuickReplies);
    }

    void maybeSpeakText(aiData.reply);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendChatMessage(chatInput);
  };

  const handleToggleVoiceRecording = async () => {
    setAiError(null);

    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setAiError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;

        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (audioBlob.size < 400) {
          setAiError('Recording was too short. Hold and speak clearly.');
          return;
        }

        setIsTranscribing(true);
        const transcribeRes = await transcribeVoiceAudio(audioBlob, voiceLanguage);
        setIsTranscribing(false);

        if (!transcribeRes.ok || !transcribeRes.transcript) {
          setAiError(
            transcribeRes.error ?? 'Could not recognize speech. Please try again.'
          );
          return;
        }

        await sendChatMessage(transcribeRes.transcript);
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setAiError(
        'Microphone permission denied. Please allow microphone access to use English, Kannada, or Tulu voice.'
      );
      setIsRecording(false);
    }
  };

  // Shared Razorpay Payment -> Confirm Appointment Executor
  const executePaymentAndConfirm = async (details: PendingPaymentDetails) => {
    const isAiFlow = details.bookingSource === 'ai_chat';
    if (isAiFlow) {
      setAiError(null);
    } else {
      setBookingError(null);
    }

    if (!userId) {
      const msg = 'Please sign in to pay and confirm your appointment.';
      if (isAiFlow) setAiError(msg);
      else setBookingError(msg);
      return;
    }

    setPaymentProcessing(true);
    const payRes = await processRazorpayCheckout({
      amount: details.fee,
      doctorId: details.doctor.id,
      doctorName: details.doctor.full_name,
      serviceName: details.service?.name ?? details.doctor.speciality,
      appointmentDate: details.appointmentDate,
      startTime: details.startTime,
      patientName,
      patientEmail,
      bookingSource: details.bookingSource,
    });

    if (!payRes.ok || !payRes.paymentId) {
      setPaymentProcessing(false);
      const errMsg =
        payRes.error ?? 'Payment was not completed. Appointment has not been confirmed.';
      if (isAiFlow) setAiError(errMsg);
      else setBookingError(errMsg);
      return;
    }

    const bookingRes = await createPatientAppointment({
      userId,
      doctor: details.doctor,
      service: details.service,
      serviceId: details.service?.id ?? null,
      serviceFee: details.fee,
      appointmentDate: details.appointmentDate,
      startTime: details.startTime,
      endTime: details.endTime,
      bookingSource: details.bookingSource,
      notes: details.notes,
      paymentStatus: 'paid',
      paymentId: payRes.paymentId,
      razorpayOrderId: payRes.orderId ?? null,
    });

    setPaymentProcessing(false);

    if (bookingRes.error || !bookingRes.data) {
      const errMsg = bookingRes.error ?? 'Could not finalize booking after payment.';
      if (isAiFlow) setAiError(errMsg);
      else setBookingError(errMsg);
      return;
    }

    setConfirmedBooking(bookingRes.data);
    setPendingManualPayment(null);
    setPendingProposal(null);
    setAiReadyForPayment(false);
    setNotes('');

    const confirmedMsg = getConfirmedMessageByLanguage(
      activeDetectedLang,
      details.doctor.full_name,
      details.appointmentDate,
      details.startTime,
      details.fee,
      payRes.paymentId
    );
    setMessages((prev) => [
      ...prev,
      {
        id: `confirmed-${Date.now()}`,
        role: 'assistant',
        language: activeDetectedLang,
        text: confirmedMsg,
      },
    ]);
    void maybeSpeakText(confirmedMsg);

    if (onAppointmentCreated) {
      await onAppointmentCreated();
    }
  };

  // Manual Form Submit -> Moves to Payment Review (does NOT auto-confirm!)
  const handleManualReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBookingError(null);

    if (!userId) {
      setBookingError('Please sign in to book an appointment.');
      return;
    }
    if (!selectedDoctor) {
      setBookingError('Please select a doctor.');
      return;
    }
    if (!selectedDate || !selectedStartTime) {
      setBookingError('Please select a date and an available time slot.');
      return;
    }

    const chosenSlot = slots.find((s) => s.start_time === selectedStartTime);
    if (!chosenSlot || !chosenSlot.is_available) {
      setBookingError('Selected slot is no longer available. Please choose another.');
      return;
    }

    const fee = selectedService?.fee ?? selectedDoctor.consultation_fee;
    setConfirmedBooking(null);
    setPendingManualPayment({
      doctor: selectedDoctor,
      service: selectedService,
      appointmentDate: selectedDate,
      startTime: chosenSlot.start_time,
      endTime: chosenSlot.end_time,
      fee,
      bookingSource: 'manual',
      notes,
    });
  };

  const handlePayFromAiProposal = async () => {
    if (!pendingProposal) return;
    const matchedDoc = doctors.find((d) => d.id === pendingProposal.doctorId);
    if (!matchedDoc) {
      setAiError('Selected doctor was not found in directory.');
      return;
    }
    const matchedSrv =
      services.find((s) => s.id === pendingProposal.serviceId) ?? null;

    await executePaymentAndConfirm({
      doctor: matchedDoc,
      service: matchedSrv,
      appointmentDate: pendingProposal.appointmentDate || todayStr,
      startTime: pendingProposal.startTime || '10:00:00',
      endTime: pendingProposal.endTime || '10:30:00',
      fee: pendingProposal.consultationFee || matchedDoc.consultation_fee,
      bookingSource: 'ai_chat',
      notes: 'Booked via Multilingual AI Assistant',
    });
  };

  const handleOpenManualForProposal = () => {
    if (!pendingProposal) return;
    syncProposalToManualForm(pendingProposal);
    const matchedDoc = doctors.find((d) => d.id === pendingProposal.doctorId);
    const matchedSrv =
      services.find((s) => s.id === pendingProposal.serviceId) ?? null;
    if (matchedDoc) {
      setPendingManualPayment({
        doctor: matchedDoc,
        service: matchedSrv,
        appointmentDate: pendingProposal.appointmentDate || todayStr,
        startTime: pendingProposal.startTime || '10:00:00',
        endTime: pendingProposal.endTime || '10:30:00',
        fee: pendingProposal.consultationFee || matchedDoc.consultation_fee,
        bookingSource: 'manual',
        notes: 'Customized from AI Assistant',
      });
    }
    if (fullScreenChat && onNavigate) {
      onNavigate('book');
      return;
    }
    setMobileTab('manual');
  };

  const voiceLanguageOptions: Array<{ id: VoiceLanguageChoice; label: string }> = [
    { id: 'auto', label: 'Auto' },
    { id: 'en', label: 'English' },
    { id: 'kn', label: 'ಕನ್ನಡ' },
    { id: 'tulu', label: 'ತುಳು' },
  ];

  const aiCard = (
    <section
      className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 sm:p-6 flex flex-col justify-between min-h-[520px]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="space-y-4">
        {/* Header with Voice Language Selector + Audio Output Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0F1B3D]">
                AI Appointment Assistant
              </h2>
              <p className="text-xs text-slate-600">
                Voice &amp; chat in English, ಕನ್ನಡ (Kannada), and ತುಳು (Tulu)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="inline-flex items-center gap-1 bg-[#F1F8F4] border border-[#DCEEE3] rounded-full p-1"
              role="group"
              aria-label="Voice and reply language"
            >
              {voiceLanguageOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVoiceLanguage(opt.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    voiceLanguage === opt.id
                      ? 'bg-[#0B6B3A] text-white'
                      : 'text-[#0F1B3D] hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              className={`min-w-[36px] min-h-[36px] rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                speakReplies
                  ? 'bg-[#0B6B3A] text-white border-[#0B6B3A]'
                  : 'bg-white text-[#0B6B3A] border-[#DCEEE3] hover:bg-[#ECF8F1]'
              }`}
              title={speakReplies ? 'Voice reply on' : 'Read assistant replies aloud'}
              aria-label={speakReplies ? 'Disable voice replies' : 'Enable voice replies'}
            >
              {speakReplies ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Chat Thread */}
        <div
          ref={chatScrollRef}
          className="space-y-3 max-h-[290px] overflow-y-auto pr-1"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-2.5 ${
                m.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[#0B6B3A] text-white'
                    : 'bg-[#DEF5E7] text-[#0F1B3D]'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {aiThinking && (
            <div className="flex items-center gap-2 text-xs text-[#0B6B3A] pl-10">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Checking doctor availability...</span>
            </div>
          )}

          {/* Proposed Slot Card inside Chat: Ask confirmation OR Payment option BEFORE confirming */}
          {pendingProposal && !confirmedBooking && (
            <div className="rounded-2xl border border-[#BFE6CE] bg-[#F4FBF7] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0B6B3A]">
                    {aiReadyForPayment
                      ? 'Payment Required to Confirm'
                      : 'Confirm Appointment Details'}
                  </p>
                  <p className="text-sm font-bold text-[#0F1B3D] mt-0.5">
                    {pendingProposal.doctorName}
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                    {pendingProposal.appointmentDate} ·{' '}
                    {formatSlot12h(pendingProposal.startTime)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Fee</p>
                  <p className="text-lg font-bold text-[#0B6B3A] tabular-nums">
                    ₹{pendingProposal.consultationFee}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {!aiReadyForPayment ? (
                  <button
                    type="button"
                    disabled={aiThinking}
                    onClick={() => void sendChatMessage('Yes, confirm this appointment')}
                    className="flex-1 min-h-[40px] px-4 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    Yes, Confirm Slot
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={paymentProcessing}
                    onClick={() => void handlePayFromAiProposal()}
                    className="flex-1 min-h-[42px] px-4 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {paymentProcessing
                        ? 'Opening Razorpay...'
                        : `Pay ₹${pendingProposal.consultationFee} with Razorpay`}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenManualForProposal}
                  className="min-h-[40px] px-4 rounded-full border border-[#0B6B3A] text-[#0B6B3A] hover:bg-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Book / Edit Manually
                </button>
              </div>
            </div>
          )}

          {/* Confirmed + Paid Banner inside full-screen AI Assistant */}
          {fullScreenChat && confirmedBooking && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Appointment Confirmed</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-xs font-semibold tabular-nums">
                  Payment Paid · ₹{confirmedBooking.consultation_fee}
                </span>
              </div>
              <p className="text-xs text-emerald-900 tabular-nums">
                {confirmedBooking.doctor?.full_name} · {confirmedBooking.appointment_date}{' '}
                at {formatSlot12h(confirmedBooking.start_time)}
                {confirmedBooking.payment_id
                  ? ` · Razorpay ID: ${confirmedBooking.payment_id}`
                  : ''}
              </p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('appointments')}
                  className="text-xs font-semibold text-[#0B6B3A] underline cursor-pointer"
                >
                  View in My Appointments
                </button>
              )}
            </div>
          )}
        </div>

        {/* Quick Reply Suggestion Chips */}
        <div className="flex flex-wrap gap-2">
          {quickReplies.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={aiThinking}
              onClick={() => void sendChatMessage(chip)}
              className="min-h-[34px] px-3.5 py-1 rounded-full border border-[#BFE6CE] bg-white hover:bg-[#ECF8F1] text-xs font-medium text-[#0B6B3A] cursor-pointer transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        {aiError && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {aiError}
          </div>
        )}
      </div>

      {/* Input & Voice Recording Bar */}
      <div className="mt-4 space-y-2">
        {(isRecording || isTranscribing) && (
          <div className="flex items-center justify-between rounded-full bg-[#ECF8F1] border border-[#BDE5CE] px-4 py-1.5 text-xs font-semibold text-[#0B6B3A]">
            <span className="inline-flex items-center gap-2">
              {isRecording ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                  <span>
                    Listening (EN / ಕನ್ನಡ / ತುಳು)... {recordingSeconds}s
                  </span>
                </>
              ) : (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Recognizing your words...</span>
                </>
              )}
            </span>
            {isRecording && (
              <button
                type="button"
                onClick={() => void handleToggleVoiceRecording()}
                className="text-red-700 underline cursor-pointer"
              >
                Stop &amp; Send
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={handleChatSubmit}
          className="rounded-full border border-[#DCE8E1] bg-white pl-4 pr-1.5 py-1.5 flex items-center gap-2"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Speak or type in English, ಕನ್ನಡ, or ತುಳು..."
            className="flex-1 min-w-0 text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none bg-transparent"
          />
          <button
            type="button"
            disabled={isTranscribing || aiThinking}
            onClick={() => void handleToggleVoiceRecording()}
            className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              isRecording
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'text-[#0B6B3A] hover:bg-[#ECF8F1]'
            }`}
            aria-label={isRecording ? 'Stop voice recording' : 'Speak in English, Kannada, or Tulu'}
            title={isRecording ? 'Stop & recognize voice' : 'Speak in English, Kannada, or Tulu'}
          >
            {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            type="submit"
            disabled={aiThinking || !chatInput.trim()}
            className="min-w-[40px] min-h-[40px] rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-50 text-white flex items-center justify-center cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );

  if (fullScreenChat) {
    return <div className="max-w-4xl mx-auto">{aiCard}</div>;
  }

  return (
    <div className="space-y-4">
      {/* Mobile AI vs Manual Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 lg:hidden bg-[#EAF3EE] p-1 rounded-full">
        <button
          type="button"
          onClick={() => setMobileTab('ai')}
          className={`min-h-[42px] rounded-full text-sm font-semibold cursor-pointer ${
            mobileTab === 'ai' ? 'bg-[#0B6B3A] text-white' : 'text-[#0F1B3D]'
          }`}
        >
          AI Assistant
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('manual')}
          className={`min-h-[42px] rounded-full text-sm font-semibold cursor-pointer ${
            mobileTab === 'manual' ? 'bg-[#0B6B3A] text-white' : 'text-[#0F1B3D]'
          }`}
        >
          Book Manually
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className={mobileTab === 'ai' ? 'block' : 'hidden lg:block'}>
          {aiCard}
        </div>

        <section
          className={`bg-white rounded-[20px] border border-[#E5EFE9] p-6 flex flex-col justify-between ${
            mobileTab === 'manual' ? 'block' : 'hidden lg:block'
          }`}
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          {confirmedBooking ? (
            <div className="space-y-5 py-2">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#0F1B3D]">
                      Appointment Confirmed!
                    </h2>
                    <p className="text-xs text-slate-600">
                      Booking Code:{' '}
                      <span className="font-mono font-bold text-[#0B6B3A]">
                        {confirmedBooking.booking_code ?? confirmedBooking.id.slice(0, 8)}
                      </span>
                    </p>
                  </div>
                </div>

                <span className="px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold tabular-nums">
                  Payment Paid · ₹{confirmedBooking.consultation_fee}
                </span>
              </div>

              <div className="rounded-2xl bg-[#F6FBF8] border border-[#CBEAD7] p-4 space-y-2 text-sm">
                <p className="font-bold text-[#0F1B3D]">
                  {confirmedBooking.doctor?.full_name ??
                    selectedDoctor?.full_name ??
                    'Clinic Doctor'}
                </p>
                <p className="text-[#15803D] font-medium">
                  {confirmedBooking.service?.name ??
                    selectedService?.name ??
                    confirmedBooking.doctor?.speciality ??
                    selectedDoctor?.speciality ??
                    'Consultation'}
                </p>
                <p className="text-slate-700 tabular-nums">
                  {confirmedBooking.appointment_date} at{' '}
                  {formatSlot12h(confirmedBooking.start_time)}
                </p>
                <p className="font-semibold text-[#0B6B3A] tabular-nums">
                  Amount Paid: ₹{confirmedBooking.consultation_fee}
                </p>
                {confirmedBooking.payment_id && (
                  <p className="text-xs text-slate-600 font-mono">
                    Razorpay Payment ID: {confirmedBooking.payment_id}
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('appointments')}
                    className="flex-1 min-h-[44px] rounded-full bg-[#0B6B3A] hover:bg-[#08552E] text-white text-sm font-semibold cursor-pointer"
                  >
                    View My Appointments
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmedBooking(null)}
                  className="flex-1 min-h-[44px] rounded-full border border-[#0B6B3A] text-[#0B6B3A] hover:bg-[#ECF8F1] text-sm font-semibold cursor-pointer"
                >
                  Book Another Slot
                </button>
              </div>
            </div>
          ) : pendingManualPayment ? (
            <div className="space-y-5 py-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#0F1B3D]">
                      Complete Payment to Confirm
                    </h2>
                    <p className="text-xs text-slate-600">
                      Pay consultation fee via Razorpay before confirming appointment
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F6FBF8] border border-[#CBEAD7] p-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Doctor</span>
                  <span className="font-bold text-[#0F1B3D]">
                    {pendingManualPayment.doctor.full_name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Specialty</span>
                  <span className="font-semibold text-[#15803D]">
                    {pendingManualPayment.service?.name ??
                      pendingManualPayment.doctor.speciality}
                  </span>
                </div>
                <div className="flex items-center justify-between tabular-nums">
                  <span className="text-slate-600">Date &amp; Time</span>
                  <span className="font-semibold text-[#0F1B3D]">
                    {pendingManualPayment.appointmentDate} ·{' '}
                    {formatSlot12h(pendingManualPayment.startTime)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#DCEEE3] flex items-center justify-between tabular-nums">
                  <span className="font-semibold text-[#0F1B3D]">Total Payable</span>
                  <span className="text-xl font-bold text-[#0B6B3A]">
                    ₹{pendingManualPayment.fee}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#ECF8F1] border border-[#CBEAD7] px-4 py-3 text-xs text-[#085C33] flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#0B6B3A]" />
                <span>
                  Your appointment will be confirmed immediately once your ₹
                  {pendingManualPayment.fee} Razorpay payment is verified.
                </span>
              </div>

              {bookingError && (
                <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-medium">
                  {bookingError}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={paymentProcessing}
                  onClick={() => void executePaymentAndConfirm(pendingManualPayment)}
                  className="w-full min-h-[48px] rounded-full text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--color-brand-primary)' }}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {paymentProcessing
                      ? 'Processing Razorpay Payment...'
                      : `Pay ₹${pendingManualPayment.fee} with Razorpay`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={paymentProcessing}
                  onClick={() => {
                    setPendingManualPayment(null);
                    setBookingError(null);
                  }}
                  className="w-full min-h-[42px] rounded-full border border-[#DCE8E1] text-xs font-semibold text-slate-600 hover:bg-[#F8FBF9] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Edit Doctor / Time Slot</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleManualReviewSubmit} className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
                    <Stethoscope className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#0F1B3D]">
                      Schedule Appointment
                    </h2>
                    <p className="text-xs text-slate-600">
                      Select doctor, date, and time slot, then pay to confirm
                    </p>
                  </div>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('doctors')}
                    className="text-xs font-semibold text-[#0B6B3A] hover:underline cursor-pointer shrink-0"
                  >
                    Browse Doctors
                  </button>
                )}
              </div>

              {selectedDoctor && (
                <div className="rounded-2xl bg-[#ECF8F1] border border-[#CBEAD7] p-3.5 flex items-center gap-3">
                  {selectedDoctor.photo_url ? (
                    <img
                      src={selectedDoctor.photo_url}
                      alt={selectedDoctor.full_name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover shrink-0"
                    />
                  ) : (
                    <DoctorAvatar name={selectedDoctor.full_name} className="w-12 h-14" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F1B3D] truncate">
                      {selectedDoctor.full_name}
                    </p>
                    <p className="text-xs font-semibold text-[#15803D] truncate">
                      {selectedDoctor.speciality}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-[#0B6B3A] tabular-nums">
                      ₹{selectedService?.fee ?? selectedDoctor.consultation_fee}
                    </p>
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      {selectedDoctor.slot_duration_mins} mins
                    </p>
                  </div>
                </div>
              )}

              {services.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-600">
                    Medical Service (Optional)
                  </span>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => onSelectServiceId(e.target.value)}
                    className="w-full h-11 px-4 rounded-2xl border border-[#DCE8E1] text-sm text-[#0F1B3D] bg-white focus:outline-none focus:border-[#0B6B3A]"
                  >
                    <option value="">General Consultation</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (₹{s.fee} · {s.duration_mins} mins)
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                  <UserRound className="w-3.5 h-3.5 text-[#0B6B3A]" />
                  <span>Select Doctor</span>
                </span>
                <select
                  value={selectedDoctorId}
                  onChange={(e) => onSelectDoctorId(e.target.value)}
                  required
                  className="w-full h-11 px-4 rounded-2xl border border-[#DCE8E1] text-sm text-[#0F1B3D] bg-white focus:outline-none focus:border-[#0B6B3A]"
                >
                  <option value="">
                    {doctors.length === 0
                      ? 'No doctors loaded yet'
                      : 'Select Doctor'}
                  </option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} — {d.speciality} (₹{d.consultation_fee})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#0B6B3A]" />
                  <span>Select Date</span>
                </span>
                <input
                  type="date"
                  value={selectedDate}
                  min={todayStr}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  required
                  className="w-full h-11 px-4 rounded-2xl border border-[#DCE8E1] text-sm text-[#0F1B3D] bg-white focus:outline-none focus:border-[#0B6B3A]"
                />
              </label>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0B6B3A]" />
                  <span>Available Time Slots</span>
                </span>

                {!selectedDoctor ? (
                  <p className="text-xs text-slate-500 rounded-xl bg-[#F8FBF9] border border-[#E5EFE9] px-3.5 py-2.5">
                    Choose a doctor above to view available appointment slots.
                  </p>
                ) : loadingSlots ? (
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="h-9 rounded-full bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : slots.length === 0 ? (
                  <p className="text-xs text-amber-800 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5">
                    Clinic closed or no slots available on this date (Sundays closed). Try another date.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
                    {slots.map((slot) => {
                      const active = selectedStartTime === slot.start_time;
                      return (
                        <button
                          key={slot.start_time}
                          type="button"
                          disabled={!slot.is_available}
                          onClick={() => setSelectedStartTime(slot.start_time)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors tabular-nums ${
                            !slot.is_available
                              ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                              : active
                                ? 'bg-[#0B6B3A] text-white border-[#0B6B3A] cursor-pointer'
                                : 'bg-white text-[#0F1B3D] border-[#DCE8E1] hover:border-[#0B6B3A] cursor-pointer'
                          }`}
                        >
                          {formatSlot12h(slot.start_time)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">
                  Visit Notes (Optional)
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Symptoms, follow-up reason, or language preference..."
                  className="w-full h-11 px-4 rounded-2xl border border-[#DCE8E1] text-sm text-[#0F1B3D] bg-white focus:outline-none focus:border-[#0B6B3A]"
                />
              </label>

              {bookingError && (
                <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-medium">
                  {bookingError}
                </div>
              )}

              <button
                type="submit"
                disabled={!selectedDoctor || !selectedStartTime}
                className="w-full min-h-[48px] rounded-full text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-55"
                style={{ backgroundColor: 'var(--color-brand-primary)' }}
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  {selectedDoctor
                    ? `Proceed to Pay ₹${selectedService?.fee ?? selectedDoctor.consultation_fee}`
                    : 'Proceed to Payment'}
                </span>
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

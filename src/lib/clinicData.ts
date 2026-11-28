import { isSupabaseConfigured, supabase } from './supabase';
import type {
  AppointmentRecord,
  BookingSource,
  ConsentRecord,
  Doctor,
  DoctorAlias,
  FaqItem,
  HealthRecord,
  MedicalService,
  SpecialityAlias,
  SupportedLanguage,
} from '../types/database';
import type { NotificationItem } from '../components/layout/types';

export interface DataResult<T> {
  data: T;
  error: string | null;
  needsConfig?: boolean;
  usingStarterCatalog?: boolean;
}

export interface TimeSlotOption {
  start_time: string;
  end_time: string;
  is_available: boolean;
}

export const STARTER_DOCTORS: Doctor[] = [
  {
    id: '11111111-1111-1111-1111-111111111101',
    full_name: 'Dr. Rahul Mehta',
    speciality: 'Cardiology',
    qualification: 'MD, DM (Cardiology)',
    experience_years: 15,
    bio: 'Senior interventional cardiologist specializing in preventive heart care and echocardiography.',
    consultation_fee: 800,
    slot_duration_mins: 30,
    languages: ['English', 'Hindi', 'Kannada'],
    photo_url: null,
    rating: 4.8,
    review_count: 128,
    available_today: true,
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111102',
    full_name: 'Dr. Priya Sharma',
    speciality: 'Dermatology',
    qualification: 'MBBS, MD (DVL)',
    experience_years: 12,
    bio: 'Clinical and pediatric dermatologist focused on skin allergies, acne care, and hair restoration.',
    consultation_fee: 700,
    slot_duration_mins: 30,
    languages: ['English', 'Hindi', 'Kannada'],
    photo_url: null,
    rating: 4.7,
    review_count: 94,
    available_today: true,
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111103',
    full_name: 'Dr. Arjun Rao',
    speciality: 'General Medicine',
    qualification: 'MBBS, MD (General Medicine)',
    experience_years: 14,
    bio: 'General physician for routine checkups, diabetes care, fever, and chronic disease management.',
    consultation_fee: 600,
    slot_duration_mins: 30,
    languages: ['English', 'Kannada', 'Tulu'],
    photo_url: null,
    rating: 4.9,
    review_count: 156,
    available_today: true,
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111104',
    full_name: 'Dr. Meera Nair',
    speciality: 'Gynecology',
    qualification: 'MBBS, MS (OBG)',
    experience_years: 11,
    bio: "Women's health specialist providing prenatal care, PCOS management, and preventive screenings.",
    consultation_fee: 750,
    slot_duration_mins: 30,
    languages: ['English', 'Malayalam', 'Kannada'],
    photo_url: null,
    rating: 4.8,
    review_count: 112,
    available_today: true,
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111106',
    full_name: 'Dr. Kavitha Menon',
    speciality: 'Neurology',
    qualification: 'MD, DM (Neurology)',
    experience_years: 13,
    bio: 'Neurologist treating migraine, neuropathy, epilepsy, and movement disorders.',
    consultation_fee: 900,
    slot_duration_mins: 45,
    languages: ['English', 'Malayalam'],
    photo_url: null,
    rating: 4.7,
    review_count: 64,
    available_today: true,
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111105',
    full_name: 'Dr. Arvind Rao',
    speciality: 'Dental Care',
    qualification: 'BDS, MDS',
    experience_years: 10,
    bio: 'Dental surgeon specializing in dental cleaning, root canal therapy, and restorative care.',
    consultation_fee: 550,
    slot_duration_mins: 30,
    languages: ['English', 'Kannada', 'Tulu', 'Malayalam'],
    photo_url: null,
    rating: 4.6,
    review_count: 78,
    available_today: true,
    is_active: true,
  },
];

export const STARTER_SERVICES: MedicalService[] = [
  {
    id: '22222222-2222-2222-2222-222222222201',
    name: 'General Medicine',
    description: 'Routine checkups and general healthcare.',
    icon_name: 'stethoscope',
    duration_mins: 30,
    fee: 600,
    speciality: 'General Medicine',
    is_active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222202',
    name: 'Dental Care',
    description: 'Healthy smile, better you.',
    icon_name: 'smile',
    duration_mins: 30,
    fee: 550,
    speciality: 'Dental Care',
    is_active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222203',
    name: 'Cardiology',
    description: 'Expert heart care for a healthier life.',
    icon_name: 'heart-pulse',
    duration_mins: 30,
    fee: 800,
    speciality: 'Cardiology',
    is_active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222204',
    name: 'Dermatology',
    description: 'Care for your skin and hair.',
    icon_name: 'sparkles',
    duration_mins: 30,
    fee: 700,
    speciality: 'Dermatology',
    is_active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222205',
    name: 'Gynecology',
    description: "Women's health, our priority.",
    icon_name: 'heart-handshake',
    duration_mins: 30,
    fee: 750,
    speciality: 'Gynecology',
    is_active: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222206',
    name: 'Neurology',
    description: 'Expert care for your brain and nerves.',
    icon_name: 'brain',
    duration_mins: 45,
    fee: 900,
    speciality: 'Neurology',
    is_active: true,
  },
];

export const STARTER_DOCTOR_SERVICES: Array<{ doctor_id: string; service_id: string }> = [
  { doctor_id: '11111111-1111-1111-1111-111111111101', service_id: '22222222-2222-2222-2222-222222222203' },
  { doctor_id: '11111111-1111-1111-1111-111111111102', service_id: '22222222-2222-2222-2222-222222222204' },
  { doctor_id: '11111111-1111-1111-1111-111111111103', service_id: '22222222-2222-2222-2222-222222222201' },
  { doctor_id: '11111111-1111-1111-1111-111111111104', service_id: '22222222-2222-2222-2222-222222222205' },
  { doctor_id: '11111111-1111-1111-1111-111111111105', service_id: '22222222-2222-2222-2222-222222222202' },
  { doctor_id: '11111111-1111-1111-1111-111111111106', service_id: '22222222-2222-2222-2222-222222222206' },
];

export const STARTER_DOCTOR_ALIASES: DoctorAlias[] = [
  { id: 'alias-doc-1', doctor_id: '11111111-1111-1111-1111-111111111101', language: 'kn', alias_text: 'ಡಾ. ರಾಹುಲ್ ಮೆಹ್ತಾ' },
  { id: 'alias-doc-2', doctor_id: '11111111-1111-1111-1111-111111111104', language: 'ml', alias_text: 'ഡോ. മീര നായർ' },
  { id: 'alias-doc-3', doctor_id: '11111111-1111-1111-1111-111111111105', language: 'kn', alias_text: 'ಡಾ. ಅರವಿಂದ್ ರಾವ್' },
];

export const STARTER_SPECIALITY_ALIASES: SpecialityAlias[] = [
  { id: 'alias-spec-1', speciality: 'Cardiology', language: 'kn', alias_text: 'ಹೃದಯ ತಜ್ಞರು' },
  { id: 'alias-spec-2', speciality: 'Cardiology', language: 'ml', alias_text: 'ഹൃദ്രോഗ വിഭാഗം' },
  { id: 'alias-spec-3', speciality: 'Dermatology', language: 'kn', alias_text: 'ಚರ್ಮ ರೋಗ' },
  { id: 'alias-spec-4', speciality: 'General Medicine', language: 'kn', alias_text: 'ಸಾಮಾನ್ಯ ವೈದ್ಯಕೀಯ' },
  { id: 'alias-spec-5', speciality: 'Dental Care', language: 'kn', alias_text: 'ದಂತ ವೈದ್ಯಕೀಯ' },
];

export const STARTER_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    language: 'en',
    category: 'Booking',
    question: 'How long is a selected time slot held during booking?',
    answer:
      'Your selected appointment slot is temporarily held while you confirm your details and finalize your booking.',
    sort_order: 1,
  },
  {
    id: 'faq-2',
    language: 'en',
    category: 'Cancellations',
    question: 'What is the clinic cancellation and reschedule policy?',
    answer:
      'You can reschedule or cancel upcoming confirmed appointments anytime from the My Appointments tab.',
    sort_order: 2,
  },
  {
    id: 'faq-3',
    language: 'en',
    category: 'Privacy',
    question: 'How is my health and booking data protected?',
    answer:
      'We follow DPDP Act 2023 principles with explicit patient consent, encrypted storage, and strict access controls.',
    sort_order: 3,
  },
];

function isMissingSchemaTableError(
  message?: string | null,
  code?: string | null
): boolean {
  const m = (message ?? '').toLowerCase();
  const c = (code ?? '').toLowerCase();
  return (
    c === '42p01' ||
    c === 'pgrst205' ||
    c === 'pgrst202' ||
    m.includes('schema cache') ||
    m.includes('does not exist') ||
    m.includes('could not find the table') ||
    m.includes('could not find the function')
  );
}

function getLocalAppointmentsKey(userId: string): string {
  return `medicare_appointments_${userId}`;
}

function readLocalAppointments(userId: string): AppointmentRecord[] {
  try {
    const raw = window.localStorage.getItem(getLocalAppointmentsKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as AppointmentRecord[];
  } catch {
    return [];
  }
}

function writeLocalAppointments(
  userId: string,
  records: AppointmentRecord[]
): void {
  try {
    window.localStorage.setItem(
      getLocalAppointmentsKey(userId),
      JSON.stringify(records)
    );
  } catch {
    // Ignore storage quota errors
  }
}

interface PaymentReceipt {
  payment_status: 'paid';
  payment_id: string;
  razorpay_order_id?: string | null;
}

function getPaymentReceiptsKey(userId: string): string {
  return `medicare_payment_receipts_${userId}`;
}

function readPaymentReceipts(userId: string): Record<string, PaymentReceipt> {
  try {
    const raw = window.localStorage.getItem(getPaymentReceiptsKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, PaymentReceipt>)
      : {};
  } catch {
    return {};
  }
}

function savePaymentReceipt(
  userId: string,
  appointmentId: string,
  receipt: PaymentReceipt
): void {
  try {
    const map = readPaymentReceipts(userId);
    map[appointmentId] = receipt;
    window.localStorage.setItem(getPaymentReceiptsKey(userId), JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

function hydratePaymentReceipts(
  userId: string,
  records: AppointmentRecord[]
): AppointmentRecord[] {
  const receipts = readPaymentReceipts(userId);
  return records.map((r) => {
    const rec = receipts[r.id];
    if (rec && !r.payment_status) {
      return { ...r, ...rec };
    }
    return r;
  });
}

async function fetchBackendDoctorsFallback(): Promise<Doctor[]> {
  try {
    const res = await fetch('/api/catalog/doctors');
    if (!res.ok) return STARTER_DOCTORS;
    const data = (await res.json()) as { doctors?: Doctor[] };
    if (Array.isArray(data.doctors)) return data.doctors;
    return STARTER_DOCTORS;
  } catch {
    return STARTER_DOCTORS;
  }
}

async function fetchBackendServicesFallback(): Promise<MedicalService[]> {
  try {
    const res = await fetch('/api/catalog/services');
    if (!res.ok) return STARTER_SERVICES;
    const data = (await res.json()) as { services?: MedicalService[] };
    if (Array.isArray(data.services)) return data.services;
    return STARTER_SERVICES;
  } catch {
    return STARTER_SERVICES;
  }
}

export async function fetchDoctorsDirectory(): Promise<
  DataResult<{
    doctors: Doctor[];
    doctorAliases: DoctorAlias[];
    specialityAliases: SpecialityAlias[];
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    const backendDoctors = await fetchBackendDoctorsFallback();
    return {
      data: {
        doctors: backendDoctors,
        doctorAliases: STARTER_DOCTOR_ALIASES,
        specialityAliases: STARTER_SPECIALITY_ALIASES,
      },
      error: null,
      usingStarterCatalog: true,
    };
  }

  const [docRes, docAliasRes, specAliasRes] = await Promise.all([
    supabase.from('doctors').select('*').eq('is_active', true).order('full_name'),
    supabase.from('doctor_aliases').select('*'),
    supabase.from('speciality_aliases').select('*'),
  ]);

  if (docRes.error) {
    if (isMissingSchemaTableError(docRes.error.message, docRes.error.code)) {
      const backendDoctors = await fetchBackendDoctorsFallback();
      return {
        data: {
          doctors: backendDoctors,
          doctorAliases: STARTER_DOCTOR_ALIASES,
          specialityAliases: STARTER_SPECIALITY_ALIASES,
        },
        error: null,
        usingStarterCatalog: true,
      };
    }
    return {
      data: { doctors: [], doctorAliases: [], specialityAliases: [] },
      error: docRes.error.message,
    };
  }

  const loadedDoctors = (docRes.data ?? []) as Doctor[];
  if (loadedDoctors.length === 0) {
    const backendDoctors = await fetchBackendDoctorsFallback();
    return {
      data: {
        doctors: backendDoctors,
        doctorAliases: STARTER_DOCTOR_ALIASES,
        specialityAliases: STARTER_SPECIALITY_ALIASES,
      },
      error: null,
      usingStarterCatalog: true,
    };
  }

  return {
    data: {
      doctors: loadedDoctors,
      doctorAliases: (docAliasRes.data ?? []) as DoctorAlias[],
      specialityAliases: (specAliasRes.data ?? []) as SpecialityAlias[],
    },
    error: null,
  };
}

export async function fetchMedicalServices(): Promise<
  DataResult<{
    services: MedicalService[];
    doctorServices: Array<{ doctor_id: string; service_id: string }>;
  }>
> {
  if (!isSupabaseConfigured || !supabase) {
    const backendServices = await fetchBackendServicesFallback();
    return {
      data: {
        services: backendServices,
        doctorServices: STARTER_DOCTOR_SERVICES,
      },
      error: null,
      usingStarterCatalog: true,
    };
  }

  const [srvRes, mapRes] = await Promise.all([
    supabase.from('services').select('*').eq('is_active', true).order('name'),
    supabase.from('doctor_services').select('doctor_id, service_id'),
  ]);

  if (srvRes.error) {
    if (isMissingSchemaTableError(srvRes.error.message, srvRes.error.code)) {
      const backendServices = await fetchBackendServicesFallback();
      return {
        data: {
          services: backendServices,
          doctorServices: STARTER_DOCTOR_SERVICES,
        },
        error: null,
        usingStarterCatalog: true,
      };
    }
    return {
      data: { services: [], doctorServices: [] },
      error: srvRes.error.message,
    };
  }

  const loadedServices = (srvRes.data ?? []) as MedicalService[];
  if (loadedServices.length === 0) {
    const backendServices = await fetchBackendServicesFallback();
    return {
      data: {
        services: backendServices,
        doctorServices: STARTER_DOCTOR_SERVICES,
      },
      error: null,
      usingStarterCatalog: true,
    };
  }

  return {
    data: {
      services: loadedServices,
      doctorServices: (mapRes.data ?? []) as Array<{
        doctor_id: string;
        service_id: string;
      }>,
    },
    error: null,
  };
}

export async function fetchUserAppointments(
  userId: string
): Promise<DataResult<AppointmentRecord[]>> {
  const localRecords = readLocalAppointments(userId);

  if (!isSupabaseConfigured || !supabase) {
    return {
      data: hydratePaymentReceipts(userId, localRecords),
      error: null,
      usingStarterCatalog: true,
    };
  }

  const { data, error } = await supabase
    .from('appointments')
    .select(
      '*, doctor:doctors(id, full_name, speciality, photo_url), service:services(id, name)'
    )
    .eq('user_id', userId)
    .order('appointment_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (error) {
    if (isMissingSchemaTableError(error.message, error.code)) {
      return {
        data: hydratePaymentReceipts(userId, localRecords),
        error: null,
        usingStarterCatalog: true,
      };
    }
    return {
      data: hydratePaymentReceipts(userId, localRecords),
      error: error.message,
    };
  }

  const remoteRecords = (data ?? []) as AppointmentRecord[];
  if (localRecords.length === 0) {
    return { data: hydratePaymentReceipts(userId, remoteRecords), error: null };
  }

  const mergedIds = new Set(remoteRecords.map((r) => r.id));
  const combined = [
    ...remoteRecords,
    ...localRecords.filter((r) => !mergedIds.has(r.id)),
  ].sort((a, b) =>
    `${a.appointment_date} ${a.start_time}`.localeCompare(
      `${b.appointment_date} ${b.start_time}`
    )
  );
  return { data: hydratePaymentReceipts(userId, combined), error: null };
}

function buildDefaultClinicSlots(
  dateStr: string,
  slotDurationMins: number
): TimeSlotOption[] {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime()) || d.getDay() === 0) {
    return [];
  }

  const step = Math.max(15, slotDurationMins || 30);
  const windows: Array<[number, number]> = [
    [9 * 60, 13 * 60],
    [14 * 60 + 30, 18 * 60],
  ];

  const fmt = (mins: number) => {
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    return `${h}:${m}:00`;
  };

  const slots: TimeSlotOption[] = [];
  for (const [startMin, endMin] of windows) {
    let cursor = startMin;
    while (cursor + step <= endMin) {
      slots.push({
        start_time: fmt(cursor),
        end_time: fmt(cursor + step),
        is_available: true,
      });
      cursor += step;
    }
  }
  return slots;
}

export async function fetchDoctorAvailableSlots(
  doctorId: string,
  dateStr: string,
  slotDurationMins: number,
  userAppointments: AppointmentRecord[] = []
): Promise<DataResult<TimeSlotOption[]>> {
  const takenTimes = new Set(
    userAppointments
      .filter(
        (a) =>
          a.doctor_id === doctorId &&
          a.appointment_date === dateStr &&
          a.status !== 'cancelled' &&
          a.status !== 'no_show'
      )
      .map((a) => a.start_time.slice(0, 5))
  );

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('get_doctor_available_slots', {
      _doctor_id: doctorId,
      _date: dateStr,
    });

    if (!error && Array.isArray(data)) {
      return {
        data: data.map(
          (row: { start_time: string; end_time: string; is_available: boolean }) => ({
            start_time: row.start_time,
            end_time: row.end_time,
            is_available:
              Boolean(row.is_available) &&
              !takenTimes.has(row.start_time.slice(0, 5)),
          })
        ),
        error: null,
      };
    }
  }

  const slots = buildDefaultClinicSlots(dateStr, slotDurationMins).map((s) => ({
    ...s,
    is_available: !takenTimes.has(s.start_time.slice(0, 5)),
  }));

  return { data: slots, error: null };
}

export async function createPatientAppointment(params: {
  userId: string;
  doctor: Doctor;
  service?: MedicalService | null;
  serviceId?: string | null;
  serviceFee?: number | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  bookingSource?: BookingSource;
  notes?: string;
  paymentStatus?: 'paid' | 'pending';
  paymentId?: string | null;
  razorpayOrderId?: string | null;
}): Promise<DataResult<AppointmentRecord | null>> {
  const bookingCode = `MC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const paymentReceiptSuffix = params.paymentId
    ? `Razorpay Payment Paid (${params.paymentId})`
    : '';
  const combinedNotes = [params.notes?.trim(), paymentReceiptSuffix]
    .filter(Boolean)
    .join(' · ');

  const attachReceipt = (record: AppointmentRecord): AppointmentRecord => {
    if (params.paymentStatus === 'paid' && params.paymentId) {
      savePaymentReceipt(params.userId, record.id, {
        payment_status: 'paid',
        payment_id: params.paymentId,
        razorpay_order_id: params.razorpayOrderId ?? null,
      });
      return {
        ...record,
        payment_status: 'paid',
        payment_id: params.paymentId,
        razorpay_order_id: params.razorpayOrderId ?? null,
      };
    }
    return record;
  };

  const saveLocalBooking = (): DataResult<AppointmentRecord> => {
    const existing = readLocalAppointments(params.userId);
    const conflict = existing.some(
      (a) =>
        a.doctor_id === params.doctor.id &&
        a.appointment_date === params.appointmentDate &&
        a.start_time.slice(0, 5) === params.startTime.slice(0, 5) &&
        a.status !== 'cancelled' &&
        a.status !== 'no_show'
    );
    if (conflict) {
      return {
        data: existing[0],
        error: 'This time slot is already booked. Please pick another slot.',
      };
    }

    const newRecord: AppointmentRecord = attachReceipt({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      booking_code: bookingCode,
      user_id: params.userId,
      doctor_id: params.doctor.id,
      service_id: params.serviceId ?? params.service?.id ?? null,
      appointment_date: params.appointmentDate,
      start_time: params.startTime,
      end_time: params.endTime,
      status: 'confirmed',
      consultation_fee: params.serviceFee ?? params.doctor.consultation_fee,
      booking_source: params.bookingSource ?? 'manual',
      clinic_location: 'Main Clinic',
      notes: combinedNotes || null,
      created_at: new Date().toISOString(),
      payment_status: params.paymentStatus ?? null,
      payment_id: params.paymentId ?? null,
      razorpay_order_id: params.razorpayOrderId ?? null,
      doctor: {
        id: params.doctor.id,
        full_name: params.doctor.full_name,
        speciality: params.doctor.speciality,
        photo_url: params.doctor.photo_url,
      },
      service: params.service
        ? { id: params.service.id, name: params.service.name }
        : null,
    });

    writeLocalAppointments(params.userId, [...existing, newRecord]);
    return { data: newRecord, error: null, usingStarterCatalog: true };
  };

  if (!isSupabaseConfigured || !supabase) {
    const res = saveLocalBooking();
    return res.error ? { data: null, error: res.error } : res;
  }

  // Prefer atomic RPC from Migration 004
  const rpcRes = await supabase.rpc('create_patient_appointment', {
    _doctor_id: params.doctor.id,
    _service_id: params.serviceId || null,
    _appointment_date: params.appointmentDate,
    _start_time: params.startTime,
    _booking_source: params.bookingSource ?? 'manual',
    _notes: combinedNotes || null,
  });

  if (!rpcRes.error && rpcRes.data) {
    return { data: attachReceipt(rpcRes.data as AppointmentRecord), error: null };
  }

  const rpcMsg = rpcRes.error?.message ?? '';
  if (
    rpcMsg.toLowerCase().includes('unique') ||
    rpcMsg.toLowerCase().includes('duplicate')
  ) {
    return {
      data: null,
      error:
        'This time slot was just booked by another patient. Please pick another slot.',
    };
  }

  if (isMissingSchemaTableError(rpcRes.error?.message, rpcRes.error?.code)) {
    const localRes = saveLocalBooking();
    return localRes.error ? { data: null, error: localRes.error } : localRes;
  }

  const { data, error } = await supabase
    .from('appointments')
    .insert({
      booking_code: bookingCode,
      user_id: params.userId,
      doctor_id: params.doctor.id,
      service_id: params.serviceId || null,
      appointment_date: params.appointmentDate,
      start_time: params.startTime,
      end_time: params.endTime,
      status: 'confirmed',
      consultation_fee: params.serviceFee ?? params.doctor.consultation_fee,
      booking_source: params.bookingSource ?? 'manual',
      clinic_location: 'Main Clinic',
      notes: combinedNotes || null,
    })
    .select(
      '*, doctor:doctors(id, full_name, speciality, photo_url), service:services(id, name)'
    )
    .single();

  if (error) {
    if (isMissingSchemaTableError(error.message, error.code)) {
      const localRes = saveLocalBooking();
      return localRes.error ? { data: null, error: localRes.error } : localRes;
    }
    return { data: null, error: error.message };
  }

  return { data: attachReceipt(data as AppointmentRecord), error: null };
}

export async function cancelPatientAppointment(
  appointmentId: string,
  userId: string
): Promise<{ ok: boolean; error: string | null }> {
  const cancelLocal = () => {
    const existing = readLocalAppointments(userId);
    const updated = existing.map((a) =>
      a.id === appointmentId ? { ...a, status: 'cancelled' as const } : a
    );
    writeLocalAppointments(userId, updated);
  };

  if (appointmentId.startsWith('local-') || !isSupabaseConfigured || !supabase) {
    cancelLocal();
    return { ok: true, error: null };
  }

  const { error } = await supabase
    .from('appointments')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', appointmentId)
    .eq('user_id', userId);

  if (error) {
    if (isMissingSchemaTableError(error.message, error.code)) {
      cancelLocal();
      return { ok: true, error: null };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function fetchUserNotifications(
  userId: string
): Promise<DataResult<NotificationItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    if (isMissingSchemaTableError(error.message, error.code)) {
      return { data: [], error: null };
    }
    return { data: [], error: error.message };
  }
  return { data: (data ?? []) as NotificationItem[], error: null };
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
}

export async function fetchHealthRecords(
  userId: string
): Promise<DataResult<HealthRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('health_records')
    .select('*')
    .eq('user_id', userId)
    .order('recorded_at', { ascending: false });

  if (error) {
    if (isMissingSchemaTableError(error.message, error.code)) {
      return { data: [], error: null };
    }
    return { data: [], error: error.message };
  }
  return { data: (data ?? []) as HealthRecord[], error: null };
}

export async function fetchFaqs(
  language: SupportedLanguage
): Promise<DataResult<FaqItem[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { data: STARTER_FAQS, error: null, usingStarterCatalog: true };
  }

  const { data, error } = await supabase
    .from('faqs')
    .select('*')
    .eq('is_active', true)
    .in('language', [language, 'en'])
    .order('sort_order', { ascending: true });

  if (error) {
    if (isMissingSchemaTableError(error.message, error.code)) {
      return { data: STARTER_FAQS, error: null, usingStarterCatalog: true };
    }
    return { data: [], error: error.message };
  }

  const loadedFaqs = (data ?? []) as FaqItem[];
  if (loadedFaqs.length === 0) {
    return { data: STARTER_FAQS, error: null, usingStarterCatalog: true };
  }
  return { data: loadedFaqs, error: null };
}

export async function fetchUserConsents(
  userId: string
): Promise<DataResult<ConsentRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('consent_records')
    .select('*')
    .eq('user_id', userId)
    .order('granted_at', { ascending: false });

  if (error) {
    if (isMissingSchemaTableError(error.message, error.code)) {
      return { data: [], error: null };
    }
    return { data: [], error: error.message };
  }
  return { data: (data ?? []) as ConsentRecord[], error: null };
}

export type AppRole = 'patient' | 'staff' | 'admin';

export type SupportedLanguage = 'en' | 'kn' | 'ml' | 'tulu' | 'hi';

export type AppointmentStatus =
  | 'pending_otp'
  | 'pending_payment'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type BookingSource = 'manual' | 'ai_chat' | 'voice' | 'widget';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: SupportedLanguage;
  created_at: string;
  updated_at: string;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface Doctor {
  id: string;
  full_name: string;
  speciality: string;
  qualification: string | null;
  experience_years: number;
  bio: string | null;
  consultation_fee: number;
  slot_duration_mins: number;
  languages: string[];
  photo_url: string | null;
  rating: number | null;
  review_count: number;
  available_today?: boolean;
  is_active: boolean;
}

export interface MedicalService {
  id: string;
  name: string;
  description: string | null;
  icon_name: string;
  duration_mins: number;
  fee: number;
  speciality: string | null;
  is_active: boolean;
}

export interface DoctorAlias {
  id: string;
  doctor_id: string;
  language: SupportedLanguage;
  alias_text: string;
}

export interface SpecialityAlias {
  id: string;
  speciality: string;
  language: SupportedLanguage;
  alias_text: string;
}

export interface AppointmentRecord {
  id: string;
  booking_code: string | null;
  user_id: string;
  doctor_id: string;
  service_id: string | null;
  appointment_date: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  consultation_fee: number;
  booking_source: BookingSource;
  clinic_location: string | null;
  notes: string | null;
  created_at: string;
  payment_status?: 'paid' | 'pending' | null;
  payment_id?: string | null;
  razorpay_order_id?: string | null;
  doctor?: Pick<Doctor, 'id' | 'full_name' | 'speciality' | 'photo_url'> | null;
  service?: Pick<MedicalService, 'id' | 'name'> | null;
}

export interface HealthRecord {
  id: string;
  user_id: string;
  title: string;
  record_type: 'visit_summary' | 'prescription' | 'lab_report' | 'imaging';
  doctor_name: string | null;
  recorded_at: string;
  summary: string | null;
  file_url: string | null;
  created_at: string;
}

export interface FaqItem {
  id: string;
  language: SupportedLanguage;
  category: string;
  question: string;
  answer: string;
  sort_order: number;
}

export interface ConsentRecord {
  id: string;
  user_id: string | null;
  purpose: 'account_registration' | 'appointment_booking' | 'voice_transcription' | 'notifications';
  granted: boolean;
  policy_version: string;
  consent_text: string;
  granted_at: string;
  withdrawn_at: string | null;
}

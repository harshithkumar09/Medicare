-- ==============================================================================
-- Migration 003: Doctors, Services, Aliases, Appointments, Records, Notifications, FAQs & Handoffs
-- Safe & idempotent (IF NOT EXISTS). Run manually in Supabase SQL Editor after Migration 002.
-- ==============================================================================

-- 1. Doctors
CREATE TABLE IF NOT EXISTS public.doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  speciality TEXT NOT NULL,
  qualification TEXT,
  experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  bio TEXT,
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 500 CHECK (consultation_fee >= 0),
  slot_duration_mins INTEGER NOT NULL DEFAULT 30 CHECK (slot_duration_mins > 0),
  languages TEXT[] NOT NULL DEFAULT ARRAY['English'],
  photo_url TEXT,
  rating NUMERIC(3, 2),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  available_today BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Medical Services
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  icon_name TEXT NOT NULL DEFAULT 'stethoscope',
  duration_mins INTEGER NOT NULL DEFAULT 30 CHECK (duration_mins > 0),
  fee NUMERIC(10, 2) NOT NULL DEFAULT 500 CHECK (fee >= 0),
  speciality TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Doctor <-> Service Mapping
CREATE TABLE IF NOT EXISTS public.doctor_services (
  doctor_id UUID NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  PRIMARY KEY (doctor_id, service_id)
);

-- 4. Multilingual Doctor & Speciality Aliases
CREATE TABLE IF NOT EXISTS public.doctor_aliases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('en', 'kn', 'ml', 'tulu', 'hi')),
  alias_text TEXT NOT NULL,
  UNIQUE (doctor_id, language, alias_text)
);

CREATE TABLE IF NOT EXISTS public.speciality_aliases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  speciality TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('en', 'kn', 'ml', 'tulu', 'hi')),
  alias_text TEXT NOT NULL,
  UNIQUE (speciality, language, alias_text)
);

-- 5. Appointments (core table; slot locking & holds expand in Phase 5)
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.doctors(id) ON DELETE RESTRICT,
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  appointment_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_otp'
    CHECK (status IN ('pending_otp', 'pending_payment', 'confirmed', 'completed', 'cancelled', 'no_show')),
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  booking_source TEXT NOT NULL DEFAULT 'manual'
    CHECK (booking_source IN ('manual', 'ai_chat', 'voice', 'widget')),
  clinic_location TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_user_date ON public.appointments(user_id, appointment_date DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON public.appointments(doctor_id, appointment_date);

-- 6. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info'
    CHECK (type IN ('booking_confirmed', 'reminder', 'cancellation', 'handoff_reply', 'info')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, created_at DESC);

-- 7. Health Records
CREATE TABLE IF NOT EXISTS public.health_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  record_type TEXT NOT NULL DEFAULT 'visit_summary'
    CHECK (record_type IN ('visit_summary', 'prescription', 'lab_report', 'imaging')),
  doctor_name TEXT,
  recorded_at DATE NOT NULL DEFAULT CURRENT_DATE,
  summary TEXT,
  file_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_health_records_user ON public.health_records(user_id, recorded_at DESC);

-- 8. FAQs & Handoff Requests
CREATE TABLE IF NOT EXISTS public.faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'kn', 'ml', 'tulu', 'hi')),
  category TEXT NOT NULL DEFAULT 'General',
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.handoff_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  contact_info TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'resolved')),
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Enable RLS on all new tables
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.speciality_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handoff_requests ENABLE ROW LEVEL SECURITY;

-- Public directory read policies (admins manage via admin policies)
DROP POLICY IF EXISTS "Public read active doctors" ON public.doctors;
CREATE POLICY "Public read active doctors"
  ON public.doctors FOR SELECT
  USING (is_active = TRUE OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin write doctors" ON public.doctors;
CREATE POLICY "Admin write doctors"
  ON public.doctors FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Public read active services" ON public.services;
CREATE POLICY "Public read active services"
  ON public.services FOR SELECT
  USING (is_active = TRUE OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin write services" ON public.services;
CREATE POLICY "Admin write services"
  ON public.services FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Public read doctor_services" ON public.doctor_services;
CREATE POLICY "Public read doctor_services"
  ON public.doctor_services FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admin write doctor_services" ON public.doctor_services;
CREATE POLICY "Admin write doctor_services"
  ON public.doctor_services FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Public read doctor_aliases" ON public.doctor_aliases;
CREATE POLICY "Public read doctor_aliases"
  ON public.doctor_aliases FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admin write doctor_aliases" ON public.doctor_aliases;
CREATE POLICY "Admin write doctor_aliases"
  ON public.doctor_aliases FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Public read speciality_aliases" ON public.speciality_aliases;
CREATE POLICY "Public read speciality_aliases"
  ON public.speciality_aliases FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admin write speciality_aliases" ON public.speciality_aliases;
CREATE POLICY "Admin write speciality_aliases"
  ON public.speciality_aliases FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

-- Appointments RLS
DROP POLICY IF EXISTS "Users read own appointments" ON public.appointments;
CREATE POLICY "Users read own appointments"
  ON public.appointments FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin manage appointments" ON public.appointments;
CREATE POLICY "Admin manage appointments"
  ON public.appointments FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

-- Notifications RLS
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Health Records RLS
DROP POLICY IF EXISTS "Users read own health_records" ON public.health_records;
CREATE POLICY "Users read own health_records"
  ON public.health_records FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin write health_records" ON public.health_records;
CREATE POLICY "Admin write health_records"
  ON public.health_records FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

-- FAQs RLS
DROP POLICY IF EXISTS "Public read active faqs" ON public.faqs;
CREATE POLICY "Public read active faqs"
  ON public.faqs FOR SELECT
  USING (is_active = TRUE OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin write faqs" ON public.faqs;
CREATE POLICY "Admin write faqs"
  ON public.faqs FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

-- Handoff Requests RLS
DROP POLICY IF EXISTS "Users manage own handoffs" ON public.handoff_requests;
CREATE POLICY "Users manage own handoffs"
  ON public.handoff_requests FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated users create handoffs" ON public.handoff_requests;
CREATE POLICY "Authenticated users create handoffs"
  ON public.handoff_requests FOR INSERT
  WITH CHECK (auth.uid() = user_id OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff update handoffs" ON public.handoff_requests;
CREATE POLICY "Staff update handoffs"
  ON public.handoff_requests FOR UPDATE
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

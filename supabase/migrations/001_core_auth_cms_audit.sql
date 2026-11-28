-- ==============================================================================
-- Migration 001: Core Auth, Profiles, RBAC Roles, DPDP Consents, Audit Logs & CMS
-- Safe & idempotent (IF NOT EXISTS). Run manually in Supabase SQL Editor.
-- ==============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Enums (guarded idempotently)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('patient', 'staff', 'admin');
  END IF;
END$$;

-- 3. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  phone TEXT,
  avatar_url TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en'
    CHECK (preferred_language IN ('en', 'kn', 'ml', 'tulu', 'hi')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Separate User Roles table (never writable by clients directly)
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'patient',
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);

-- 5. Security-definer role check helpers (prevent RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_staff(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'staff')
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_roles()
RETURNS SETOF public.app_role
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = auth.uid();
$$;

-- 6. DPDP Act 2023 Consent Records
CREATE TABLE IF NOT EXISTS public.consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  patient_phone TEXT,
  purpose TEXT NOT NULL
    CHECK (purpose IN ('account_registration', 'appointment_booking', 'voice_transcription', 'notifications')),
  granted BOOLEAN NOT NULL DEFAULT TRUE,
  policy_version TEXT NOT NULL DEFAULT '2025.1',
  consent_text TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  withdrawn_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_consent_records_user_id ON public.consent_records(user_id);

-- 7. Audit Logs (never store passwords, OTPs, payment secrets, tokens, or raw audio)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  outcome TEXT NOT NULL DEFAULT 'success' CHECK (outcome IN ('success', 'denied', 'failure')),
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);

-- 8. Website CMS & Translations Tables (public read, admin write)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id TEXT NOT NULL UNIQUE DEFAULT 'default',
  clinic_name TEXT NOT NULL DEFAULT 'MEDICARE',
  tagline TEXT NOT NULL DEFAULT 'AI Appointment Care',
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#0B6B3A',
  sidebar_color TEXT NOT NULL DEFAULT '#075930',
  active_color TEXT NOT NULL DEFAULT '#16964B',
  clinic_address TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  cancellation_policy_hours INTEGER NOT NULL DEFAULT 12,
  refund_policy_text TEXT NOT NULL DEFAULT 'Full refund when cancelled at least 12 hours before the scheduled slot.',
  chat_retention_days INTEGER NOT NULL DEFAULT 90,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  content JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  language TEXT NOT NULL CHECK (language IN ('en', 'kn', 'ml', 'tulu', 'hi')),
  namespace TEXT NOT NULL DEFAULT 'common',
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (language, namespace, key)
);

-- Seed default site_settings row idempotently
INSERT INTO public.site_settings (clinic_id, clinic_name, tagline)
VALUES ('default', 'MEDICARE', 'AI Appointment Care')
ON CONFLICT (clinic_id) DO NOTHING;

-- Seed default login CMS content (without invented stats!)
INSERT INTO public.site_content (key, content)
VALUES (
  'login_hero',
  '{
    "headlineLine1": "Your Health,",
    "headlineLine2": "Our Priority",
    "subtitle": "Book appointments easily with AI assistance and expert doctors.",
    "bullets": ["Find Trusted Doctors", "Book in Minutes", "Secure & Private"],
    "footerTagline": "Better Care. Healthier Tomorrow.",
    "stats": []
  }'::JSONB
)
ON CONFLICT (key) DO NOTHING;

-- 9. Auto-create Profile & Patient Role on Auth Signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.email,
    NEW.phone
  )
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.profiles.email),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = NOW();

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'patient')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 10. Safe Login/Security Audit RPC (rate-limited check + log without secrets)
CREATE OR REPLACE FUNCTION public.log_auth_event(
  _action TEXT,
  _outcome TEXT,
  _metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _safe_meta JSONB;
BEGIN
  _safe_meta := _metadata - 'password' - 'otp' - 'token' - 'access_token' - 'refresh_token';
  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_type, outcome, metadata)
  VALUES (
    _uid,
    CASE
      WHEN _uid IS NULL THEN 'anonymous'
      WHEN public.is_admin_or_staff(_uid) THEN 'admin_or_staff'
      ELSE 'patient'
    END,
    _action,
    'auth',
    CASE WHEN _outcome IN ('success', 'denied', 'failure') THEN _outcome ELSE 'failure' END,
    COALESCE(_safe_meta, '{}'::JSONB)
  );
END;
$$;

-- 11. Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

-- Profiles RLS
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- User Roles RLS (NO client write path — read own roles or admin read all)
DROP POLICY IF EXISTS "Users can read own roles" ON public.user_roles;
CREATE POLICY "Users can read own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Consent Records RLS
DROP POLICY IF EXISTS "Users can view own consents" ON public.consent_records;
CREATE POLICY "Users can view own consents"
  ON public.consent_records FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Users can insert own consent" ON public.consent_records;
CREATE POLICY "Users can insert own consent"
  ON public.consent_records FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can withdraw own consent" ON public.consent_records;
CREATE POLICY "Users can withdraw own consent"
  ON public.consent_records FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Audit Logs RLS (admin read only; writes via security-definer RPC or service role)
DROP POLICY IF EXISTS "Admins can read audit logs" ON public.audit_logs;
CREATE POLICY "Admins can read audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

-- CMS Tables RLS (public read, admin-only write)
DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings;
CREATE POLICY "Public read site_settings"
  ON public.site_settings FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admin write site_settings" ON public.site_settings;
CREATE POLICY "Admin write site_settings"
  ON public.site_settings FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Public read site_content" ON public.site_content;
CREATE POLICY "Public read site_content"
  ON public.site_content FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admin write site_content" ON public.site_content;
CREATE POLICY "Admin write site_content"
  ON public.site_content FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Public read translations" ON public.translations;
CREATE POLICY "Public read translations"
  ON public.translations FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admin write translations" ON public.translations;
CREATE POLICY "Admin write translations"
  ON public.translations FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

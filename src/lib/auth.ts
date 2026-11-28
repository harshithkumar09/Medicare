import type { User } from '@supabase/supabase-js';
import type { AppRole } from '../types/database';
import { isSupabaseConfigured, requireSupabase } from './supabase';

export interface AuthActionResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
  needsConfig?: boolean;
}

export function getAuthRedirectUrl(): string {
  const configured = import.meta.env.VITE_AUTH_REDIRECT_URL?.trim();
  if (typeof window !== 'undefined') {
    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (configured) {
      const configuredIsLocal =
        configured.includes('localhost') || configured.includes('127.0.0.1');
      if (isLocalHost || !configuredIsLocal) {
        return configured;
      }
    }
    return `${window.location.origin}/`;
  }
  if (configured) return configured;
  return 'https://ais-dev-3q6jhdp4o55hjsnt7h6muj-939733084221.asia-northeast1.run.app/';
}

export async function syncAuthenticatedUserProfile(user: User): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    const client = requireSupabase();
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const fullName =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      null;
    const avatarUrl =
      (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
      (typeof meta.picture === 'string' && meta.picture.trim()) ||
      null;

    const payload: Record<string, unknown> = {
      id: user.id,
      updated_at: new Date().toISOString(),
    };
    if (fullName) payload.full_name = fullName;
    if (user.email) payload.email = user.email;
    if (user.phone) payload.phone = user.phone;
    if (avatarUrl) payload.avatar_url = avatarUrl;

    await client.from('profiles').upsert(payload, { onConflict: 'id' });
  } catch {
    // Profiles table or policy may await migration
  }
}

export async function completeAuthCallbackIfPresent(): Promise<AuthActionResult> {
  if (!isSupabaseConfigured || typeof window === 'undefined') {
    return { ok: true };
  }

  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
  const errorDesc =
    url.searchParams.get('error_description') ||
    url.searchParams.get('error') ||
    hashParams.get('error_description') ||
    hashParams.get('error');

  if (errorDesc) {
    url.searchParams.delete('error');
    url.searchParams.delete('error_description');
    url.searchParams.delete('error_code');
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
    return { ok: false, error: decodeURIComponent(errorDesc.replace(/\+/g, ' ')) };
  }

  // Note: supabase-js with detectSessionInUrl: true automatically exchanges PKCE ?code=
  // during client initialization. Calling exchangeCodeForSession() again would consume
  // the single-use code twice and fail. Instead, wait for getSession() and clean URL.
  const hasAuthParams =
    url.searchParams.has('code') ||
    hashParams.has('access_token') ||
    url.pathname === '/auth/callback';

  if (hasAuthParams) {
    const client = requireSupabase();
    const { data, error } = await client.auth.getSession();

    url.searchParams.delete('code');
    url.searchParams.delete('state');
    const cleanPath = url.pathname === '/auth/callback' ? '/' : url.pathname;
    window.history.replaceState({}, '', `${cleanPath}${url.search}`);

    if (error) {
      return { ok: false, error: error.message };
    }
    if (data.session?.user) {
      await syncAuthenticatedUserProfile(data.session.user);
      await safeLogAuthEvent('google_oauth_login', 'success');
    }
  }

  return { ok: true };
}

const ADMIN_LOCKOUT_KEY = 'medicare_admin_throttle';
const MAX_ADMIN_FAILURES = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

function getAdminThrottleState(): { count: number; lockedUntil: number } {
  try {
    const raw = sessionStorage.getItem(ADMIN_LOCKOUT_KEY);
    if (!raw) return { count: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as { count?: number; lockedUntil?: number };
    return {
      count: typeof parsed.count === 'number' ? parsed.count : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : 0,
    };
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

function recordAdminFailure(): number | null {
  const prev = getAdminThrottleState();
  const count = prev.count + 1;
  const lockedUntil = count >= MAX_ADMIN_FAILURES ? Date.now() + LOCKOUT_MS : 0;
  try {
    sessionStorage.setItem(ADMIN_LOCKOUT_KEY, JSON.stringify({ count, lockedUntil }));
  } catch {
    // Ignore storage restriction
  }
  return lockedUntil > 0 ? Math.ceil((lockedUntil - Date.now()) / 1000) : null;
}

function clearAdminThrottle(): void {
  try {
    sessionStorage.removeItem(ADMIN_LOCKOUT_KEY);
  } catch {
    // Ignore
  }
}

export function getAdminLockoutRemainingSeconds(): number {
  const state = getAdminThrottleState();
  if (state.lockedUntil > Date.now()) {
    return Math.ceil((state.lockedUntil - Date.now()) / 1000);
  }
  return 0;
}

async function safeLogAuthEvent(
  action: string,
  outcome: 'success' | 'denied' | 'failure',
  metadata: Record<string, unknown> = {}
): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    const client = requireSupabase();
    await client.rpc('log_auth_event', {
      _action: action,
      _outcome: outcome,
      _metadata: metadata,
    });
  } catch {
    // Audit RPC may not exist yet before migration 001 is run
  }
}

export async function signInWithGoogle(): Promise<
  AuthActionResult<{ oauthUrl?: string; redirectTo?: string }>
> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable Google OAuth.',
    };
  }

  const client = requireSupabase();
  const redirectTo = getAuthRedirectUrl();
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: isInIframe,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    const isProviderDisabled =
      msg.includes('provider is not enabled') || msg.includes('unsupported provider');
    await safeLogAuthEvent('google_oauth_start', 'failure', { message: error.message });
    return {
      ok: false,
      error: isProviderDisabled
        ? `Google OAuth provider is not enabled in Supabase. Enable Google in Supabase Dashboard > Authentication > Providers and add "${redirectTo}" to Redirect URLs.`
        : error.message,
    };
  }

  // Google blocks accounts.google.com inside iframes (X-Frame-Options: DENY).
  // Navigate top-level tab directly to the Google provider URL without an intermediate prompt.
  if (isInIframe && data?.url) {
    try {
      if (window.top) {
        window.top.location.href = data.url;
        return { ok: true, data: { redirectTo } };
      }
    } catch {
      // Cross-origin frame blocked top navigation; trigger direct provider tab open below
    }

    try {
      const link = document.createElement('a');
      link.href = data.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      return { ok: true, data: { redirectTo } };
    } catch {
      return { ok: true, data: { oauthUrl: data.url, redirectTo } };
    }
  }

  return { ok: true, data: { redirectTo } };
}

export async function sendEmailOtp(
  rawEmail: string
): Promise<AuthActionResult<{ email: string }>> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      error: 'Please enter a valid email address.',
    };
  }

  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error:
        'NEEDS CONFIG: Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable Email OTP.',
    };
  }

  const client = requireSupabase();
  const { error } = await client.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: getAuthRedirectUrl(),
    },
  });

  if (error) {
    await safeLogAuthEvent('email_otp_requested', 'failure', { email });
    return { ok: false, error: error.message };
  }

  await safeLogAuthEvent('email_otp_requested', 'success', { email });
  return { ok: true, data: { email } };
}

export async function verifyEmailOtp(
  rawEmail: string,
  token: string
): Promise<AuthActionResult<{ userId: string; email: string }>> {
  const email = rawEmail.trim().toLowerCase();
  const cleanToken = token.trim();
  if (!/^\d{6,8}$/.test(cleanToken)) {
    return {
      ok: false,
      error: 'Please enter the verification OTP sent to your email.',
    };
  }

  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'Email OTP provider not configured.',
    };
  }

  const client = requireSupabase();
  const { data, error } = await client.auth.verifyOtp({
    email,
    token: cleanToken,
    type: 'email',
  });

  if (error || !data.session || !data.user) {
    await safeLogAuthEvent('email_otp_verified', 'failure', { email });
    return { ok: false, error: error?.message ?? 'Invalid or expired OTP.' };
  }

  await syncAuthenticatedUserProfile(data.user);
  await safeLogAuthEvent('email_otp_verified', 'success', { email });
  return { ok: true, data: { userId: data.user.id, email } };
}

export async function completeEmailPasswordRegistration(params: {
  password: string;
  confirmPassword: string;
  fullName?: string;
  consentGranted: boolean;
  consentText: string;
}): Promise<AuthActionResult> {
  if (params.password.length < 8) {
    return {
      ok: false,
      error: 'Password must be at least 8 characters.',
    };
  }
  if (params.password !== params.confirmPassword) {
    return {
      ok: false,
      error: 'Passwords do not match. Please re-enter to confirm.',
    };
  }
  if (!params.consentGranted) {
    return {
      ok: false,
      error:
        'Explicit consent is required under DPDP Act 2023 principles before completing registration.',
    };
  }
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Supabase is not configured.',
    };
  }

  const client = requireSupabase();
  const trimmedName = params.fullName?.trim();

  const { data, error } = await client.auth.updateUser({
    password: params.password,
    ...(trimmedName ? { data: { full_name: trimmedName } } : {}),
  });

  if (error || !data.user) {
    await safeLogAuthEvent('email_password_setup', 'failure');
    return {
      ok: false,
      error: error?.message ?? 'Could not save your password. Please try again.',
    };
  }

  try {
    const profilePayload: Record<string, unknown> = {
      id: data.user.id,
      email: data.user.email ?? null,
      updated_at: new Date().toISOString(),
    };
    if (trimmedName) profilePayload.full_name = trimmedName;
    await client.from('profiles').upsert(profilePayload, { onConflict: 'id' });

    await client.from('consent_records').insert({
      user_id: data.user.id,
      purpose: 'account_registration',
      granted: true,
      policy_version: '2025.1',
      consent_text: params.consentText,
    });
  } catch {
    // Profile or consent table may await migration
  }

  await safeLogAuthEvent('email_password_setup', 'success');
  return { ok: true };
}

export async function sendPhoneOtp(rawPhone: string): Promise<AuthActionResult<{ normalizedPhone: string }>> {
  const cleaned = rawPhone.replace(/[\s\-()]/g, '');
  const normalizedPhone = cleaned.startsWith('+') ? cleaned : `+91${cleaned.replace(/^0+/, '')}`;

  if (!/^\+[1-9]\d{8,14}$/.test(normalizedPhone)) {
    return {
      ok: false,
      error: 'Please enter a valid mobile number (10 digits or +country code).',
    };
  }

  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'OTP provider not configured (NEEDS CONFIG: Supabase URL/Key & SMS provider required).',
    };
  }

  const client = requireSupabase();
  const { error } = await client.auth.signInWithOtp({
    phone: normalizedPhone,
  });

  if (error) {
    const msg = error.message.toLowerCase();
    const isProviderMissing =
      msg.includes('provider') ||
      msg.includes('sms') ||
      msg.includes('twilio') ||
      msg.includes('unsupported phone provider');

    await safeLogAuthEvent('phone_otp_requested', 'failure', {
      provider_configured: !isProviderMissing,
    });

    return {
      ok: false,
      error: isProviderMissing
        ? 'OTP provider not configured in Supabase (enable Phone Auth and configure Twilio or MSG91 in Supabase Dashboard > Authentication > Providers > Phone).'
        : error.message,
    };
  }

  await safeLogAuthEvent('phone_otp_requested', 'success');
  return { ok: true, data: { normalizedPhone } };
}

export async function verifyPhoneOtp(
  normalizedPhone: string,
  token: string
): Promise<AuthActionResult> {
  if (!/^\d{6}$/.test(token)) {
    return { ok: false, error: 'Please enter the 6-digit OTP.' };
  }
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'OTP provider not configured.',
    };
  }

  const client = requireSupabase();
  const { data, error } = await client.auth.verifyOtp({
    phone: normalizedPhone,
    token,
    type: 'sms',
  });

  if (error || !data.session) {
    await safeLogAuthEvent('phone_otp_verified', 'failure');
    return { ok: false, error: error?.message ?? 'Invalid or expired OTP.' };
  }

  if (data.user) {
    await syncAuthenticatedUserProfile(data.user);
  }

  await safeLogAuthEvent('phone_otp_verified', 'success');
  return { ok: true };
}

export function normalizePhoneNumber(rawPhone: string): string | null {
  const cleaned = rawPhone.replace(/[\s\-()]/g, '');
  const normalizedPhone = cleaned.startsWith('+')
    ? cleaned
    : `+91${cleaned.replace(/^0+/, '')}`;
  return /^\+[1-9]\d{8,14}$/.test(normalizedPhone) ? normalizedPhone : null;
}

export async function signInWithPasswordCredentials(params: {
  mode: 'email' | 'phone';
  identifier: string;
  password: string;
}): Promise<AuthActionResult<{ roles: AppRole[]; isAdminOrStaff: boolean }>> {
  const { mode, identifier, password } = params;
  if (!identifier.trim() || !password) {
    return {
      ok: false,
      error:
        mode === 'email'
          ? 'Email and password are required.'
          : 'Phone number and password are required.',
    };
  }

  let normalizedPhone: string | null = null;
  if (mode === 'phone') {
    normalizedPhone = normalizePhoneNumber(identifier);
    if (!normalizedPhone) {
      return {
        ok: false,
        error: 'Please enter a valid phone number (10 digits or +country code).',
      };
    }
  }

  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error:
        'NEEDS CONFIG: Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable sign-in.',
    };
  }

  const lockoutSec = getAdminLockoutRemainingSeconds();
  if (lockoutSec > 0) {
    return {
      ok: false,
      error: `Too many failed login attempts. Please wait ${lockoutSec}s before trying again.`,
    };
  }

  const client = requireSupabase();
  const credentials =
    mode === 'email'
      ? { email: identifier.trim(), password }
      : { phone: normalizedPhone!, password };

  const { data, error } = await client.auth.signInWithPassword(credentials);

  if (error || !data.session || !data.user) {
    recordAdminFailure();
    await safeLogAuthEvent('password_login', 'failure', { mode });
    return { ok: false, error: error?.message ?? 'Invalid credentials.' };
  }

  clearAdminThrottle();

  let roles: AppRole[] = ['patient'];
  try {
    const { data: roleRows } = await client
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id);
    if (Array.isArray(roleRows) && roleRows.length > 0) {
      roles = roleRows.map((r: { role: AppRole }) => r.role);
    }
  } catch {
    roles = ['patient'];
  }

  const isAdminOrStaff = roles.includes('admin') || roles.includes('staff');
  if (isAdminOrStaff) {
    try {
      await client.functions.invoke('verify-admin-login', { body: {} });
    } catch {
      // Fallback audit logged below if Edge Function isn't deployed yet
    }
  }

  await safeLogAuthEvent(
    isAdminOrStaff ? 'admin_login_verified' : 'patient_password_login',
    'success',
    { mode }
  );

  return { ok: true, data: { roles, isAdminOrStaff } };
}

export async function signUpPatient(params: {
  fullName: string;
  email: string;
  password: string;
  mobile: string;
  consentGranted: boolean;
  consentText: string;
}): Promise<AuthActionResult<{ emailVerificationRequired: boolean }>> {
  if (!params.fullName.trim()) {
    return { ok: false, error: 'Full name is required.' };
  }
  if (!params.email.trim()) {
    return { ok: false, error: 'Valid email address is required.' };
  }
  if (params.password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters.' };
  }
  if (!params.consentGranted) {
    return {
      ok: false,
      error: 'Explicit consent is required under DPDP Act 2023 principles before creating an account.',
    };
  }
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable registration.',
    };
  }

  const client = requireSupabase();
  const { data, error } = await client.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: {
        full_name: params.fullName.trim(),
        phone: params.mobile.trim(),
      },
    },
  });

  if (error) {
    await safeLogAuthEvent('patient_signup', 'failure', { email: params.email.trim() });
    return { ok: false, error: error.message };
  }

  if (data.user && data.session) {
    await client.from('profiles').upsert({
      id: data.user.id,
      full_name: params.fullName.trim(),
      email: params.email.trim(),
      phone: params.mobile.trim() || null,
    });

    await client.from('consent_records').insert({
      user_id: data.user.id,
      patient_phone: params.mobile.trim() || null,
      purpose: 'account_registration',
      granted: true,
      policy_version: '2025.1',
      consent_text: params.consentText,
    });
  }

  await safeLogAuthEvent('patient_signup', 'success', {
    email_confirmation_pending: !data.session,
  });

  return {
    ok: true,
    data: { emailVerificationRequired: !data.session },
  };
}

export async function requestPasswordReset(email: string): Promise<AuthActionResult> {
  if (!email.trim()) {
    return { ok: false, error: 'Please enter your email address.' };
  }
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Supabase is not configured.',
    };
  }

  const client = requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: getAuthRedirectUrl(),
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function sendForgotPasswordCode(
  rawEmail: string
): Promise<AuthActionResult<{ email: string }>> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid registered email address.' };
  }
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Supabase is not configured.',
    };
  }

  const client = requireSupabase();
  const { error } = await client.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: getAuthRedirectUrl(),
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    const isUnknownUser =
      msg.includes('signups not allowed') ||
      msg.includes('user not found') ||
      msg.includes('not allowed');
    await safeLogAuthEvent('password_reset_code_requested', 'failure', { email });
    return {
      ok: false,
      error: isUnknownUser
        ? 'No account found with this email address. Please sign up first.'
        : error.message,
    };
  }

  await safeLogAuthEvent('password_reset_code_requested', 'success', { email });
  return { ok: true, data: { email } };
}

export async function verifyForgotPasswordCode(
  rawEmail: string,
  token: string
): Promise<AuthActionResult<{ email: string }>> {
  const email = rawEmail.trim().toLowerCase();
  const cleanToken = token.trim();
  if (!/^\d{6,8}$/.test(cleanToken)) {
    return {
      ok: false,
      error: 'Please enter the verification code sent to your email.',
    };
  }
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Supabase is not configured.',
    };
  }

  const client = requireSupabase();
  const { data, error } = await client.auth.verifyOtp({
    email,
    token: cleanToken,
    type: 'email',
  });

  if (error || !data.session || !data.user) {
    await safeLogAuthEvent('password_reset_code_verified', 'failure', { email });
    return {
      ok: false,
      error: error?.message ?? 'Invalid or expired verification code.',
    };
  }

  await safeLogAuthEvent('password_reset_code_verified', 'success', { email });
  return { ok: true, data: { email } };
}

export async function completePasswordResetAndLogin(params: {
  password: string;
  confirmPassword: string;
}): Promise<AuthActionResult<{ roles: AppRole[]; isAdminOrStaff: boolean }>> {
  if (params.password.length < 8) {
    return {
      ok: false,
      error: 'New password must be at least 8 characters.',
    };
  }
  if (params.password !== params.confirmPassword) {
    return {
      ok: false,
      error: 'Passwords do not match. Please re-enter to confirm.',
    };
  }
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Supabase is not configured.',
    };
  }

  const client = requireSupabase();
  const { data, error } = await client.auth.updateUser({
    password: params.password,
  });

  if (error || !data.user) {
    await safeLogAuthEvent('password_reset_completed', 'failure');
    return {
      ok: false,
      error: error?.message ?? 'Could not update your password. Please try again.',
    };
  }

  await syncAuthenticatedUserProfile(data.user);

  let roles: AppRole[] = ['patient'];
  try {
    const { data: roleRows } = await client
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id);
    if (Array.isArray(roleRows) && roleRows.length > 0) {
      roles = roleRows.map((r: { role: AppRole }) => r.role);
    }
  } catch {
    roles = ['patient'];
  }

  const isAdminOrStaff = roles.includes('admin') || roles.includes('staff');
  clearAdminThrottle();
  await safeLogAuthEvent('password_reset_completed', 'success', {
    is_admin: isAdminOrStaff,
  });

  return { ok: true, data: { roles, isAdminOrStaff } };
}

export async function signInAsAdmin(
  email: string,
  password: string
): Promise<AuthActionResult<{ roles: AppRole[] }>> {
  const lockoutSec = getAdminLockoutRemainingSeconds();
  if (lockoutSec > 0) {
    return {
      ok: false,
      error: `Too many failed admin login attempts. Please wait ${lockoutSec}s before trying again.`,
    };
  }

  if (!email.trim() || !password) {
    return { ok: false, error: 'Admin email and password are required.' };
  }

  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsConfig: true,
      error: 'NEEDS CONFIG: Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable Admin sign-in.',
    };
  }

  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.session) {
    const lockedSec = recordAdminFailure();
    await safeLogAuthEvent('admin_login_failed', 'failure', { email: email.trim() });
    return {
      ok: false,
      error: lockedSec
        ? `Too many failed attempts. Locked for ${lockedSec}s.`
        : error?.message ?? 'Invalid admin credentials.',
    };
  }

  // Prefer Edge Function verification when deployed; fall back to direct DB role check via RLS
  let authorized = false;
  let roles: AppRole[] = [];

  try {
    const { data: fnData, error: fnError } = await client.functions.invoke(
      'verify-admin-login',
      { body: {} }
    );
    if (!fnError && fnData && typeof fnData.authorized === 'boolean') {
      authorized = fnData.authorized;
      roles = Array.isArray(fnData.roles) ? (fnData.roles as AppRole[]) : [];
    } else {
      throw new Error('Edge function unavailable');
    }
  } catch {
    const { data: roleRows } = await client
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id);
    roles = (roleRows ?? []).map((r: { role: AppRole }) => r.role);
    authorized = roles.includes('admin') || roles.includes('staff');

    await safeLogAuthEvent(
      authorized ? 'admin_login_verified' : 'admin_login_denied',
      authorized ? 'success' : 'denied',
      { email: email.trim() }
    );
  }

  if (!authorized) {
    await client.auth.signOut();
    const lockedSec = recordAdminFailure();
    return {
      ok: false,
      error: lockedSec
        ? `This account is not authorized for the admin portal. Too many attempts — locked for ${lockedSec}s.`
        : 'This account is not authorized for the admin portal',
    };
  }

  clearAdminThrottle();
  return { ok: true, data: { roles } };
}

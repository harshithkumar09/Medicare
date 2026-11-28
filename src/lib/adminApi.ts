import type { Doctor, MedicalService } from '../types/database';

export type PaymentTransactionStatus = 'attempted' | 'paid' | 'failed' | 'cancelled';

export interface PaymentTransactionRecord {
  id: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  patient_name: string | null;
  patient_email: string | null;
  doctor_id: string | null;
  doctor_name: string;
  service_name: string | null;
  appointment_date: string | null;
  start_time: string | null;
  amount: number;
  currency: string;
  status: PaymentTransactionStatus;
  failure_reason: string | null;
  booking_source: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionSummary {
  totalCount: number;
  paidCount: number;
  attemptedCount: number;
  failedCount: number;
  cancelledCount: number;
  paidRevenueInr: number;
  attemptedVolumeInr: number;
}

export interface AdminStatusResponse {
  envConfigured: boolean;
  hasClaimedPassword: boolean;
  needsSetup: boolean;
  allowedAdminEmails: string[];
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function fetchAdminStatus(): Promise<AdminStatusResponse | null> {
  try {
    const res = await fetch('/api/admin/status');
    if (!res.ok) return null;
    return await parseJsonSafe<AdminStatusResponse>(res);
  } catch {
    return null;
  }
}

export async function loginAdminWithPassword(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  isAdminEmail?: boolean;
  needsSetup?: boolean;
  email?: string;
  token?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await parseJsonSafe<{
      ok?: boolean;
      isAdminEmail?: boolean;
      needsSetup?: boolean;
      email?: string;
      token?: string;
      error?: string;
    }>(res);
    if (!data) {
      return { ok: false, error: 'Unable to reach admin authentication service.' };
    }
    if (!res.ok || !data.ok || !data.token) {
      return {
        ok: false,
        isAdminEmail: data.isAdminEmail,
        needsSetup: data.needsSetup,
        email: data.email,
        error: data.error ?? 'Admin sign in failed.',
      };
    }
    return {
      ok: true,
      isAdminEmail: true,
      email: data.email,
      token: data.token,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Admin login request failed.',
    };
  }
}

export async function bootstrapAdminPassword(
  email: string,
  password: string
): Promise<{ ok: boolean; email?: string; token?: string; error?: string }> {
  try {
    const res = await fetch('/api/admin/bootstrap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await parseJsonSafe<{
      ok?: boolean;
      email?: string;
      token?: string;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok || !data.token) {
      return { ok: false, error: data?.error ?? 'Could not complete admin setup.' };
    }
    return { ok: true, email: data.email, token: data.token };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Admin setup request failed.',
    };
  }
}

function authHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchAdminDoctors(
  token: string
): Promise<{ ok: boolean; doctors: Doctor[]; error?: string }> {
  const res = await fetch('/api/admin/doctors', { headers: authHeaders(token) });
  const data = await parseJsonSafe<{ doctors?: Doctor[]; error?: string }>(res);
  if (!res.ok || !data?.doctors) {
    return { ok: false, doctors: [], error: data?.error ?? 'Failed to load doctors.' };
  }
  return { ok: true, doctors: data.doctors };
}

export async function createAdminDoctor(
  token: string,
  payload: {
    full_name: string;
    speciality: string;
    qualification?: string | null;
    experience_years: number;
    bio?: string | null;
    consultation_fee: number;
    slot_duration_mins: number;
    languages: string[];
    photo_url?: string | null;
    rating?: number | null;
    available_today?: boolean;
    is_active?: boolean;
  }
): Promise<{ ok: boolean; doctor?: Doctor; error?: string }> {
  const res = await fetch('/api/admin/doctors', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ doctor?: Doctor; error?: string }>(res);
  if (!res.ok || !data?.doctor) {
    return { ok: false, error: data?.error ?? 'Failed to add doctor.' };
  }
  return { ok: true, doctor: data.doctor };
}

export async function updateAdminDoctor(
  token: string,
  id: string,
  payload: Partial<Doctor>
): Promise<{ ok: boolean; doctor?: Doctor; error?: string }> {
  const res = await fetch(`/api/admin/doctors/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ doctor?: Doctor; error?: string }>(res);
  if (!res.ok || !data?.doctor) {
    return { ok: false, error: data?.error ?? 'Failed to update doctor.' };
  }
  return { ok: true, doctor: data.doctor };
}

export async function deleteAdminDoctor(
  token: string,
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`/api/admin/doctors/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error ?? 'Failed to delete doctor.' };
  }
  return { ok: true };
}

export async function fetchAdminServices(
  token: string
): Promise<{ ok: boolean; services: MedicalService[]; error?: string }> {
  const res = await fetch('/api/admin/services', { headers: authHeaders(token) });
  const data = await parseJsonSafe<{ services?: MedicalService[]; error?: string }>(res);
  if (!res.ok || !data?.services) {
    return { ok: false, services: [], error: data?.error ?? 'Failed to load services.' };
  }
  return { ok: true, services: data.services };
}

export async function createAdminService(
  token: string,
  payload: {
    name: string;
    description?: string | null;
    icon_name?: string;
    duration_mins: number;
    fee: number;
    speciality?: string | null;
    is_active?: boolean;
  }
): Promise<{ ok: boolean; service?: MedicalService; error?: string }> {
  const res = await fetch('/api/admin/services', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ service?: MedicalService; error?: string }>(res);
  if (!res.ok || !data?.service) {
    return { ok: false, error: data?.error ?? 'Failed to add service.' };
  }
  return { ok: true, service: data.service };
}

export async function updateAdminService(
  token: string,
  id: string,
  payload: Partial<MedicalService>
): Promise<{ ok: boolean; service?: MedicalService; error?: string }> {
  const res = await fetch(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<{ service?: MedicalService; error?: string }>(res);
  if (!res.ok || !data?.service) {
    return { ok: false, error: data?.error ?? 'Failed to update service.' };
  }
  return { ok: true, service: data.service };
}

export async function deleteAdminService(
  token: string,
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error ?? 'Failed to delete service.' };
  }
  return { ok: true };
}

export async function fetchAdminTransactions(
  token: string,
  statusFilter?: string
): Promise<{
  ok: boolean;
  transactions: PaymentTransactionRecord[];
  summary: TransactionSummary;
  error?: string;
}> {
  const qs = statusFilter && statusFilter !== 'all' ? `?status=${encodeURIComponent(statusFilter)}` : '';
  const res = await fetch(`/api/admin/transactions${qs}`, {
    headers: authHeaders(token),
  });
  const data = await parseJsonSafe<{
    transactions?: PaymentTransactionRecord[];
    summary?: TransactionSummary;
    error?: string;
  }>(res);
  if (!res.ok || !data?.transactions || !data?.summary) {
    return {
      ok: false,
      transactions: [],
      summary: {
        totalCount: 0,
        paidCount: 0,
        attemptedCount: 0,
        failedCount: 0,
        cancelledCount: 0,
        paidRevenueInr: 0,
        attemptedVolumeInr: 0,
      },
      error: data?.error ?? 'Failed to load payment transaction history.',
    };
  }
  return {
    ok: true,
    transactions: data.transactions,
    summary: data.summary,
  };
}

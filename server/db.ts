import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface DbDoctor {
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
  available_today: boolean;
  is_active: boolean;
}

export interface DbService {
  id: string;
  name: string;
  description: string | null;
  icon_name: string;
  duration_mins: number;
  fee: number;
  speciality: string | null;
  is_active: boolean;
}

export type TransactionStatus = 'attempted' | 'paid' | 'failed' | 'cancelled';

export interface DbPaymentTransaction {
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
  status: TransactionStatus;
  failure_reason: string | null;
  booking_source: string | null;
  created_at: string;
  updated_at: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'medicare.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS admin_credentials (
    email TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    speciality TEXT NOT NULL,
    qualification TEXT,
    experience_years INTEGER NOT NULL DEFAULT 5,
    bio TEXT,
    consultation_fee INTEGER NOT NULL DEFAULT 500,
    slot_duration_mins INTEGER NOT NULL DEFAULT 30,
    languages_json TEXT NOT NULL DEFAULT '["English"]',
    photo_url TEXT,
    rating REAL DEFAULT 4.8,
    review_count INTEGER NOT NULL DEFAULT 0,
    available_today INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    icon_name TEXT NOT NULL DEFAULT 'stethoscope',
    duration_mins INTEGER NOT NULL DEFAULT 30,
    fee INTEGER NOT NULL DEFAULT 500,
    speciality TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payment_transactions (
    id TEXT PRIMARY KEY,
    razorpay_order_id TEXT NOT NULL UNIQUE,
    razorpay_payment_id TEXT,
    patient_name TEXT,
    patient_email TEXT,
    doctor_id TEXT,
    doctor_name TEXT NOT NULL,
    service_name TEXT,
    appointment_date TEXT,
    start_time TEXT,
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL DEFAULT 'attempted',
    failure_reason TEXT,
    booking_source TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const SEED_DOCTORS: DbDoctor[] = [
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

const SEED_SERVICES: DbService[] = [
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

function seedInitialCatalogIfEmpty() {
  const docCountRow = db
    .prepare('SELECT COUNT(*) as cnt FROM doctors')
    .get() as { cnt: number };
  const now = new Date().toISOString();

  if (docCountRow.cnt === 0) {
    const insertDoc = db.prepare(`
      INSERT INTO doctors (
        id, full_name, speciality, qualification, experience_years, bio,
        consultation_fee, slot_duration_mins, languages_json, photo_url,
        rating, review_count, available_today, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of SEED_DOCTORS) {
      insertDoc.run(
        d.id,
        d.full_name,
        d.speciality,
        d.qualification,
        d.experience_years,
        d.bio,
        d.consultation_fee,
        d.slot_duration_mins,
        JSON.stringify(d.languages),
        d.photo_url,
        d.rating,
        d.review_count,
        d.available_today ? 1 : 0,
        d.is_active ? 1 : 0,
        now,
        now
      );
    }
  }

  const srvCountRow = db
    .prepare('SELECT COUNT(*) as cnt FROM services')
    .get() as { cnt: number };
  if (srvCountRow.cnt === 0) {
    const insertSrv = db.prepare(`
      INSERT INTO services (
        id, name, description, icon_name, duration_mins, fee,
        speciality, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of SEED_SERVICES) {
      insertSrv.run(
        s.id,
        s.name,
        s.description,
        s.icon_name,
        s.duration_mins,
        s.fee,
        s.speciality,
        s.is_active ? 1 : 0,
        now,
        now
      );
    }
  }
}

seedInitialCatalogIfEmpty();

function mapDoctorRow(row: Record<string, unknown>): DbDoctor {
  let languages: string[] = ['English'];
  try {
    const parsed = JSON.parse(String(row.languages_json ?? '["English"]'));
    if (Array.isArray(parsed)) languages = parsed.map(String);
  } catch {
    languages = ['English'];
  }
  return {
    id: String(row.id),
    full_name: String(row.full_name),
    speciality: String(row.speciality),
    qualification: row.qualification ? String(row.qualification) : null,
    experience_years: Number(row.experience_years ?? 5),
    bio: row.bio ? String(row.bio) : null,
    consultation_fee: Number(row.consultation_fee ?? 500),
    slot_duration_mins: Number(row.slot_duration_mins ?? 30),
    languages,
    photo_url: row.photo_url ? String(row.photo_url) : null,
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : 4.8,
    review_count: Number(row.review_count ?? 0),
    available_today: Boolean(row.available_today),
    is_active: Boolean(row.is_active),
  };
}

function mapServiceRow(row: Record<string, unknown>): DbService {
  return {
    id: String(row.id),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    icon_name: String(row.icon_name ?? 'stethoscope'),
    duration_mins: Number(row.duration_mins ?? 30),
    fee: Number(row.fee ?? 500),
    speciality: row.speciality ? String(row.speciality) : null,
    is_active: Boolean(row.is_active),
  };
}

function mapTransactionRow(row: Record<string, unknown>): DbPaymentTransaction {
  return {
    id: String(row.id),
    razorpay_order_id: String(row.razorpay_order_id),
    razorpay_payment_id: row.razorpay_payment_id ? String(row.razorpay_payment_id) : null,
    patient_name: row.patient_name ? String(row.patient_name) : null,
    patient_email: row.patient_email ? String(row.patient_email) : null,
    doctor_id: row.doctor_id ? String(row.doctor_id) : null,
    doctor_name: String(row.doctor_name),
    service_name: row.service_name ? String(row.service_name) : null,
    appointment_date: row.appointment_date ? String(row.appointment_date) : null,
    start_time: row.start_time ? String(row.start_time) : null,
    amount: Number(row.amount ?? 0),
    currency: String(row.currency ?? 'INR'),
    status: (String(row.status) as TransactionStatus) || 'attempted',
    failure_reason: row.failure_reason ? String(row.failure_reason) : null,
    booking_source: row.booking_source ? String(row.booking_source) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

// ---------- Admin Credentials Helpers ----------
export function hasClaimedAdminCredential(): boolean {
  const row = db
    .prepare('SELECT COUNT(*) as cnt FROM admin_credentials')
    .get() as { cnt: number };
  return row.cnt > 0;
}

export function getAdminCredentialByEmail(
  email: string
): { email: string; password_hash: string } | null {
  const row = db
    .prepare('SELECT email, password_hash FROM admin_credentials WHERE LOWER(email) = LOWER(?)')
    .get(email.trim()) as { email: string; password_hash: string } | undefined;
  return row ?? null;
}

export function saveAdminCredential(email: string, passwordHash: string): void {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO admin_credentials (email, password_hash, created_at, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      password_hash = excluded.password_hash,
      updated_at = excluded.updated_at
  `).run(email.trim().toLowerCase(), passwordHash, now, now);
}

// ---------- Doctors CRUD ----------
export function listDoctors(includeInactive = false): DbDoctor[] {
  const rows = includeInactive
    ? (db.prepare('SELECT * FROM doctors ORDER BY full_name ASC').all() as Array<Record<string, unknown>>)
    : (db
        .prepare('SELECT * FROM doctors WHERE is_active = 1 ORDER BY full_name ASC')
        .all() as Array<Record<string, unknown>>);
  return rows.map(mapDoctorRow);
}

export function createDoctor(input: {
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
}): DbDoctor {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO doctors (
      id, full_name, speciality, qualification, experience_years, bio,
      consultation_fee, slot_duration_mins, languages_json, photo_url,
      rating, review_count, available_today, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.full_name.trim(),
    input.speciality.trim(),
    input.qualification?.trim() || null,
    Math.max(0, Math.round(input.experience_years)),
    input.bio?.trim() || null,
    Math.max(0, Math.round(input.consultation_fee)),
    Math.max(10, Math.round(input.slot_duration_mins || 30)),
    JSON.stringify(input.languages.length > 0 ? input.languages : ['English']),
    input.photo_url?.trim() || null,
    input.rating ?? 4.8,
    0,
    input.available_today !== false ? 1 : 0,
    input.is_active !== false ? 1 : 0,
    now,
    now
  );
  const row = db
    .prepare('SELECT * FROM doctors WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return mapDoctorRow(row);
}

export function updateDoctor(
  id: string,
  input: Partial<{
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
    available_today: boolean;
    is_active: boolean;
  }>
): DbDoctor | null {
  const existing = db
    .prepare('SELECT * FROM doctors WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const cur = mapDoctorRow(existing);
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE doctors SET
      full_name = ?,
      speciality = ?,
      qualification = ?,
      experience_years = ?,
      bio = ?,
      consultation_fee = ?,
      slot_duration_mins = ?,
      languages_json = ?,
      photo_url = ?,
      rating = ?,
      available_today = ?,
      is_active = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    input.full_name !== undefined ? input.full_name.trim() : cur.full_name,
    input.speciality !== undefined ? input.speciality.trim() : cur.speciality,
    input.qualification !== undefined ? input.qualification?.trim() || null : cur.qualification,
    input.experience_years !== undefined
      ? Math.max(0, Math.round(input.experience_years))
      : cur.experience_years,
    input.bio !== undefined ? input.bio?.trim() || null : cur.bio,
    input.consultation_fee !== undefined
      ? Math.max(0, Math.round(input.consultation_fee))
      : cur.consultation_fee,
    input.slot_duration_mins !== undefined
      ? Math.max(10, Math.round(input.slot_duration_mins))
      : cur.slot_duration_mins,
    JSON.stringify(
      input.languages !== undefined
        ? input.languages.length > 0
          ? input.languages
          : ['English']
        : cur.languages
    ),
    input.photo_url !== undefined ? input.photo_url?.trim() || null : cur.photo_url,
    input.rating !== undefined ? input.rating : cur.rating,
    (input.available_today !== undefined ? input.available_today : cur.available_today) ? 1 : 0,
    (input.is_active !== undefined ? input.is_active : cur.is_active) ? 1 : 0,
    now,
    id
  );
  const updated = db
    .prepare('SELECT * FROM doctors WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return mapDoctorRow(updated);
}

export function deleteDoctor(id: string): boolean {
  const res = db.prepare('DELETE FROM doctors WHERE id = ?').run(id);
  return Number(res.changes ?? 0) > 0;
}

// ---------- Services CRUD ----------
export function listServices(includeInactive = false): DbService[] {
  const rows = includeInactive
    ? (db.prepare('SELECT * FROM services ORDER BY name ASC').all() as Array<Record<string, unknown>>)
    : (db
        .prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY name ASC')
        .all() as Array<Record<string, unknown>>);
  return rows.map(mapServiceRow);
}

export function createService(input: {
  name: string;
  description?: string | null;
  icon_name?: string;
  duration_mins: number;
  fee: number;
  speciality?: string | null;
  is_active?: boolean;
}): DbService {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO services (
      id, name, description, icon_name, duration_mins, fee,
      speciality, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.name.trim(),
    input.description?.trim() || null,
    input.icon_name?.trim() || 'stethoscope',
    Math.max(10, Math.round(input.duration_mins || 30)),
    Math.max(0, Math.round(input.fee)),
    input.speciality?.trim() || input.name.trim(),
    input.is_active !== false ? 1 : 0,
    now,
    now
  );
  const row = db
    .prepare('SELECT * FROM services WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return mapServiceRow(row);
}

export function updateService(
  id: string,
  input: Partial<{
    name: string;
    description: string | null;
    icon_name: string;
    duration_mins: number;
    fee: number;
    speciality: string | null;
    is_active: boolean;
  }>
): DbService | null {
  const existing = db
    .prepare('SELECT * FROM services WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const cur = mapServiceRow(existing);
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE services SET
      name = ?,
      description = ?,
      icon_name = ?,
      duration_mins = ?,
      fee = ?,
      speciality = ?,
      is_active = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    input.name !== undefined ? input.name.trim() : cur.name,
    input.description !== undefined ? input.description?.trim() || null : cur.description,
    input.icon_name !== undefined ? input.icon_name.trim() || 'stethoscope' : cur.icon_name,
    input.duration_mins !== undefined
      ? Math.max(10, Math.round(input.duration_mins))
      : cur.duration_mins,
    input.fee !== undefined ? Math.max(0, Math.round(input.fee)) : cur.fee,
    input.speciality !== undefined ? input.speciality?.trim() || null : cur.speciality,
    (input.is_active !== undefined ? input.is_active : cur.is_active) ? 1 : 0,
    now,
    id
  );
  const updated = db
    .prepare('SELECT * FROM services WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return mapServiceRow(updated);
}

export function deleteService(id: string): boolean {
  const res = db.prepare('DELETE FROM services WHERE id = ?').run(id);
  return Number(res.changes ?? 0) > 0;
}

// ---------- Razorpay Payment Transaction Logs ----------
export function recordAttemptedTransaction(input: {
  razorpay_order_id: string;
  patient_name?: string | null;
  patient_email?: string | null;
  doctor_id?: string | null;
  doctor_name: string;
  service_name?: string | null;
  appointment_date?: string | null;
  start_time?: string | null;
  amount: number;
  currency?: string;
  booking_source?: string | null;
}): DbPaymentTransaction {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO payment_transactions (
      id, razorpay_order_id, razorpay_payment_id, patient_name, patient_email,
      doctor_id, doctor_name, service_name, appointment_date, start_time,
      amount, currency, status, failure_reason, booking_source, created_at, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'attempted', NULL, ?, ?, ?)
    ON CONFLICT(razorpay_order_id) DO UPDATE SET
      updated_at = excluded.updated_at
  `).run(
    id,
    input.razorpay_order_id,
    input.patient_name?.trim() || null,
    input.patient_email?.trim() || null,
    input.doctor_id || null,
    input.doctor_name.trim() || 'Clinic Doctor',
    input.service_name?.trim() || null,
    input.appointment_date || null,
    input.start_time || null,
    Math.round(input.amount),
    input.currency || 'INR',
    input.booking_source || null,
    now,
    now
  );
  const row = db
    .prepare('SELECT * FROM payment_transactions WHERE razorpay_order_id = ?')
    .get(input.razorpay_order_id) as Record<string, unknown>;
  return mapTransactionRow(row);
}

export function updateTransactionOutcome(input: {
  razorpay_order_id: string;
  razorpay_payment_id?: string | null;
  status: TransactionStatus;
  failure_reason?: string | null;
}): DbPaymentTransaction | null {
  const existing = db
    .prepare('SELECT * FROM payment_transactions WHERE razorpay_order_id = ?')
    .get(input.razorpay_order_id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  // Never downgrade an already verified 'paid' transaction
  if (String(existing.status) === 'paid' && input.status !== 'paid') {
    return mapTransactionRow(existing);
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE payment_transactions SET
      razorpay_payment_id = COALESCE(?, razorpay_payment_id),
      status = ?,
      failure_reason = ?,
      updated_at = ?
    WHERE razorpay_order_id = ?
  `).run(
    input.razorpay_payment_id || null,
    input.status,
    input.failure_reason?.trim() || null,
    now,
    input.razorpay_order_id
  );

  const row = db
    .prepare('SELECT * FROM payment_transactions WHERE razorpay_order_id = ?')
    .get(input.razorpay_order_id) as Record<string, unknown>;
  return mapTransactionRow(row);
}

export function listPaymentTransactions(
  statusFilter?: string
): DbPaymentTransaction[] {
  const validStatuses = new Set(['attempted', 'paid', 'failed', 'cancelled']);
  const rows =
    statusFilter && validStatuses.has(statusFilter)
      ? (db
          .prepare(
            'SELECT * FROM payment_transactions WHERE status = ? ORDER BY created_at DESC LIMIT 250'
          )
          .all(statusFilter) as Array<Record<string, unknown>>)
      : (db
          .prepare(
            'SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT 250'
          )
          .all() as Array<Record<string, unknown>>);
  return rows.map(mapTransactionRow);
}

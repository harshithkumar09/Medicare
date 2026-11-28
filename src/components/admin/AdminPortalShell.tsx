import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  HeartHandshake,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserRound,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createAdminDoctor,
  createAdminService,
  deleteAdminDoctor,
  deleteAdminService,
  fetchAdminDoctors,
  fetchAdminServices,
  fetchAdminTransactions,
  updateAdminDoctor,
  updateAdminService,
  type PaymentTransactionRecord,
  type PaymentTransactionStatus,
  type TransactionSummary,
} from '../../lib/adminApi';
import type { Doctor, MedicalService } from '../../types/database';
import { MedicareLogo } from '../brand/MedicareLogo';
import { DoctorAvatar } from '../doctors/DoctorAvatar';
import { HeroBanner } from '../layout/HeroBanner';

type AdminTab = 'overview' | 'doctors' | 'services' | 'transactions';
type TxFilter = 'all' | PaymentTransactionStatus;

interface AdminPortalShellProps {
  onBackToPatientSite?: () => void;
  onLogout: () => void;
}

interface DoctorFormState {
  full_name: string;
  speciality: string;
  qualification: string;
  experience_years: string;
  consultation_fee: string;
  slot_duration_mins: string;
  languages: string;
  bio: string;
  rating: string;
  available_today: boolean;
  is_active: boolean;
}

interface ServiceFormState {
  name: string;
  speciality: string;
  fee: string;
  duration_mins: string;
  icon_name: string;
  description: string;
  is_active: boolean;
}

const EMPTY_DOCTOR_FORM: DoctorFormState = {
  full_name: '',
  speciality: '',
  qualification: '',
  experience_years: '5',
  consultation_fee: '700',
  slot_duration_mins: '30',
  languages: 'English, Kannada',
  bio: '',
  rating: '4.8',
  available_today: true,
  is_active: true,
};

const EMPTY_SERVICE_FORM: ServiceFormState = {
  name: '',
  speciality: '',
  fee: '600',
  duration_mins: '30',
  icon_name: 'stethoscope',
  description: '',
  is_active: true,
};

const EMPTY_SUMMARY: TransactionSummary = {
  totalCount: 0,
  paidCount: 0,
  attemptedCount: 0,
  failedCount: 0,
  cancelledCount: 0,
  paidRevenueInr: 0,
  attemptedVolumeInr: 0,
};

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function TransactionStatusBadge({ status }: { status: PaymentTransactionStatus }) {
  switch (status) {
    case 'paid':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Successful</span>
        </span>
      );
    case 'attempted':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
          <Clock className="w-3.5 h-3.5" />
          <span>Attempted</span>
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Failed</span>
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
          <XCircle className="w-3.5 h-3.5" />
          <span>Cancelled</span>
        </span>
      );
    default:
      return null;
  }
}

export function AdminPortalShell({
  onBackToPatientSite,
  onLogout,
}: AdminPortalShellProps) {
  const { user, adminSession, theme } = useAuth();
  const bearerToken = adminSession?.token ?? '';
  const activeEmail = adminSession?.email ?? user?.email ?? 'Admin';

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<MedicalService[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [txSummary, setTxSummary] = useState<TransactionSummary>(EMPTY_SUMMARY);

  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Filters & Search
  const [doctorSearch, setDoctorSearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [txSearch, setTxSearch] = useState('');

  // Doctor Modal Form
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [editingDoctorId, setEditingDoctorId] = useState<string | null>(null);
  const [doctorForm, setDoctorForm] = useState<DoctorFormState>(EMPTY_DOCTOR_FORM);
  const [savingDoctor, setSavingDoctor] = useState(false);
  const [confirmDeleteDoctorId, setConfirmDeleteDoctorId] = useState<string | null>(null);

  // Service Modal Form
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceForm, setServiceForm] = useState<ServiceFormState>(EMPTY_SERVICE_FORM);
  const [savingService, setSavingService] = useState(false);
  const [confirmDeleteServiceId, setConfirmDeleteServiceId] = useState<string | null>(null);

  const loadAllAdminData = useCallback(async () => {
    if (!bearerToken) {
      setBannerError(
        'Admin API session token is missing. Please sign out and log in with your clinic admin email & password.'
      );
      return;
    }

    setLoading(true);
    setBannerError(null);

    const [docRes, srvRes, txRes] = await Promise.all([
      fetchAdminDoctors(bearerToken),
      fetchAdminServices(bearerToken),
      fetchAdminTransactions(bearerToken),
    ]);

    setLoading(false);

    if (!docRes.ok) setBannerError(docRes.error ?? 'Failed to load doctors.');
    else setDoctors(docRes.doctors);

    if (!srvRes.ok) setBannerError((prev) => prev ?? srvRes.error ?? 'Failed to load services.');
    else setServices(srvRes.services);

    if (!txRes.ok) setBannerError((prev) => prev ?? txRes.error ?? 'Failed to load transactions.');
    else {
      setTransactions(txRes.transactions);
      setTxSummary(txRes.summary);
    }
  }, [bearerToken]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  const showToast = (msg: string) => {
    setBannerSuccess(msg);
    window.setTimeout(() => {
      setBannerSuccess((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  // ---------- Doctors CRUD Handlers ----------
  const openAddDoctorModal = () => {
    setEditingDoctorId(null);
    setDoctorForm(EMPTY_DOCTOR_FORM);
    setDoctorModalOpen(true);
  };

  const openEditDoctorModal = (doc: Doctor) => {
    setEditingDoctorId(doc.id);
    setDoctorForm({
      full_name: doc.full_name,
      speciality: doc.speciality,
      qualification: doc.qualification ?? '',
      experience_years: String(doc.experience_years ?? 5),
      consultation_fee: String(doc.consultation_fee ?? 500),
      slot_duration_mins: String(doc.slot_duration_mins ?? 30),
      languages: (doc.languages ?? ['English']).join(', '),
      bio: doc.bio ?? '',
      rating: String(doc.rating ?? 4.8),
      available_today: doc.available_today !== false,
      is_active: doc.is_active !== false,
    });
    setDoctorModalOpen(true);
  };

  const handleSaveDoctor = async (e: FormEvent) => {
    e.preventDefault();
    if (!bearerToken) return;
    setBannerError(null);
    setSavingDoctor(true);

    const payload = {
      full_name: doctorForm.full_name.trim(),
      speciality: doctorForm.speciality.trim(),
      qualification: doctorForm.qualification.trim() || null,
      experience_years: Number.parseInt(doctorForm.experience_years, 10) || 5,
      consultation_fee: Number.parseInt(doctorForm.consultation_fee, 10) || 0,
      slot_duration_mins: Number.parseInt(doctorForm.slot_duration_mins, 10) || 30,
      languages: doctorForm.languages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      bio: doctorForm.bio.trim() || null,
      rating: Number.parseFloat(doctorForm.rating) || 4.8,
      available_today: doctorForm.available_today,
      is_active: doctorForm.is_active,
    };

    const res = editingDoctorId
      ? await updateAdminDoctor(bearerToken, editingDoctorId, payload)
      : await createAdminDoctor(bearerToken, payload);

    setSavingDoctor(false);

    if (!res.ok) {
      setBannerError(res.error ?? 'Could not save doctor.');
      return;
    }

    setDoctorModalOpen(false);
    await loadAllAdminData();
    showToast(
      editingDoctorId
        ? `${payload.full_name} updated successfully.`
        : `${payload.full_name} added to clinic directory.`
    );
  };

  const handleDeleteDoctor = async (id: string) => {
    if (!bearerToken) return;
    setBannerError(null);
    const res = await deleteAdminDoctor(bearerToken, id);
    setConfirmDeleteDoctorId(null);
    if (!res.ok) {
      setBannerError(res.error ?? 'Failed to delete doctor.');
      return;
    }
    await loadAllAdminData();
    showToast('Doctor profile deleted.');
  };

  // ---------- Services CRUD Handlers ----------
  const openAddServiceModal = () => {
    setEditingServiceId(null);
    setServiceForm(EMPTY_SERVICE_FORM);
    setServiceModalOpen(true);
  };

  const openEditServiceModal = (srv: MedicalService) => {
    setEditingServiceId(srv.id);
    setServiceForm({
      name: srv.name,
      speciality: srv.speciality ?? srv.name,
      fee: String(srv.fee ?? 500),
      duration_mins: String(srv.duration_mins ?? 30),
      icon_name: srv.icon_name || 'stethoscope',
      description: srv.description ?? '',
      is_active: srv.is_active !== false,
    });
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!bearerToken) return;
    setBannerError(null);
    setSavingService(true);

    const payload = {
      name: serviceForm.name.trim(),
      speciality: serviceForm.speciality.trim() || serviceForm.name.trim(),
      fee: Number.parseInt(serviceForm.fee, 10) || 0,
      duration_mins: Number.parseInt(serviceForm.duration_mins, 10) || 30,
      icon_name: serviceForm.icon_name || 'stethoscope',
      description: serviceForm.description.trim() || null,
      is_active: serviceForm.is_active,
    };

    const res = editingServiceId
      ? await updateAdminService(bearerToken, editingServiceId, payload)
      : await createAdminService(bearerToken, payload);

    setSavingService(false);

    if (!res.ok) {
      setBannerError(res.error ?? 'Could not save medical service.');
      return;
    }

    setServiceModalOpen(false);
    await loadAllAdminData();
    showToast(
      editingServiceId
        ? `${payload.name} pricing & details updated.`
        : `${payload.name} service added.`
    );
  };

  const handleDeleteService = async (id: string) => {
    if (!bearerToken) return;
    setBannerError(null);
    const res = await deleteAdminService(bearerToken, id);
    setConfirmDeleteServiceId(null);
    if (!res.ok) {
      setBannerError(res.error ?? 'Failed to delete service.');
      return;
    }
    await loadAllAdminData();
    showToast('Medical service removed.');
  };

  // ---------- Filtered Datasets ----------
  const filteredDoctors = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        d.full_name.toLowerCase().includes(q) ||
        d.speciality.toLowerCase().includes(q) ||
        (d.qualification ?? '').toLowerCase().includes(q)
    );
  }, [doctors, doctorSearch]);

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.speciality ?? '').toLowerCase().includes(q) ||
        (s.description ?? '').toLowerCase().includes(q)
    );
  }, [services, serviceSearch]);

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (txFilter !== 'all' && t.status !== txFilter) return false;
      if (!q) return true;
      return (
        t.razorpay_order_id.toLowerCase().includes(q) ||
        (t.razorpay_payment_id ?? '').toLowerCase().includes(q) ||
        t.doctor_name.toLowerCase().includes(q) ||
        (t.patient_name ?? '').toLowerCase().includes(q) ||
        (t.patient_email ?? '').toLowerCase().includes(q)
      );
    });
  }, [transactions, txFilter, txSearch]);

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Admin Overview', icon: LayoutDashboard },
    { id: 'doctors', label: 'Manage Doctors', icon: UserRound },
    { id: 'services', label: 'Services & Pricing', icon: HeartHandshake },
    { id: 'transactions', label: 'Payment History', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen bg-[#F8FBF9] text-[#0F1B3D] flex">
      {/* Persistent Desktop Left Sidebar */}
      <aside
        className="hidden lg:flex flex-col w-[248px] fixed inset-y-0 left-0 text-white px-4 py-5 justify-between"
        style={{
          background:
            'linear-gradient(180deg, var(--color-sidebar-bg) 0%, #054B29 100%)',
        }}
      >
        <div className="space-y-6">
          <MedicareLogo
            variant="dark-bg"
            clinicName={theme.clinicName}
            tagline={theme.tagline}
            logoUrl={theme.logoUrl}
            badge="ADMIN"
          />

          <nav className="space-y-1.5" aria-label="Admin navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[42px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#16964B] text-white font-semibold shadow-xs'
                      : 'text-emerald-50/90 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="rounded-xl bg-white/10 border border-white/15 p-3.5 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-100">
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Session Active</span>
            </div>
            <p className="text-emerald-100/80 truncate">{activeEmail}</p>
          </div>
        </div>

        <div className="space-y-2">
          {onBackToPatientSite && (
            <button
              type="button"
              onClick={onBackToPatientSite}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-2.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Patient Portal Preview</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-red-500/30 text-sm font-medium flex items-center gap-2.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <main className="flex-1 lg:pl-[248px] p-4 sm:p-6 lg:p-8 max-w-[1320px] mx-auto w-full space-y-6">
        {/* Mobile Top Bar & Tabs */}
        <div className="lg:hidden space-y-3">
          <div className="flex items-center justify-between gap-3 bg-[#064E2C] text-white rounded-2xl px-4 py-3">
            <MedicareLogo
              variant="dark-bg"
              size="sm"
              clinicName={theme.clinicName}
              tagline={theme.tagline}
              badge="ADMIN"
            />
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-full bg-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-[#0B6B3A] text-white'
                    : 'bg-white border border-[#DCE8E1] text-[#0F1B3D]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <HeroBanner
          title={
            activeTab === 'overview'
              ? 'Clinic Admin Dashboard'
              : activeTab === 'doctors'
                ? 'Manage Doctors'
                : activeTab === 'services'
                  ? 'Medical Services & Pricing'
                  : 'Razorpay Payment Transactions'
          }
          subtitle={`Signed in as ${activeEmail} · Live SQLite clinic database`}
          illustration="settings"
        />

        {bannerError && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700 flex items-center justify-between gap-3"
          >
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="text-red-700 hover:text-red-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {bannerSuccess && (
          <div
            role="status"
            className="rounded-2xl bg-[#ECF8F1] border border-[#BDE5CE] px-4 py-3 text-xs sm:text-sm text-[#085C33] font-medium flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{bannerSuccess}</span>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div
                className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 space-y-2"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
                  <span>Active Doctors</span>
                  <Stethoscope className="w-4 h-4 text-[#0B6B3A]" />
                </div>
                <p className="text-3xl font-bold text-[#0F1B3D] tabular-nums">
                  {doctors.filter((d) => d.is_active).length}
                </p>
                <p className="text-xs text-slate-500">
                  {doctors.length} total profiles in database
                </p>
              </div>

              <div
                className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 space-y-2"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
                  <span>Medical Services</span>
                  <Activity className="w-4 h-4 text-[#0B6B3A]" />
                </div>
                <p className="text-3xl font-bold text-[#0F1B3D] tabular-nums">
                  {services.filter((s) => s.is_active).length}
                </p>
                <p className="text-xs text-slate-500">
                  Synced to booking &amp; AI Assistant
                </p>
              </div>

              <div
                className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 space-y-2"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
                  <span>Paid Revenue (Verified)</span>
                  <IndianRupee className="w-4 h-4 text-emerald-700" />
                </div>
                <p className="text-3xl font-bold text-[#0B6B3A] tabular-nums">
                  ₹{txSummary.paidRevenueInr.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-emerald-700 font-medium tabular-nums">
                  {txSummary.paidCount} successful payment
                  {txSummary.paidCount === 1 ? '' : 's'}
                </p>
              </div>

              <div
                className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 space-y-2"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
                  <span>Attempted / Unfinished</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-3xl font-bold text-[#0F1B3D] tabular-nums">
                  {txSummary.attemptedCount +
                    txSummary.failedCount +
                    txSummary.cancelledCount}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {txSummary.attemptedCount} open · {txSummary.cancelledCount} cancelled ·{' '}
                  {txSummary.failedCount} failed
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('doctors');
                  openAddDoctorModal();
                }}
                className="rounded-2xl bg-white border border-[#DCEEE3] hover:border-[#0B6B3A] p-5 text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F1B3D]">Add New Doctor</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Create doctor profile, fee &amp; slot duration
                  </p>
                </div>
                <span className="w-10 h-10 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('services');
                  openAddServiceModal();
                }}
                className="rounded-2xl bg-white border border-[#DCEEE3] hover:border-[#0B6B3A] p-5 text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F1B3D]">
                    Add Service &amp; Pricing
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Add medical treatments &amp; update INR pricing
                  </p>
                </div>
                <span className="w-10 h-10 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('transactions')}
                className="rounded-2xl bg-white border border-[#DCEEE3] hover:border-[#0B6B3A] p-5 text-left flex items-center justify-between cursor-pointer transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#0F1B3D]">
                    View Transaction Log
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Track attempted vs verified Razorpay payments
                  </p>
                </div>
                <span className="w-10 h-10 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center">
                  <CreditCard className="w-5 h-5" />
                </span>
              </button>
            </div>

            {/* Recent Transactions Preview */}
            <div
              className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 sm:p-6 space-y-4"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#0F1B3D]">
                  Recent Payment Activity
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('transactions')}
                  className="text-xs font-semibold text-[#0B6B3A] hover:underline cursor-pointer"
                >
                  View Full Log &rarr;
                </button>
              </div>
              {transactions.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  No Razorpay payment attempts recorded yet. When a patient initiates checkout, every attempted and completed payment appears here automatically.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#E5EFE9] text-slate-500 text-xs">
                        <th className="py-2.5 pr-3 font-semibold">Status</th>
                        <th className="py-2.5 pr-3 font-semibold">Order / Payment ID</th>
                        <th className="py-2.5 pr-3 font-semibold">Doctor</th>
                        <th className="py-2.5 pr-3 font-semibold">Amount</th>
                        <th className="py-2.5 font-semibold">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F6F3]">
                      {transactions.slice(0, 6).map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3 pr-3">
                            <TransactionStatusBadge status={tx.status} />
                          </td>
                          <td className="py-3 pr-3 font-mono text-xs text-[#0F1B3D]">
                            <div>{tx.razorpay_order_id}</div>
                            {tx.razorpay_payment_id && (
                              <div className="text-[11px] text-emerald-700">
                                {tx.razorpay_payment_id}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-[#0F1B3D]">
                              {tx.doctor_name}
                            </p>
                            {tx.patient_email && (
                              <p className="text-xs text-slate-500">{tx.patient_email}</p>
                            )}
                          </td>
                          <td className="py-3 pr-3 font-bold text-[#0F1B3D] tabular-nums">
                            ₹{tx.amount}
                          </td>
                          <td className="py-3 text-xs text-slate-500 tabular-nums">
                            {formatDateTime(tx.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MANAGE DOCTORS */}
        {activeTab === 'doctors' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={doctorSearch}
                  onChange={(e) => setDoctorSearch(e.target.value)}
                  placeholder="Search doctors by name or specialty..."
                  className="w-full h-11 pl-11 pr-4 rounded-full bg-white border border-[#DCE8E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadAllAdminData()}
                  className="h-11 px-4 rounded-full bg-white border border-[#DCE8E1] hover:bg-[#F2F8F4] text-xs font-semibold text-[#0F1B3D] inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={openAddDoctorModal}
                  className="h-11 px-5 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Doctor</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredDoctors.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 flex flex-col justify-between gap-4"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <DoctorAvatar name={doc.full_name} className="w-16 h-20" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              doc.is_active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {doc.is_active ? 'Active' : 'Hidden'}
                          </span>
                          <span className="text-sm font-bold text-[#0B6B3A] tabular-nums">
                            ₹{doc.consultation_fee}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#0F1B3D] truncate mt-1">
                          {doc.full_name}
                        </h3>
                        <p className="text-xs font-semibold text-[#15803D]">
                          {doc.speciality}
                        </p>
                        {doc.qualification && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {doc.qualification}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F3F8F5] border border-[#E2EFE7] tabular-nums">
                        {doc.experience_years} yrs exp
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F3F8F5] border border-[#E2EFE7] tabular-nums">
                        {doc.slot_duration_mins} min slot
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border ${
                          doc.available_today
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        {doc.available_today ? 'Available Today' : 'Unavailable Today'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EEF5F0] flex items-center justify-between gap-2">
                    {confirmDeleteDoctorId === doc.id ? (
                      <div className="w-full flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-red-700">
                          Delete doctor?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDeleteDoctor(doc.id)}
                            className="px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDoctorId(null)}
                            className="px-3 py-1.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditDoctorModal(doc)}
                          className="flex-1 min-h-[38px] rounded-full border border-[#0B6B3A] text-[#0B6B3A] hover:bg-[#ECF8F1] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit / Pricing</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDoctorId(doc.id)}
                          className="min-h-[38px] px-3.5 rounded-full border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                          aria-label={`Delete ${doc.full_name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: SERVICES & PRICING */}
        {activeTab === 'services' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  placeholder="Search medical services or pricing..."
                  className="w-full h-11 pl-11 pr-4 rounded-full bg-white border border-[#DCE8E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadAllAdminData()}
                  className="h-11 px-4 rounded-full bg-white border border-[#DCE8E1] hover:bg-[#F2F8F4] text-xs font-semibold text-[#0F1B3D] inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={openAddServiceModal}
                  className="h-11 px-5 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Service</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredServices.map((srv) => (
                <div
                  key={srv.id}
                  className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 flex flex-col justify-between gap-4"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            srv.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {srv.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <h3 className="text-base font-bold text-[#0F1B3D] mt-1.5">
                          {srv.name}
                        </h3>
                        {srv.speciality && (
                          <p className="text-xs font-semibold text-[#15803D]">
                            {srv.speciality}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-[#0B6B3A] tabular-nums">
                          ₹{srv.fee}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {srv.duration_mins} mins
                        </p>
                      </div>
                    </div>

                    {srv.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {srv.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EEF5F0] flex items-center justify-between gap-2">
                    {confirmDeleteServiceId === srv.id ? (
                      <div className="w-full flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-red-700">
                          Delete service?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDeleteService(srv.id)}
                            className="px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteServiceId(null)}
                            className="px-3 py-1.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditServiceModal(srv)}
                          className="flex-1 min-h-[38px] rounded-full border border-[#0B6B3A] text-[#0B6B3A] hover:bg-[#ECF8F1] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit / Price</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteServiceId(srv.id)}
                          className="min-h-[38px] px-3.5 rounded-full border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: TRANSACTIONS & PAYMENT HISTORY */}
        {activeTab === 'transactions' && (
          <div className="space-y-5">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E5EFE9] p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Total Attempts Logged
                </p>
                <p className="text-2xl font-bold text-[#0F1B3D] tabular-nums mt-1">
                  {txSummary.totalCount}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-emerald-200 p-4">
                <p className="text-xs font-semibold text-emerald-700">
                  Successful Payments
                </p>
                <p className="text-2xl font-bold text-emerald-800 tabular-nums mt-1">
                  {txSummary.paidCount}{' '}
                  <span className="text-sm font-semibold">
                    (₹{txSummary.paidRevenueInr.toLocaleString('en-IN')})
                  </span>
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200 p-4">
                <p className="text-xs font-semibold text-amber-700">
                  Attempted (Incomplete)
                </p>
                <p className="text-2xl font-bold text-amber-800 tabular-nums mt-1">
                  {txSummary.attemptedCount}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-red-200 p-4">
                <p className="text-xs font-semibold text-red-700">
                  Failed / Cancelled
                </p>
                <p className="text-2xl font-bold text-red-700 tabular-nums mt-1">
                  {txSummary.failedCount + txSummary.cancelledCount}
                </p>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `All (${txSummary.totalCount})` },
                    { id: 'paid', label: `Successful (${txSummary.paidCount})` },
                    { id: 'attempted', label: `Attempted (${txSummary.attemptedCount})` },
                    { id: 'failed', label: `Failed (${txSummary.failedCount})` },
                    { id: 'cancelled', label: `Cancelled (${txSummary.cancelledCount})` },
                  ] as Array<{ id: TxFilter; label: string }>
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setTxFilter(pill.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                      txFilter === pill.id
                        ? 'bg-[#0B6B3A] text-white border-[#0B6B3A]'
                        : 'bg-white text-[#0F1B3D] border-[#DCE8E1] hover:border-[#0B6B3A]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 md:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Order ID, patient, doctor..."
                    className="w-full h-10 pl-10 pr-3 rounded-full bg-white border border-[#DCE8E1] text-xs text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadAllAdminData()}
                  className="h-10 px-4 rounded-full bg-white border border-[#DCE8E1] hover:bg-[#F2F8F4] text-xs font-semibold text-[#0F1B3D] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Transaction Log Table */}
            <div
              className="bg-white rounded-[20px] border border-[#E5EFE9] overflow-hidden"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              {filteredTransactions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No matching payment transactions found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#F5FAF7] border-b border-[#E5EFE9] text-slate-600 text-xs">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Order / Payment ID</th>
                        <th className="py-3 px-4 font-semibold">Patient</th>
                        <th className="py-3 px-4 font-semibold">Doctor &amp; Slot</th>
                        <th className="py-3 px-4 font-semibold">Amount</th>
                        <th className="py-3 px-4 font-semibold">Details / Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF5F0]">
                      {filteredTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-[#FAFCFB]">
                          <td className="py-3.5 px-4 align-top">
                            <TransactionStatusBadge status={tx.status} />
                          </td>
                          <td className="py-3.5 px-4 align-top font-mono text-xs">
                            <p className="text-[#0F1B3D] font-semibold">
                              {tx.razorpay_order_id}
                            </p>
                            <p className="text-slate-500 mt-0.5">
                              {tx.razorpay_payment_id ?? 'No payment ID yet'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <p className="font-semibold text-[#0F1B3D]">
                              {tx.patient_name || 'Patient'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {tx.patient_email || '—'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <p className="font-semibold text-[#0F1B3D]">
                              {tx.doctor_name}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {tx.appointment_date || '—'}{' '}
                              {tx.start_time ? `· ${tx.start_time.slice(0, 5)}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 align-top font-bold text-[#0B6B3A] tabular-nums">
                            ₹{tx.amount}
                          </td>
                          <td className="py-3.5 px-4 align-top text-xs">
                            <p className="text-slate-600 tabular-nums">
                              {formatDateTime(tx.updated_at || tx.created_at)}
                            </p>
                            {tx.failure_reason && (
                              <p className="text-red-600 mt-0.5">{tx.failure_reason}</p>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ADD / EDIT DOCTOR MODAL */}
      {doctorModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] border border-[#E5EFE9] w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0F1B3D]">
                {editingDoctorId ? 'Edit Doctor Profile' : 'Add New Doctor'}
              </h2>
              <button
                type="button"
                onClick={() => setDoctorModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDoctor} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">Full Name *</span>
                  <input
                    type="text"
                    required
                    value={doctorForm.full_name}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, full_name: e.target.value }))
                    }
                    placeholder="e.g., Dr. Sneha Kulkarni"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">Specialty *</span>
                  <input
                    type="text"
                    required
                    value={doctorForm.speciality}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, speciality: e.target.value }))
                    }
                    placeholder="e.g., Cardiology"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">Qualification</span>
                  <input
                    type="text"
                    value={doctorForm.qualification}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, qualification: e.target.value }))
                    }
                    placeholder="e.g., MBBS, MD"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">
                    Consultation Fee (₹) *
                  </span>
                  <input
                    type="number"
                    required
                    min={0}
                    value={doctorForm.consultation_fee}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, consultation_fee: e.target.value }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">
                    Experience (Years)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={doctorForm.experience_years}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, experience_years: e.target.value }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">
                    Slot Duration (mins)
                  </span>
                  <select
                    value={doctorForm.slot_duration_mins}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, slot_duration_mins: e.target.value }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] bg-white focus:outline-none focus:border-[#0B6B3A]"
                  >
                    <option value="15">15 mins</option>
                    <option value="20">20 mins</option>
                    <option value="30">30 mins</option>
                    <option value="45">45 mins</option>
                    <option value="60">60 mins</option>
                  </select>
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-slate-600">
                  Languages Spoken (comma-separated)
                </span>
                <input
                  type="text"
                  value={doctorForm.languages}
                  onChange={(e) =>
                    setDoctorForm((p) => ({ ...p, languages: e.target.value }))
                  }
                  placeholder="English, Kannada, Tulu"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-slate-600">Bio</span>
                <textarea
                  rows={2}
                  value={doctorForm.bio}
                  onChange={(e) => setDoctorForm((p) => ({ ...p, bio: e.target.value }))}
                  placeholder="Short clinical background..."
                  className="w-full p-3 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                />
              </label>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1B3D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doctorForm.available_today}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, available_today: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#0B6B3A]"
                  />
                  <span>Available Today</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1B3D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doctorForm.is_active}
                    onChange={(e) =>
                      setDoctorForm((p) => ({ ...p, is_active: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#0B6B3A]"
                  />
                  <span>Active in Patient Directory</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setDoctorModalOpen(false)}
                  className="h-11 px-5 rounded-full border border-[#DCE8E1] text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDoctor}
                  className="h-11 px-6 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {savingDoctor
                    ? 'Saving...'
                    : editingDoctorId
                      ? 'Save Changes'
                      : 'Add Doctor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT SERVICE MODAL */}
      {serviceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] border border-[#E5EFE9] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0F1B3D]">
                {editingServiceId ? 'Edit Service & Pricing' : 'Add Medical Service'}
              </h2>
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveService} className="space-y-4 text-sm">
              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-slate-600">Service Name *</span>
                <input
                  type="text"
                  required
                  value={serviceForm.name}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g., Cardiology Checkup"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">Specialty</span>
                  <input
                    type="text"
                    value={serviceForm.speciality}
                    onChange={(e) =>
                      setServiceForm((p) => ({ ...p, speciality: e.target.value }))
                    }
                    placeholder="e.g., Cardiology"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">Price / Fee (₹) *</span>
                  <input
                    type="number"
                    required
                    min={0}
                    value={serviceForm.fee}
                    onChange={(e) =>
                      setServiceForm((p) => ({ ...p, fee: e.target.value }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">Duration (mins)</span>
                  <input
                    type="number"
                    min={10}
                    value={serviceForm.duration_mins}
                    onChange={(e) =>
                      setServiceForm((p) => ({ ...p, duration_mins: e.target.value }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-semibold text-slate-600">Icon Style</span>
                  <select
                    value={serviceForm.icon_name}
                    onChange={(e) =>
                      setServiceForm((p) => ({ ...p, icon_name: e.target.value }))
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE8E1] bg-white focus:outline-none focus:border-[#0B6B3A]"
                  >
                    <option value="stethoscope">Stethoscope (General)</option>
                    <option value="heart-pulse">Heart Pulse (Cardiology)</option>
                    <option value="sparkles">Sparkles (Dermatology)</option>
                    <option value="brain">Brain (Neurology)</option>
                    <option value="smile">Smile (Dental)</option>
                    <option value="heart-handshake">Care (Gynecology)</option>
                  </select>
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-slate-600">Description</span>
                <textarea
                  rows={2}
                  value={serviceForm.description}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Describe what is included in this service..."
                  className="w-full p-3 rounded-xl border border-[#DCE8E1] focus:outline-none focus:border-[#0B6B3A]"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1B3D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={serviceForm.is_active}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, is_active: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#0B6B3A]"
                />
                <span>Active in Patient Portal</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setServiceModalOpen(false)}
                  className="h-11 px-5 rounded-full border border-[#DCE8E1] text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingService}
                  className="h-11 px-6 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {savingService
                    ? 'Saving...'
                    : editingServiceId
                      ? 'Save Service'
                      : 'Add Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

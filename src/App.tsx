import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminPortalShell } from './components/admin/AdminPortalShell';
import { MyAppointmentsView } from './components/appointments/MyAppointmentsView';
import { LoginPage } from './components/auth/LoginPage';
import { BookAppointmentView } from './components/booking/BookAppointmentView';
import {
  DashboardOverview,
  type UpcomingAppointmentCardData,
} from './components/dashboard/DashboardOverview';
import { FindDoctorsView } from './components/doctors/FindDoctorsView';
import { HelpSupportView } from './components/help/HelpSupportView';
import { HeroBanner, type HeroIllustrationType } from './components/layout/HeroBanner';
import { PatientLayout } from './components/layout/PatientLayout';
import type {
  LayoutUserSummary,
  NotificationItem,
  PatientRoute,
} from './components/layout/types';
import { LegalPage } from './components/legal/LegalPage';
import { HealthRecordsView } from './components/records/HealthRecordsView';
import { MedicalServicesView } from './components/services/MedicalServicesView';
import { SettingsView } from './components/settings/SettingsView';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  fetchDoctorsDirectory,
  fetchFaqs,
  fetchHealthRecords,
  fetchMedicalServices,
  fetchUserAppointments,
  fetchUserConsents,
  fetchUserNotifications,
  markNotificationRead,
} from './lib/clinicData';
import { isSupabaseConfigured, supabaseConfigStatus } from './lib/supabase';
import { applyThemeOverrides } from './styles/theme';
import type {
  AppointmentRecord,
  ConsentRecord,
  Doctor,
  DoctorAlias,
  FaqItem,
  HealthRecord,
  MedicalService,
  SpecialityAlias,
  SupportedLanguage,
} from './types/database';

type TopView = 'login' | 'patient' | 'admin' | 'terms' | 'privacy';

const ROUTE_PATHS: Record<PatientRoute, string> = {
  dashboard: '/dashboard',
  doctors: '/doctors',
  services: '/services',
  book: '/book',
  appointments: '/appointments',
  records: '/records',
  assistant: '/assistant',
  settings: '/settings',
  help: '/help',
};

const PATH_TO_ROUTE: Record<string, PatientRoute> = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/doctors': 'doctors',
  '/services': 'services',
  '/book': 'book',
  '/appointments': 'appointments',
  '/records': 'records',
  '/assistant': 'assistant',
  '/settings': 'settings',
  '/help': 'help',
};

const ROUTE_META: Record<
  PatientRoute,
  { title: string; subtitle: string; illustration: HeroIllustrationType }
> = {
  dashboard: {
    title: 'Welcome back!',
    subtitle: 'Your health, our priority',
    illustration: 'dashboard',
  },
  doctors: {
    title: 'Find Doctors',
    subtitle: 'Book an appointment with the best doctors',
    illustration: 'doctors',
  },
  services: {
    title: 'Medical Services',
    subtitle: 'Comprehensive care for a healthier you',
    illustration: 'services',
  },
  book: {
    title: 'Book Appointment',
    subtitle: 'Choose your preferred way to book',
    illustration: 'booking',
  },
  appointments: {
    title: 'My Appointments',
    subtitle: 'View and manage your appointments',
    illustration: 'appointments',
  },
  records: {
    title: 'Health Records',
    subtitle: 'Access your visit summaries and clinical documents',
    illustration: 'records',
  },
  assistant: {
    title: 'AI Appointment Assistant',
    subtitle: 'Book, reschedule, or ask clinic questions in your preferred language',
    illustration: 'assistant',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Manage your profile, language, and DPDP privacy preferences',
    illustration: 'settings',
  },
  help: {
    title: 'Help & Support',
    subtitle: 'Browse clinic FAQs or request assistance from clinic staff',
    illustration: 'help',
  },
};

function resolveInitialView(): TopView {
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin') return 'admin';
  if (path === '/terms') return 'terms';
  if (path === '/privacy') return 'privacy';
  if (path in PATH_TO_ROUTE && path !== '/') return 'patient';
  return 'login';
}

function resolveRouteFromPath(): PatientRoute {
  const path = window.location.pathname.toLowerCase();
  return PATH_TO_ROUTE[path] ?? 'dashboard';
}

function formatTime12h(timeStr: string): string {
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const h = Number.parseInt(parts[0], 10);
  const m = parts[1];
  if (Number.isNaN(h)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m} ${suffix}`;
}

function formatStatusLabel(status: AppointmentRecord['status']): string {
  switch (status) {
    case 'confirmed':
      return 'Confirmed';
    case 'pending_payment':
      return 'Pending Payment';
    case 'pending_otp':
      return 'Pending OTP';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'no_show':
      return 'No Show';
    default:
      return status;
  }
}

function MedicareAppContent() {
  const { i18n } = useTranslation();
  const {
    user,
    profile,
    isAdminOrStaff,
    loading,
    pendingPasswordSetup,
    theme,
    refreshUserData,
    signOut,
  } = useAuth();

  const [view, setView] = useState<TopView>(resolveInitialView);
  const [previousView, setPreviousView] = useState<TopView>('login');
  const [guestPreviewActive, setGuestPreviewActive] = useState(false);

  const [activeRoute, setActiveRoute] = useState<PatientRoute>(resolveRouteFromPath);
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('en');

  // Pre-selected doctor / service when navigating from directories to /book
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [bookingInitialMode, setBookingInitialMode] = useState<'ai' | 'manual'>('ai');

  // Directory & patient portal datasets
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorAliases, setDoctorAliases] = useState<DoctorAlias[]>([]);
  const [specialityAliases, setSpecialityAliases] = useState<SpecialityAlias[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);

  const [services, setServices] = useState<MedicalService[]>([]);
  const [doctorServices, setDoctorServices] = useState<
    Array<{ doctor_id: string; service_id: string }>
  >([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState<string | null>(null);

  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsError, setRecordsError] = useState<string | null>(null);

  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loadingFaqs, setLoadingFaqs] = useState(false);
  const [faqsError, setFaqsError] = useState<string | null>(null);

  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [loadingConsents, setLoadingConsents] = useState(false);

  useEffect(() => {
    applyThemeOverrides(theme);
  }, [theme]);

  useEffect(() => {
    if (profile?.preferred_language) {
      setLanguage(profile.preferred_language);
      void i18n.changeLanguage(profile.preferred_language);
    }
  }, [profile?.preferred_language, i18n]);

  useEffect(() => {
    const onPopState = () => {
      setView(resolveInitialView());
      setActiveRoute(resolveRouteFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigatePath = useCallback(
    (nextView: TopView, path: string) => {
      if (nextView === 'terms' || nextView === 'privacy') {
        setPreviousView(view);
      }
      setView(nextView);
      if (window.location.pathname !== path) {
        window.history.pushState({}, '', path);
      }
    },
    [view]
  );

  const navigatePatientRoute = useCallback(
    (route: PatientRoute) => {
      setActiveRoute(route);
      setView('patient');
      const targetPath = ROUTE_PATHS[route];
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    },
    []
  );

  // Enforce strict role-based routing automatically once auth finishes loading
  useEffect(() => {
    if (loading) return;
    if (view === 'terms' || view === 'privacy') return;
    if (pendingPasswordSetup) return;

    if (isAdminOrStaff) {
      if (view !== 'admin' && !guestPreviewActive) {
        navigatePath('admin', '/admin');
      }
      return;
    }

    if (user) {
      if (
        view === 'admin' ||
        view === 'login' ||
        window.location.pathname === '/' ||
        window.location.pathname === '/login' ||
        window.location.pathname === '/auth/callback'
      ) {
        const initialRoute = resolveRouteFromPath();
        setActiveRoute(initialRoute);
        navigatePath('patient', ROUTE_PATHS[initialRoute]);
      }
    } else if (!guestPreviewActive && view !== 'login') {
      navigatePath('login', '/login');
    }
  }, [loading, user, isAdminOrStaff, guestPreviewActive, pendingPasswordSetup, view, navigatePath]);

  // Load clinic directory + FAQs whenever in patient portal (or language changes)
  useEffect(() => {
    if (view !== 'patient') return;

    let active = true;

    const loadDirectory = async () => {
      setLoadingDoctors(true);
      setLoadingServices(true);
      setLoadingFaqs(true);

      const [docRes, srvRes, faqRes] = await Promise.all([
        fetchDoctorsDirectory(),
        fetchMedicalServices(),
        fetchFaqs(language),
      ]);

      if (!active) return;

      setDoctors(docRes.data.doctors);
      setDoctorAliases(docRes.data.doctorAliases);
      setSpecialityAliases(docRes.data.specialityAliases);
      setDoctorsError(docRes.error);
      setLoadingDoctors(false);

      setServices(srvRes.data.services);
      setDoctorServices(srvRes.data.doctorServices);
      setServicesError(srvRes.error);
      setLoadingServices(false);

      setFaqs(faqRes.data);
      setFaqsError(faqRes.error);
      setLoadingFaqs(false);
    };

    void loadDirectory();
    return () => {
      active = false;
    };
  }, [view, language]);

  const loadUserScopedPortalData = useCallback(async () => {
    const activeUserId = user?.id ?? (guestPreviewActive ? 'guest-preview' : null);
    if (!activeUserId) {
      setAppointments([]);
      setNotifications([]);
      setHealthRecords([]);
      setConsents([]);
      return;
    }

    setLoadingAppointments(true);
    setLoadingRecords(true);
    setLoadingConsents(true);

    const [apptRes, notifRes, recordRes, consentRes] = await Promise.all([
      fetchUserAppointments(activeUserId),
      fetchUserNotifications(activeUserId),
      fetchHealthRecords(activeUserId),
      fetchUserConsents(activeUserId),
    ]);

    setAppointments(apptRes.data);
    setAppointmentsError(apptRes.error);
    setLoadingAppointments(false);

    setNotifications(notifRes.data);

    setHealthRecords(recordRes.data);
    setRecordsError(recordRes.error);
    setLoadingRecords(false);

    setConsents(consentRes.data);
    setLoadingConsents(false);
  }, [user?.id, guestPreviewActive]);

  useEffect(() => {
    if (view !== 'patient') return;
    void loadUserScopedPortalData();
  }, [view, loadUserScopedPortalData]);

  const refreshConsentsOnly = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) return;
    setLoadingConsents(true);
    const res = await fetchUserConsents(user.id);
    setConsents(res.data);
    setLoadingConsents(false);
  }, [user?.id]);

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
    void i18n.changeLanguage(nextLang);
  };

  const handleSearchSubmit = (query: string) => {
    setSubmittedQuery(query);
    if (!query.trim()) return;
    if (activeRoute === 'services') {
      navigatePatientRoute('services');
    } else {
      navigatePatientRoute('doctors');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    await markNotificationRead(id);
  };

  const handleBookDoctor = (doctor: Doctor) => {
    setSelectedDoctorId(doctor.id);
    const linkedService = doctorServices.find((ds) => ds.doctor_id === doctor.id);
    setSelectedServiceId(linkedService ? linkedService.service_id : '');
    setBookingInitialMode('manual');
    navigatePatientRoute('book');
  };

  const handleBookService = (service: MedicalService) => {
    setSelectedServiceId(service.id);
    setSelectedDoctorId('');
    setBookingInitialMode('manual');
    navigatePatientRoute('book');
  };

  const handleRescheduleAppointment = (appt: AppointmentRecord) => {
    setSelectedDoctorId(appt.doctor_id);
    setSelectedServiceId(appt.service_id ?? '');
    setBookingInitialMode('manual');
    navigatePatientRoute('book');
  };

  const handleLogout = async () => {
    await signOut();
    setGuestPreviewActive(false);
    setActiveRoute('dashboard');
    navigatePath('login', '/login');
  };

  const upcomingAppointment: UpcomingAppointmentCardData | null = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const upcoming = appointments.find(
      (a) =>
        (a.status === 'confirmed' ||
          a.status === 'pending_payment' ||
          a.status === 'pending_otp') &&
        a.appointment_date >= todayStr
    );
    if (!upcoming) return null;

    const parsedDate = new Date(`${upcoming.appointment_date}T00:00:00`);
    const monthLabel = Number.isNaN(parsedDate.getTime())
      ? upcoming.appointment_date.slice(5, 7)
      : parsedDate.toLocaleDateString('en-US', { month: 'short' });
    const dayNumber = Number.isNaN(parsedDate.getTime())
      ? upcoming.appointment_date.slice(8, 10)
      : String(parsedDate.getDate()).padStart(2, '0');
    const weekdayLabel = Number.isNaN(parsedDate.getTime())
      ? ''
      : parsedDate.toLocaleDateString('en-US', { weekday: 'short' });

    return {
      id: upcoming.id,
      monthLabel,
      dayNumber,
      weekdayLabel,
      serviceName:
        upcoming.service?.name ?? upcoming.doctor?.speciality ?? 'Consultation',
      doctorName: upcoming.doctor?.full_name ?? 'Assigned Doctor',
      timeLabel: formatTime12h(upcoming.start_time),
      statusLabel: formatStatusLabel(upcoming.status),
    };
  }, [appointments]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4FAF6] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-[#CFEAD9] border-t-[#0B6B3A] animate-spin" />
          <p className="text-sm font-medium text-[#085C33]">Loading {theme.clinicName}...</p>
        </div>
      </div>
    );
  }

  if (view === 'terms' || view === 'privacy') {
    return (
      <LegalPage
        doc={view}
        clinicName={theme.clinicName}
        onBack={() =>
          navigatePath(
            previousView === 'patient' || previousView === 'admin' ? previousView : 'login',
            previousView === 'admin'
              ? '/admin'
              : previousView === 'patient'
                ? ROUTE_PATHS[activeRoute]
                : '/login'
          )
        }
      />
    );
  }

  if (view === 'admin' && isAdminOrStaff) {
    return (
      <AdminPortalShell
        onBackToPatientSite={() => {
          if (!user) setGuestPreviewActive(true);
          navigatePatientRoute('dashboard');
        }}
        onLogout={handleLogout}
      />
    );
  }

  if ((!user && !guestPreviewActive) || pendingPasswordSetup) {
    return (
      <LoginPage
        language={language}
        onLanguageChange={handleLanguageChange}
        onOpenLegal={(doc) => navigatePath(doc, `/${doc}`)}
        onAdminAuthenticated={() => navigatePath('admin', '/admin')}
        onPatientAuthenticated={() => navigatePatientRoute('dashboard')}
        onPreviewGuestShell={
          !isSupabaseConfigured
            ? () => {
                setGuestPreviewActive(true);
                navigatePatientRoute('dashboard');
              }
            : undefined
        }
      />
    );
  }

  const fullName =
    profile?.full_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    'Guest';
  const firstName = fullName.split(' ')[0] || 'Patient';

  const userSummary: LayoutUserSummary | null = user
    ? {
        id: user.id,
        fullName,
        email: user.email ?? null,
        avatarUrl:
          profile?.avatar_url ??
          (user.user_metadata?.avatar_url as string | undefined) ??
          (user.user_metadata?.picture as string | undefined) ??
          null,
        language,
      }
    : null;

  const meta = ROUTE_META[activeRoute];
  const heroTitle =
    activeRoute === 'dashboard' && user ? `Welcome back, ${firstName}!` : meta.title;

  const renderActiveRouteView = () => {
    switch (activeRoute) {
      case 'dashboard':
        return (
          <DashboardOverview
            upcomingAppointment={upcomingAppointment}
            appointments={appointments}
            notifications={notifications}
            loadingData={loadingAppointments}
            onNavigate={navigatePatientRoute}
            isSupabaseConfigured={isSupabaseConfigured}
            missingVars={supabaseConfigStatus.missingVars}
          />
        );
      case 'doctors':
        return (
          <FindDoctorsView
            doctors={doctors}
            doctorAliases={doctorAliases}
            specialityAliases={specialityAliases}
            loading={loadingDoctors}
            error={doctorsError}
            needsConfig={!isSupabaseConfigured}
            initialSearchQuery={submittedQuery}
            onBookDoctor={handleBookDoctor}
          />
        );
      case 'services':
        return (
          <MedicalServicesView
            services={services}
            doctors={doctors}
            doctorServices={doctorServices}
            loading={loadingServices}
            error={servicesError}
            needsConfig={!isSupabaseConfigured}
            initialSearchQuery={submittedQuery}
            onBookService={handleBookService}
          />
        );
      case 'book':
        return (
          <BookAppointmentView
            userId={user?.id ?? (guestPreviewActive ? 'guest-preview' : null)}
            patientName={fullName}
            patientEmail={user?.email ?? null}
            doctors={doctors}
            services={services}
            doctorServices={doctorServices}
            appointments={appointments}
            selectedDoctorId={selectedDoctorId}
            selectedServiceId={selectedServiceId}
            onSelectDoctorId={setSelectedDoctorId}
            onSelectServiceId={setSelectedServiceId}
            language={language}
            initialMode={bookingInitialMode}
            onAppointmentCreated={loadUserScopedPortalData}
            onNavigate={navigatePatientRoute}
          />
        );
      case 'appointments':
        return (
          <MyAppointmentsView
            userId={user?.id ?? (guestPreviewActive ? 'guest-preview' : null)}
            appointments={appointments}
            loading={loadingAppointments}
            error={appointmentsError}
            needsConfig={!isSupabaseConfigured && appointments.length === 0}
            onNavigate={navigatePatientRoute}
            onAppointmentsUpdated={loadUserScopedPortalData}
            onRescheduleAppointment={handleRescheduleAppointment}
          />
        );
      case 'records':
        return (
          <HealthRecordsView
            records={healthRecords}
            loading={loadingRecords}
            error={recordsError}
            needsConfig={!isSupabaseConfigured}
          />
        );
      case 'assistant':
        return (
          <BookAppointmentView
            userId={user?.id ?? (guestPreviewActive ? 'guest-preview' : null)}
            patientName={fullName}
            patientEmail={user?.email ?? null}
            doctors={doctors}
            services={services}
            doctorServices={doctorServices}
            appointments={appointments}
            selectedDoctorId={selectedDoctorId}
            selectedServiceId={selectedServiceId}
            onSelectDoctorId={setSelectedDoctorId}
            onSelectServiceId={setSelectedServiceId}
            language={language}
            fullScreenChat
            onAppointmentCreated={loadUserScopedPortalData}
            onNavigate={navigatePatientRoute}
          />
        );
      case 'settings':
        return (
          <SettingsView
            userId={user?.id ?? null}
            userEmail={user?.email ?? null}
            profile={profile}
            language={language}
            onLanguageChange={handleLanguageChange}
            consents={consents}
            appointments={appointments}
            healthRecords={healthRecords}
            loadingConsents={loadingConsents}
            onRefreshUserData={refreshUserData}
            onRefreshConsents={refreshConsentsOnly}
          />
        );
      case 'help':
        return (
          <HelpSupportView
            faqs={faqs}
            loading={loadingFaqs}
            error={faqsError}
            needsConfig={!isSupabaseConfigured}
            userId={user?.id ?? null}
            defaultContact={profile?.phone || user?.email || ''}
            language={language}
          />
        );
      default:
        return null;
    }
  };

  return (
    <PatientLayout
      activeRoute={activeRoute}
      onNavigate={navigatePatientRoute}
      onLogout={handleLogout}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onSearchSubmit={handleSearchSubmit}
      language={language}
      onLanguageChange={handleLanguageChange}
      notifications={notifications}
      onMarkNotificationRead={handleMarkNotificationRead}
      user={userSummary}
      clinicName={theme.clinicName}
      tagline={theme.tagline}
      logoUrl={theme.logoUrl}
      isAdmin={isAdminOrStaff}
    >
      <div className="space-y-6">
        {!user && guestPreviewActive && (
          <div className="rounded-2xl bg-[#ECF8F1] border border-[#CBEAD7] px-5 py-3 text-xs sm:text-sm text-[#085C33] flex items-center justify-between gap-4">
            <span>
              Previewing Patient UI Shell (unauthenticated — Supabase NEEDS CONFIG).
            </span>
            <button
              type="button"
              onClick={() => {
                setGuestPreviewActive(false);
                navigatePath('login', '/login');
              }}
              className="font-semibold underline shrink-0 cursor-pointer"
            >
              Back to Login Page
            </button>
          </div>
        )}

        <HeroBanner
          title={heroTitle}
          subtitle={meta.subtitle}
          illustration={meta.illustration}
        />

        {renderActiveRouteView()}
      </div>
    </PatientLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MedicareAppContent />
    </AuthProvider>
  );
}

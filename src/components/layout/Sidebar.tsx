import {
  Bot,
  CalendarCheck2,
  CalendarPlus,
  FileText,
  HelpCircle,
  Home,
  LogOut,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserSearch,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MedicareLogo } from '../brand/MedicareLogo';
import type { PatientRoute } from './types';

export interface NavItemConfig {
  id: PatientRoute;
  labelKey: string;
  fallbackLabel: string;
  icon: typeof Home;
}

export const PATIENT_NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', fallbackLabel: 'Dashboard', icon: Home },
  { id: 'doctors', labelKey: 'nav.doctors', fallbackLabel: 'Find Doctors', icon: UserSearch },
  { id: 'services', labelKey: 'nav.services', fallbackLabel: 'Medical Services', icon: Stethoscope },
  { id: 'book', labelKey: 'nav.book', fallbackLabel: 'Book Appointment', icon: CalendarPlus },
  { id: 'appointments', labelKey: 'nav.appointments', fallbackLabel: 'My Appointments', icon: CalendarCheck2 },
  { id: 'records', labelKey: 'nav.records', fallbackLabel: 'Health Records', icon: FileText },
  { id: 'assistant', labelKey: 'nav.assistant', fallbackLabel: 'AI Assistant', icon: Bot },
  { id: 'settings', labelKey: 'nav.settings', fallbackLabel: 'Settings', icon: Settings },
  { id: 'help', labelKey: 'nav.help', fallbackLabel: 'Help & Support', icon: HelpCircle },
];

interface SidebarProps {
  activeRoute: PatientRoute;
  onNavigate: (route: PatientRoute) => void;
  onLogout: () => void;
  clinicName?: string;
  tagline?: string;
  logoUrl?: string | null;
  isAdmin?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  activeRoute,
  onNavigate,
  onLogout,
  clinicName,
  tagline,
  logoUrl,
  isAdmin = false,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const { t } = useTranslation();

  const handleSelect = (route: PatientRoute) => {
    onNavigate(route);
    onCloseMobile?.();
  };

  const sidebarContent = (
    <div
      className="relative flex flex-col h-full w-[252px] text-white select-none overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, var(--color-sidebar-bg) 0%, #054B29 100%)',
      }}
    >
      {/* Top Logo */}
      <div className="px-5 pt-4 pb-3.5 flex items-center justify-between gap-2 shrink-0">
        <MedicareLogo
          variant="dark-bg"
          clinicName={clinicName}
          tagline={tagline}
          logoUrl={logoUrl}
          badge={isAdmin ? 'ADMIN' : undefined}
        />
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-white/80 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links (ONLY active route highlighted) */}
      <nav className="flex-1 px-3.5 space-y-0.5 overflow-y-auto pb-2" aria-label="Primary Navigation">
        {PATIENT_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full min-h-[40px] flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13.5px] font-medium transition-all text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                isActive
                  ? 'text-white shadow-sm'
                  : 'text-emerald-50/90 hover:bg-white/10 hover:text-white'
              }`}
              style={
                isActive
                  ? {
                      background:
                        'linear-gradient(90deg, var(--color-brand-active) 0%, #1CA854 100%)',
                    }
                  : undefined
              }
            >
              <Icon className="w-[17px] h-[17px] shrink-0" />
              <span className="truncate">{t(item.labelKey, item.fallbackLabel)}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom DPDP Card & Logout */}
      <div className="relative z-10 px-3.5 pt-1.5 pb-3.5 space-y-2 shrink-0">
        <div className="rounded-2xl bg-[#0D7541]/70 border border-white/15 px-3 py-2.5 text-center backdrop-blur-xs">
          <div className="w-7 h-7 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-100" />
          </div>
          <p className="text-[12.5px] font-semibold text-white">
            {t('common.dpdpTitle', 'Your Data is Safe')}
          </p>
          <p className="text-[10.5px] leading-snug text-emerald-100/85 mt-0.5">
            {t('common.dpdpSubtitle', 'Designed with DPDP Act 2023 principles')}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[40px] flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13.5px] font-medium text-emerald-50/95 hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <LogOut className="w-[17px] h-[17px] shrink-0" />
          <span>{t('nav.logout', 'Logout')}</span>
        </button>
      </div>

      {/* Subtle Leaf Accent at bottom matching screenshots */}
      <svg
        viewBox="0 0 160 110"
        className="pointer-events-none absolute bottom-0 right-0 w-36 h-24 opacity-55"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M148 110C115 110 86 86 82 46C116 46 144 72 148 110Z"
          fill="#22C55E"
          fillOpacity="0.45"
        />
        <path
          d="M110 110C92 84 94 52 122 20C142 48 140 84 110 110Z"
          fill="#4ADE80"
          fillOpacity="0.35"
        />
        <path
          d="M78 110C66 94 68 72 86 54C100 72 98 94 78 110Z"
          fill="#16A34A"
          fillOpacity="0.4"
        />
      </svg>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-[252px] shadow-md">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0F1B3D]/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}

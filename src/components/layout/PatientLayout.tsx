import { useState, type ReactNode } from 'react';
import type { SupportedLanguage } from '../../types/database';
import { MobileBottomNav } from './MobileBottomNav';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import type { LayoutUserSummary, NotificationItem, PatientRoute } from './types';

interface PatientLayoutProps {
  activeRoute: PatientRoute;
  onNavigate: (route: PatientRoute) => void;
  onLogout: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (query: string) => void;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead?: (id: string) => void;
  user: LayoutUserSummary | null;
  clinicName?: string;
  tagline?: string;
  logoUrl?: string | null;
  isAdmin?: boolean;
  children: ReactNode;
}

export function PatientLayout({
  activeRoute,
  onNavigate,
  onLogout,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  language,
  onLanguageChange,
  notifications,
  onMarkNotificationRead,
  user,
  clinicName,
  tagline,
  logoUrl,
  isAdmin = false,
  children,
}: PatientLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-navy-heading)] flex">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        onLogout={onLogout}
        clinicName={clinicName}
        tagline={tagline}
        logoUrl={logoUrl}
        isAdmin={isAdmin}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 lg:pl-[252px] min-w-0 flex flex-col">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onSearchSubmit={onSearchSubmit}
          language={language}
          onLanguageChange={onLanguageChange}
          notifications={notifications}
          onMarkNotificationRead={onMarkNotificationRead}
          user={user}
          onNavigate={onNavigate}
          onLogout={onLogout}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>

      <MobileBottomNav
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />
    </div>
  );
}

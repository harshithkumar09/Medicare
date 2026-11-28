import { useState, type FormEvent } from 'react';
import {
  Bell,
  ChevronDown,
  Globe,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_OPTIONS } from '../../lib/i18n';
import type { SupportedLanguage } from '../../types/database';
import type { LayoutUserSummary, NotificationItem, PatientRoute } from './types';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (query: string) => void;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead?: (id: string) => void;
  user: LayoutUserSummary | null;
  onNavigate: (route: PatientRoute) => void;
  onLogout: () => void;
  onOpenMobileMenu: () => void;
}

export function TopBar({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  language,
  onLanguageChange,
  notifications,
  onMarkNotificationRead,
  user,
  onNavigate,
  onLogout,
  onOpenMobileMenu,
}: TopBarProps) {
  const { t } = useTranslation();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const activeLanguageLabel =
    LANGUAGE_OPTIONS.find((l) => l.code === language)?.nativeLabel ?? 'English';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchQuery.trim());
  };

  const initials =
    user?.fullName
      ?.split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'PT';

  return (
    <header className="sticky top-0 z-20 bg-white border-b border-[#E7EFEA]">
      <div className="h-[72px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        {/* Left: Mobile Hamburger + Desktop Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#0F1B3D] hover:bg-[#F1F8F4] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B6B3A]"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <form
            onSubmit={handleSubmit}
            className="hidden sm:flex items-center w-full max-w-[380px] relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('common.searchPlaceholder', 'Search doctors, services...')}
              className="w-full h-11 pl-10 pr-4 rounded-full border border-[#DCE8E1] bg-[#FAFDFB] text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none focus:border-[#0B6B3A] focus:bg-white transition-colors"
            />
          </form>
        </div>

        {/* Right: Mobile Search Icon + Language + Notifications + Profile */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="sm:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#0F1B3D] hover:bg-[#F1F8F4] cursor-pointer"
            aria-label="Toggle search"
          >
            {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>

          {/* Language Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setLangMenuOpen((v) => !v);
                setNotifOpen(false);
                setProfileOpen(false);
              }}
              className="min-h-[44px] px-2.5 sm:px-3 rounded-full flex items-center gap-1.5 text-sm font-medium text-[#0F1B3D] hover:bg-[#F1F8F4] transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Select language"
            >
              <Globe className="w-4 h-4 text-[#0B6B3A]" />
              <span className="hidden xs:inline sm:inline">{activeLanguageLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {langMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-lg border border-[#E2EFE7] py-1.5 z-40">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      onLanguageChange(opt.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full min-h-[40px] px-4 py-2 text-left text-sm flex items-center justify-between hover:bg-[#F1F8F4] cursor-pointer ${
                      language === opt.code
                        ? 'font-semibold text-[#0B6B3A] bg-[#ECF8F1]'
                        : 'text-[#0F1B3D]'
                    }`}
                  >
                    <span>{opt.nativeLabel}</span>
                    <span className="text-xs text-slate-400">{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="hidden sm:block h-5 w-px bg-[#E5EFE9]" aria-hidden="true" />

          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setLangMenuOpen(false);
                setProfileOpen(false);
              }}
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#0F1B3D] hover:bg-[#F1F8F4] transition-colors cursor-pointer"
              aria-label={`Notifications (${unreadCount} unread)`}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-lg border border-[#E2EFE7] overflow-hidden z-40">
                <div className="px-4 py-3 border-b border-[#EEF5F0] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#0F1B3D]">
                    {t('common.notifications', 'Notifications')}
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {unreadCount} unread
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F6F3]">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-6 text-center text-sm text-slate-500">
                      {t('common.noNotifications', 'No notifications yet')}
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onMarkNotificationRead?.(item.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-[#F6FBF8] transition-colors cursor-pointer ${
                          item.is_read ? 'opacity-75' : 'bg-[#F3FBF6]'
                        }`}
                      >
                        <p className="text-sm font-medium text-[#0F1B3D]">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{item.body}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <span className="hidden sm:block h-5 w-px bg-[#E5EFE9]" aria-hidden="true" />

          {/* Profile Avatar Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setLangMenuOpen(false);
                setNotifOpen(false);
              }}
              className="min-h-[44px] pl-1 pr-2 rounded-full flex items-center gap-2 hover:bg-[#F1F8F4] transition-colors cursor-pointer"
              aria-label="Account menu"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-[#D4EEDF]"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#E6F6EC] text-[#0B6B3A] font-bold text-xs flex items-center justify-center border border-[#CBEAD7]">
                  {initials}
                </div>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 hidden sm:block" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-[#E2EFE7] py-1.5 z-40">
                <div className="px-4 py-2.5 border-b border-[#EEF5F0]">
                  <p className="text-sm font-semibold text-[#0F1B3D] truncate">
                    {user?.fullName ?? 'Guest Patient'}
                  </p>
                  {user?.email && (
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full min-h-[40px] px-4 py-2 text-left text-sm text-[#0F1B3D] hover:bg-[#F1F8F4] flex items-center gap-2.5 cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#0B6B3A]" />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full min-h-[40px] px-4 py-2 text-left text-sm text-[#0F1B3D] hover:bg-[#F1F8F4] flex items-center gap-2.5 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[#0B6B3A]" />
                  <span>{t('nav.settings', 'Settings')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  className="w-full min-h-[40px] px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('nav.logout', 'Logout')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Mobile Search Bar */}
      {mobileSearchOpen && (
        <form
          onSubmit={handleSubmit}
          className="sm:hidden px-4 pb-3 pt-1 border-t border-[#F1F6F3]"
        >
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('common.searchPlaceholder', 'Search doctors, services...')}
              className="w-full h-11 pl-10 pr-4 rounded-full border border-[#DCE8E1] bg-[#FAFDFB] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
              autoFocus
            />
          </div>
        </form>
      )}
    </header>
  );
}

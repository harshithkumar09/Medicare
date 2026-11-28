import {
  CalendarCheck2,
  CalendarPlus,
  Home,
  Menu,
  UserSearch,
} from 'lucide-react';
import type { PatientRoute } from './types';

interface MobileBottomNavProps {
  activeRoute: PatientRoute;
  onNavigate: (route: PatientRoute) => void;
  onOpenMenu: () => void;
}

const MOBILE_ITEMS: Array<{
  id: PatientRoute;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'doctors', label: 'Doctors', icon: UserSearch },
  { id: 'book', label: 'Book', icon: CalendarPlus },
  { id: 'appointments', label: 'Visits', icon: CalendarCheck2 },
];

export function MobileBottomNav({
  activeRoute,
  onNavigate,
  onOpenMenu,
}: MobileBottomNavProps) {
  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white border-t border-[#E2EFE7] px-2 flex items-center justify-around"
      aria-label="Mobile Navigation"
    >
      {MOBILE_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeRoute === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={`min-w-[48px] min-h-[44px] px-2 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
              active ? 'text-[#0B6B3A] font-semibold' : 'text-slate-500'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span>{item.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onOpenMenu}
        className="min-w-[48px] min-h-[44px] px-2 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium text-slate-500 cursor-pointer"
      >
        <Menu className="w-5 h-5" />
        <span>More</span>
      </button>
    </nav>
  );
}

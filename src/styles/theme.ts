export interface ThemeTokens {
  clinicName: string;
  tagline: string;
  logoUrl: string | null;
  primaryColor: string;
  sidebarColor: string;
  activeColor: string;
}

export const DEFAULT_THEME: ThemeTokens = {
  clinicName: 'MEDICARE',
  tagline: 'AI Appointment Care',
  logoUrl: null,
  primaryColor: '#0B6B3A',
  sidebarColor: '#075930',
  activeColor: '#16964B',
};

function darkenHex(hex: string, amount = 0.14): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#095830';
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((num & 255) * (1 - amount)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function applyThemeOverrides(overrides?: Partial<ThemeTokens>): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  if (overrides?.primaryColor) {
    root.setProperty('--color-brand-primary', overrides.primaryColor);
    root.setProperty(
      '--color-brand-primary-hover',
      darkenHex(overrides.primaryColor, 0.14)
    );
  }
  if (overrides?.sidebarColor) {
    root.setProperty('--color-sidebar-bg', overrides.sidebarColor);
  }
  if (overrides?.activeColor) {
    root.setProperty('--color-brand-active', overrides.activeColor);
  }
}

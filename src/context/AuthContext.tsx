import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  completeAuthCallbackIfPresent,
  syncAuthenticatedUserProfile,
} from '../lib/auth';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { applyThemeOverrides, DEFAULT_THEME, type ThemeTokens } from '../styles/theme';
import type { AppRole, Profile } from '../types/database';

export interface LoginHeroCmsContent {
  headlineLine1: string;
  headlineLine2: string;
  subtitle: string;
  bullets: string[];
  footerTagline: string;
  stats: Array<{ value: string; label: string; icon?: string }>;
}

const DEFAULT_LOGIN_HERO: LoginHeroCmsContent = {
  headlineLine1: 'Your Health,',
  headlineLine2: 'Our Priority',
  subtitle: 'Book appointments easily with AI assistance and expert doctors.',
  bullets: ['Find Trusted Doctors', 'Book in Minutes', 'Secure & Private'],
  footerTagline: 'Better Care. Healthier Tomorrow.',
  stats: [],
};

export interface AdminSession {
  email: string;
  token: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  roles: AppRole[];
  adminSession: AdminSession | null;
  setAdminSession: (session: AdminSession | null) => void;
  isAdminOrStaff: boolean;
  loading: boolean;
  authCallbackError: string | null;
  pendingPasswordSetup: boolean;
  setPendingPasswordSetup: (pending: boolean) => void;
  theme: ThemeTokens;
  loginHero: LoginHeroCmsContent;
  refreshUserData: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [authCallbackError, setAuthCallbackError] = useState<string | null>(null);
  const [pendingPasswordSetup, setPendingPasswordSetup] = useState<boolean>(false);
  const [theme, setTheme] = useState<ThemeTokens>(DEFAULT_THEME);
  const [loginHero, setLoginHero] = useState<LoginHeroCmsContent>(DEFAULT_LOGIN_HERO);

  const loadPublicCms = useCallback(async () => {
    if (!supabase) return;
    try {
      const [{ data: settingsRow }, { data: contentRow }] = await Promise.all([
        supabase
          .from('site_settings')
          .select('clinic_name, tagline, logo_url, primary_color, sidebar_color, active_color')
          .eq('clinic_id', 'default')
          .maybeSingle(),
        supabase
          .from('site_content')
          .select('content')
          .eq('key', 'login_hero')
          .maybeSingle(),
      ]);

      if (settingsRow) {
        const nextTheme: ThemeTokens = {
          clinicName: settingsRow.clinic_name || DEFAULT_THEME.clinicName,
          tagline: settingsRow.tagline || DEFAULT_THEME.tagline,
          logoUrl: settingsRow.logo_url ?? null,
          primaryColor: settingsRow.primary_color || DEFAULT_THEME.primaryColor,
          sidebarColor: settingsRow.sidebar_color || DEFAULT_THEME.sidebarColor,
          activeColor: settingsRow.active_color || DEFAULT_THEME.activeColor,
        };
        setTheme(nextTheme);
        applyThemeOverrides(nextTheme);
      }

      if (contentRow?.content && typeof contentRow.content === 'object') {
        const c = contentRow.content as Partial<LoginHeroCmsContent>;
        setLoginHero({
          headlineLine1: c.headlineLine1 || DEFAULT_LOGIN_HERO.headlineLine1,
          headlineLine2: c.headlineLine2 || DEFAULT_LOGIN_HERO.headlineLine2,
          subtitle: c.subtitle || DEFAULT_LOGIN_HERO.subtitle,
          bullets:
            Array.isArray(c.bullets) && c.bullets.length > 0
              ? c.bullets
              : DEFAULT_LOGIN_HERO.bullets,
          footerTagline: c.footerTagline || DEFAULT_LOGIN_HERO.footerTagline,
          stats: Array.isArray(c.stats) ? c.stats : [],
        });
      }
    } catch {
      // Tables may not be migrated yet; keep safe defaults
    }
  }, []);

  const loadUserDetails = useCallback(async (activeUser: User | null) => {
    if (!supabase || !activeUser) {
      setProfile(null);
      setRoles([]);
      return;
    }

    await syncAuthenticatedUserProfile(activeUser);

    try {
      const [{ data: profileData }, { data: roleRows }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', activeUser.id).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', activeUser.id),
      ]);

      setProfile((profileData as Profile | null) ?? null);
      const parsedRoles = (roleRows ?? []).map((r: { role: AppRole }) => r.role);
      setRoles(parsedRoles.length > 0 ? parsedRoles : ['patient']);
    } catch {
      setProfile(null);
      setRoles(['patient']);
    }
  }, []);

  const refreshUserData = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    setUser(data.session?.user ?? null);
    await loadUserDetails(data.session?.user ?? null);
  }, [loadUserDetails]);

  useEffect(() => {
    void loadPublicCms();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    (async () => {
      const cbResult = await completeAuthCallbackIfPresent();
      if (mounted && !cbResult.ok && cbResult.error) {
        setAuthCallbackError(cbResult.error);
      }

      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await loadUserDetails(data.session?.user ?? null);
      if (mounted) setLoading(false);
    })();

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        await loadUserDetails(nextSession?.user ?? null);
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadPublicCms, loadUserDetails]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
    setAdminSession(null);
    setPendingPasswordSetup(false);
  }, []);

  const isAdminOrStaff =
    Boolean(adminSession) || roles.includes('admin') || roles.includes('staff');

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        roles,
        adminSession,
        setAdminSession,
        isAdminOrStaff,
        loading,
        authCallbackError,
        pendingPasswordSetup,
        setPendingPasswordSetup,
        theme,
        loginHero,
        refreshUserData,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

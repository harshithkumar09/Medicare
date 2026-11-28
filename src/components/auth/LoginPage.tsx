import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  User,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import {
  completeEmailPasswordRegistration,
  completePasswordResetAndLogin,
  sendEmailOtp,
  sendForgotPasswordCode,
  signInWithGoogle,
  signInWithPasswordCredentials,
  verifyEmailOtp,
  verifyForgotPasswordCode,
} from '../../lib/auth';
import {
  bootstrapAdminPassword,
  loginAdminWithPassword,
} from '../../lib/adminApi';
import { LANGUAGE_OPTIONS } from '../../lib/i18n';
import { isSupabaseConfigured } from '../../lib/supabase';
import type { SupportedLanguage } from '../../types/database';
import { MedicareLogo } from '../brand/MedicareLogo';
import { DoctorIllustration } from './DoctorIllustration';

type AuthTab = 'signup' | 'login';
type EmailSignupStep = 'enter-email' | 'verify-otp' | 'create-password';
type ForgotPasswordStep = 'enter-email' | 'verify-code' | 'new-password';

interface LoginPageProps {
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onOpenLegal: (doc: 'terms' | 'privacy') => void;
  onAdminAuthenticated: () => void;
  onPatientAuthenticated: () => void;
  onPreviewGuestShell?: () => void;
}

const CONSENT_TEXT =
  'I explicitly consent to MEDICARE collecting and processing my profile and appointment booking information in accordance with the Privacy Policy (designed with DPDP Act 2023 principles).';

export function LoginPage({
  language,
  onLanguageChange,
  onOpenLegal,
  onAdminAuthenticated,
  onPatientAuthenticated,
  onPreviewGuestShell,
}: LoginPageProps) {
  const { i18n } = useTranslation();
  const {
    theme,
    loginHero,
    authCallbackError,
    setAdminSession,
    setPendingPasswordSetup,
    refreshUserData,
    signOut,
  } = useAuth();

  const isAdminPath =
    typeof window !== 'undefined' &&
    window.location.pathname.toLowerCase() === '/admin';

  // Primary active view is Sign Up; Log In is second (or default when visiting /admin)
  const [activeTab, setActiveTab] = useState<AuthTab>(isAdminPath ? 'login' : 'signup');
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  // Sign Up state (Google + Email OTP -> Password Creation/Confirmation)
  const [emailStep, setEmailStep] = useState<EmailSignupStep>('enter-email');
  const [googleOAuthUrl, setGoogleOAuthUrl] = useState<string | null>(null);

  // Email OTP + Password creation state
  const [signupEmail, setSignupEmail] = useState('');
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [signupConsent, setSignupConsent] = useState(true);

  // Log In state (Email + Password only)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Inline first-run admin setup/claim state (only active when ADMIN_PASSWORD is not set in Secrets and unclaimed)
  const [adminBootstrapMode, setAdminBootstrapMode] = useState(false);
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  // Forgot Password state (Send verification code -> Verify code -> Enter new password & login)
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState<ForgotPasswordStep>('enter-email');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPasswordFields, setShowForgotPasswordFields] = useState(false);

  // Feedback & loading
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(authCallbackError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'site' | 'redirect' | null>(null);

  const currentOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-dev-3q6jhdp4o55hjsnt7h6muj-939733084221.asia-northeast1.run.app';
  const currentRedirectPattern = `${currentOrigin}/**`;

  const handleCopyUrl = async (key: 'site' | 'redirect', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  useEffect(() => {
    if (authCallbackError) {
      setErrorMsg(authCallbackError);
    }
  }, [authCallbackError]);

  const activeLanguageLabel =
    LANGUAGE_OPTIONS.find((l) => l.code === language)?.nativeLabel ?? 'English';

  const resetMessages = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setGoogleOAuthUrl(null);
  };

  const resetPendingSessionIfNeeded = async () => {
    if (
      emailStep === 'create-password' ||
      (showForgotPassword && forgotStep === 'new-password')
    ) {
      await signOut();
    }
  };

  const handleBrandClick = async () => {
    await resetPendingSessionIfNeeded();
    setActiveTab('signup');
    setEmailStep('enter-email');
    setShowForgotPassword(false);
    setForgotStep('enter-email');
    resetMessages();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = async (tab: AuthTab) => {
    await resetPendingSessionIfNeeded();
    setEmailStep('enter-email');
    setForgotStep('enter-email');
    setShowForgotPassword(false);
    setActiveTab(tab);
    resetMessages();
  };

  const handleGoogleSignUp = async () => {
    resetMessages();
    setSubmitting(true);
    const res = await signInWithGoogle();
    setSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (res.data?.oauthUrl) {
      setGoogleOAuthUrl(res.data.oauthUrl);
    }
  };

  const canSendSignupOtp =
    signupEmail.trim().length > 0 && signupPassword.length > 0;

  const handleSendEmailOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    resetMessages();
    if (!canSendSignupOtp) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    if (signupPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    const res = await sendEmailOtp(signupEmail);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Unable to send email OTP.');
      return;
    }
    setSignupEmail(res.data?.email ?? signupEmail.trim());
    setEmailStep('verify-otp');
    setSuccessMsg(
      `Verification OTP sent to ${res.data?.email ?? signupEmail.trim()}. Check your inbox.`
    );
  };

  const handleVerifyEmailOtp = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!signupConsent) {
      setErrorMsg(
        'Explicit consent is required under DPDP Act 2023 principles before completing registration.'
      );
      return;
    }
    setPendingPasswordSetup(true);
    setSubmitting(true);
    const res = await verifyEmailOtp(signupEmail, emailOtpCode);
    if (!res.ok) {
      setSubmitting(false);
      setPendingPasswordSetup(false);
      setErrorMsg(res.error ?? 'Email OTP verification failed.');
      return;
    }

    const pwRes = await completeEmailPasswordRegistration({
      password: signupPassword,
      confirmPassword: signupPassword,
      fullName: signupName,
      consentGranted: signupConsent,
      consentText: CONSENT_TEXT,
    });
    setSubmitting(false);

    if (!pwRes.ok) {
      setSignupConfirmPassword(signupPassword);
      setEmailStep('create-password');
      setErrorMsg(pwRes.error ?? 'Email verified, please confirm your password.');
      return;
    }

    setPendingPasswordSetup(false);
    await refreshUserData();
    onPatientAuthenticated();
  };

  const handleCompleteEmailPasswordSignup = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);
    const res = await completeEmailPasswordRegistration({
      password: signupPassword,
      confirmPassword: signupConfirmPassword,
      fullName: signupName,
      consentGranted: signupConsent,
      consentText: CONSENT_TEXT,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not complete registration.');
      return;
    }

    setPendingPasswordSetup(false);
    await refreshUserData();
    onPatientAuthenticated();
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);

    // 1. Check server-side clinic Admin login first (supports harshithworkspace09@gmail.com)
    const adminRes = await loginAdminWithPassword(loginEmail, loginPassword);
    if (adminRes.ok && adminRes.token) {
      setSubmitting(false);
      setAdminSession({
        email: adminRes.email ?? loginEmail.trim().toLowerCase(),
        token: adminRes.token,
      });
      onAdminAuthenticated();
      return;
    }

    if (adminRes.needsSetup) {
      setSubmitting(false);
      setAdminBootstrapMode(true);
      setAdminConfirmPassword(loginPassword);
      setSuccessMsg(
        'First-run clinic Admin setup: confirm your chosen password once to lock the admin account and open the dashboard.'
      );
      return;
    }

    if (adminRes.isAdminEmail) {
      setSubmitting(false);
      setErrorMsg(adminRes.error ?? 'Invalid admin password.');
      return;
    }

    // 2. Normal patient Supabase login
    const res = await signInWithPasswordCredentials({
      mode: 'email',
      identifier: loginEmail,
      password: loginPassword,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Authentication failed.');
      return;
    }

    await refreshUserData();
    if (res.data?.isAdminOrStaff) {
      onAdminAuthenticated();
    } else {
      onPatientAuthenticated();
    }
  };

  const handleBootstrapAdmin = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (loginPassword.length < 6) {
      setErrorMsg('Admin password must be at least 6 characters.');
      return;
    }
    if (loginPassword !== adminConfirmPassword) {
      setErrorMsg('Admin passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = await bootstrapAdminPassword(loginEmail, loginPassword);
    setSubmitting(false);

    if (!res.ok || !res.token) {
      setErrorMsg(res.error ?? 'Could not complete admin account setup.');
      return;
    }

    setAdminBootstrapMode(false);
    setAdminSession({
      email: res.email ?? loginEmail.trim().toLowerCase(),
      token: res.token,
    });
    onAdminAuthenticated();
  };

  const handleSendForgotCode = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);
    const res = await sendForgotPasswordCode(forgotEmail);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not send verification code.');
      return;
    }
    const resolvedEmail = res.data?.email ?? forgotEmail.trim();
    setForgotEmail(resolvedEmail);
    setForgotStep('verify-code');
    setSuccessMsg(`Verification code sent to ${resolvedEmail}. Check your inbox.`);
  };

  const handleVerifyForgotCode = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setPendingPasswordSetup(true);
    setSubmitting(true);
    const res = await verifyForgotPasswordCode(forgotEmail, forgotCode);
    setSubmitting(false);
    if (!res.ok) {
      setPendingPasswordSetup(false);
      setErrorMsg(res.error ?? 'Invalid or expired verification code.');
      return;
    }
    setForgotStep('new-password');
    setSuccessMsg('Code verified! Enter your new password to log in.');
  };

  const handleCompleteForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);
    const res = await completePasswordResetAndLogin({
      password: forgotNewPassword,
      confirmPassword: forgotConfirmPassword,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not update password.');
      return;
    }

    setPendingPasswordSetup(false);
    await refreshUserData();
    if (res.data?.isAdminOrStaff) {
      onAdminAuthenticated();
    } else {
      onPatientAuthenticated();
    }
  };

  const handleExitForgotPassword = async () => {
    if (forgotStep === 'new-password') {
      await signOut();
    }
    setShowForgotPassword(false);
    setForgotStep('enter-email');
    setForgotCode('');
    setForgotNewPassword('');
    setForgotConfirmPassword('');
    resetMessages();
  };

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between"
      style={{
        background:
          'linear-gradient(135deg, #F5FCF8 0%, #E7F7EE 48%, #D4F0E0 100%)',
      }}
    >
      {/* Background Sweeping Green Waves matching Modern_Green_Healthcare_Login_UI_51ba334e.png */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M520 0C420 220 340 520 440 900H1440V0H520Z"
          fill="#BDEBD0"
          fillOpacity="0.45"
        />
        <path
          d="M660 0C560 280 510 580 620 900H1440V0H660Z"
          fill="#8FD9AE"
          fillOpacity="0.32"
        />
        <path
          d="M420 520C540 420 680 410 780 520C880 630 830 820 720 900H360C350 760 360 600 420 520Z"
          fill="#22A861"
          fillOpacity="0.45"
        />
      </svg>

      {/* Top-Right Language Switcher */}
      <div className="relative z-20 w-full max-w-[1380px] mx-auto px-5 sm:px-10 pt-5 flex items-center justify-end">
        <div className="relative">
          <button
            type="button"
            onClick={() => setLangDropdownOpen((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-full bg-white/95 border border-[#DCEEE3] shadow-xs flex items-center gap-2 text-sm font-medium text-[#0F1B3D] hover:bg-white cursor-pointer"
            aria-label="Select UI language"
          >
            <Globe className="w-4 h-4 text-[#0B6B3A]" />
            <span>{activeLanguageLabel}</span>
            <ChevronDown className="w-4 h-4 text-slate-500" />
          </button>

          {langDropdownOpen && (
            <div className="absolute right-0 mt-2 w-44 bg-white rounded-2xl shadow-lg border border-[#DCEEE3] py-1.5 z-30">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    onLanguageChange(opt.code);
                    void i18n.changeLanguage(opt.code);
                    setLangDropdownOpen(false);
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center justify-between hover:bg-[#F1F8F4] cursor-pointer ${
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
      </div>

      {/* Main Two-Column Content */}
      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-5 sm:px-10 py-6 lg:py-4 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* LEFT COLUMN: Enlarged Prominent Logo + Headline + Checkmarks + Doctor Graphic + CMS Stats */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6 lg:pr-4">
          <div className="space-y-6">
            <div>
              <MedicareLogo
                variant="light-bg"
                size="lg"
                clinicName={theme.clinicName}
                tagline={theme.tagline}
                logoUrl={theme.logoUrl}
                onClick={() => void handleBrandClick()}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-7 space-y-4">
                <h1 className="text-4xl sm:text-[50px] font-bold tracking-tight leading-[1.08] text-[#0F1B3D]">
                  <span className="block">{loginHero.headlineLine1}</span>
                  <span className="block text-[#0A7A43]">
                    {loginHero.headlineLine2}
                  </span>
                </h1>

                <p className="text-[15px] sm:text-base text-[#0F1B3D]/85 max-w-md leading-relaxed">
                  {loginHero.subtitle}
                </p>

                <ul className="space-y-3 pt-1">
                  {loginHero.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-center gap-3 text-[15px] font-semibold text-[#0F1B3D]"
                    >
                      <span className="w-6 h-6 rounded-full bg-[#0E874B] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="md:col-span-5 hidden sm:flex justify-center md:justify-end">
                <DoctorIllustration />
              </div>
            </div>
          </div>

          {/* Stats Strip: Shown ONLY if real values exist in Admin CMS */}
          {loginHero.stats.length > 0 && (
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-[#DCEEE3] shadow-sm px-6 py-4 grid grid-cols-3 divide-x divide-[#E3EFE8] max-w-xl">
              {loginHero.stats.slice(0, 3).map((stat) => (
                <div key={stat.label} className="px-3 text-center">
                  <p className="text-xl font-bold text-[#0F1B3D] tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Elevated White Auth Card (Sign Up primary, Log In secondary, NO Admin tab) */}
        <div className="lg:col-span-5 flex flex-col items-center lg:items-end">
          <div className="w-full max-w-[465px] bg-white rounded-[28px] border border-[#E5EFE9] shadow-[0_20px_50px_-12px_rgba(11,107,58,0.16)] p-6 sm:p-8">
            <div className="text-center">
              <h2 className="text-[28px] sm:text-[32px] font-bold text-[#0F1B3D] tracking-tight">
                {activeTab === 'signup' ? 'Get Started' : 'Welcome Back!'}
              </h2>
              <p className="text-sm text-[#0F1B3D]/75 mt-1">
                {activeTab === 'signup'
                  ? 'Create or verify your account in seconds'
                  : 'Log in with your email and password to continue'}
              </p>
            </div>

            {/* Restructured 2-Tab Hierarchy: Sign Up (Primary) | Log In */}
            <div
              className="mt-6 grid grid-cols-2 gap-1.5 bg-[#F2F6FA] p-1 rounded-xl"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'signup'}
                onClick={() => void handleTabChange('signup')}
                className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'signup'
                    ? 'bg-[#0B6B3A] text-white shadow-xs border-b-2 border-[#084F2B]'
                    : 'text-[#0F1B3D] hover:bg-white/70'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>Sign Up</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'login'}
                onClick={() => void handleTabChange('login')}
                className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'login'
                    ? 'bg-[#0B6B3A] text-white shadow-xs border-b-2 border-[#084F2B]'
                    : 'text-[#0F1B3D] hover:bg-white/70'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>Log In</span>
              </button>
            </div>

            {/* Real Error / Status Banner */}
            {errorMsg && (
              <div
                role="alert"
                className="mt-4 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700 flex items-start gap-2.5"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="mt-4 rounded-2xl bg-[#ECF8F1] border border-[#BDE5CE] px-4 py-3 text-xs sm:text-sm text-[#085C33]"
              >
                {successMsg}
              </div>
            )}

            {googleOAuthUrl && (
              <div className="mt-4 rounded-2xl bg-[#ECF8F1] border border-[#BDE5CE] px-4 py-3.5 text-xs sm:text-sm text-[#085C33] space-y-3">
                <p className="font-medium">
                  Continue Google Sign-In in a full browser tab (required because Google blocks sign-in inside embedded frames):
                </p>
                <a
                  href={googleOAuthUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] text-white text-xs font-semibold transition-colors"
                >
                  <span>Open Google Sign-In</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <div className="rounded-xl bg-white/85 border border-[#CBEAD7] p-3 space-y-2 text-[11px]">
                  <p className="font-semibold text-[#0F1B3D]">
                    Supabase Dashboard &rarr; Authentication &rarr; URL Configuration
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-600">Site URL: </span>
                      <code className="font-mono text-[#085C33] break-all">{currentOrigin}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('site', currentOrigin)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#CBEAD7] bg-white hover:bg-[#F3FAF6] text-[#0B6B3A] font-semibold cursor-pointer"
                    >
                      {copiedKey === 'site' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'site' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-600">Redirect URL: </span>
                      <code className="font-mono text-[#085C33] break-all">{currentRedirectPattern}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('redirect', currentRedirectPattern)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#CBEAD7] bg-white hover:bg-[#F3FAF6] text-[#0B6B3A] font-semibold cursor-pointer"
                    >
                      {copiedKey === 'redirect' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'redirect' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1 (PRIMARY): SIGN UP — Google + Email OTP + Password Creation (NO Phone OTP option) */}
            {activeTab === 'signup' && (
              <div className="mt-6 space-y-5">
                {emailStep === 'create-password' ? (
                  <form onSubmit={handleCompleteEmailPasswordSignup} className="space-y-3.5">
                    <div className="rounded-xl bg-[#ECF8F1] border border-[#CBEAD7] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#0B6B3A]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">{signupEmail} verified</span>
                    </div>

                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={signupName}
                        onChange={(e) => setSignupName(e.target.value)}
                        placeholder="Full name (optional)"
                        className="w-full h-11 pl-11 pr-4 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                      />
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showSignupPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="Create password (min 8 characters)"
                        className="w-full h-11 pl-11 pr-11 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPassword((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B6B3A] cursor-pointer p-1"
                        aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                      >
                        {showSignupPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showSignupPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={signupConfirmPassword}
                        onChange={(e) => setSignupConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        className="w-full h-11 pl-11 pr-4 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                      />
                    </div>

                    {signupConfirmPassword.length > 0 &&
                      signupPassword !== signupConfirmPassword && (
                        <p className="text-xs text-red-600 px-2">
                          Passwords do not match.
                        </p>
                      )}

                    <label className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={signupConsent}
                        onChange={(e) => setSignupConsent(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#0B6B3A] rounded shrink-0"
                        required
                      />
                      <span>{CONSENT_TEXT}</span>
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>
                        {submitting
                          ? 'Completing Registration...'
                          : 'Complete Sign Up & Go to Dashboard'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <>
                    {/* Sign in with Google — Direct Provider Redirect */}
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleGoogleSignUp}
                      className="w-full h-12 px-5 rounded-full border border-[#DDE7E1] bg-white hover:bg-[#F7FCF9] flex items-center justify-between text-sm font-semibold text-[#0F1B3D] transition-colors cursor-pointer"
                    >
                      <span className="w-5" aria-hidden="true" />
                      <span className="flex items-center gap-3">
                        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                        <span>Sign in with Google</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </button>

                    {/* "or" divider */}
                    <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                      <span className="flex-1 h-px bg-[#E6EEF2]" />
                      <span>or</span>
                      <span className="flex-1 h-px bg-[#E6EEF2]" />
                    </div>

                    {/* Email Registration with Email + Password -> OTP Verification */}
                    {emailStep === 'verify-otp' ? (
                      <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
                        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#0F1B3D]">
                          <Mail className="w-4 h-4 text-[#0B6B3A]" />
                          <span>Verify Email OTP</span>
                        </div>
                        <p className="text-xs text-center text-slate-600">
                          Enter the verification code sent to{' '}
                          <span className="font-semibold text-[#0F1B3D]">
                            {signupEmail}
                          </span>
                        </p>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          required
                          value={emailOtpCode}
                          onChange={(e) =>
                            setEmailOtpCode(e.target.value.replace(/\D/g, ''))
                          }
                          placeholder="Enter OTP"
                          className="w-full h-12 text-center tracking-[0.35em] font-mono text-lg rounded-full border border-[#DDE7E1] text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                        />
                        <label className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed cursor-pointer">
                          <input
                            type="checkbox"
                            checked={signupConsent}
                            onChange={(e) => setSignupConsent(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#0B6B3A] rounded shrink-0"
                            required
                          />
                          <span>{CONSENT_TEXT}</span>
                        </label>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>
                            {submitting
                              ? 'Verifying & Signing Up...'
                              : 'Verify OTP & Sign Up'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <div className="flex items-center justify-between text-xs font-semibold text-[#0B6B3A]">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleSendEmailOtp()}
                            className="hover:underline cursor-pointer"
                          >
                            Resend OTP
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEmailStep('enter-email');
                              setEmailOtpCode('');
                              resetMessages();
                            }}
                            className="hover:underline cursor-pointer"
                          >
                            Change email address
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handleSendEmailOtp} className="space-y-3.5">
                        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#0F1B3D]">
                          <Mail className="w-4 h-4 text-[#0B6B3A]" />
                          <span>Sign Up with Email</span>
                        </div>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            value={signupEmail}
                            onChange={(e) => setSignupEmail(e.target.value)}
                            placeholder="Enter your email address"
                            className="w-full h-12 pl-11 pr-4 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none focus:border-[#0B6B3A]"
                          />
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type={showSignupPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            placeholder="Enter password (min 8 characters)"
                            className="w-full h-12 pl-11 pr-11 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none focus:border-[#0B6B3A]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSignupPassword((v) => !v)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B6B3A] cursor-pointer p-1"
                            aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                          >
                            {showSignupPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        <button
                          type="submit"
                          disabled={submitting || !canSendSignupOtp}
                          className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                        >
                          <span>{submitting ? 'Sending OTP...' : 'Send OTP'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>
            )}

            {/* TAB 2 (SECONDARY): LOG IN — Email + Password ONLY + 3-Step Forgot Password */}
            {activeTab === 'login' && (
              <div className="mt-6 space-y-4">
                {showForgotPassword ? (
                  forgotStep === 'enter-email' ? (
                    <form onSubmit={handleSendForgotCode} className="space-y-4">
                      <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#0F1B3D]">
                        <KeyRound className="w-4 h-4 text-[#0B6B3A]" />
                        <span>Forgot Password</span>
                      </div>
                      <p className="text-xs text-center text-slate-600">
                        Enter your registered email address to receive a verification code.
                      </p>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="Enter your registered email"
                          className="w-full h-12 pl-11 pr-4 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none focus:border-[#0B6B3A]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>
                          {submitting
                            ? 'Sending Code...'
                            : 'Send Verification Code'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExitForgotPassword()}
                        className="w-full text-xs font-semibold text-[#0B6B3A] hover:underline cursor-pointer"
                      >
                        Back to Log In
                      </button>
                    </form>
                  ) : forgotStep === 'verify-code' ? (
                    <form onSubmit={handleVerifyForgotCode} className="space-y-4">
                      <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#0F1B3D]">
                        <Mail className="w-4 h-4 text-[#0B6B3A]" />
                        <span>Verify Code</span>
                      </div>
                      <p className="text-xs text-center text-slate-600">
                        Enter the verification code sent to{' '}
                        <span className="font-semibold text-[#0F1B3D]">
                          {forgotEmail}
                        </span>
                      </p>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={8}
                        required
                        value={forgotCode}
                        onChange={(e) =>
                          setForgotCode(e.target.value.replace(/\D/g, ''))
                        }
                        placeholder="Enter verification code"
                        className="w-full h-12 text-center tracking-[0.35em] font-mono text-lg rounded-full border border-[#DDE7E1] text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>{submitting ? 'Verifying...' : 'Verify Code'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <div className="flex items-center justify-between text-xs font-semibold text-[#0B6B3A]">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleSendForgotCode}
                          className="hover:underline cursor-pointer"
                        >
                          Resend Code
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotStep('enter-email');
                            setForgotCode('');
                            resetMessages();
                          }}
                          className="hover:underline cursor-pointer"
                        >
                          Change email
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleExitForgotPassword()}
                        className="w-full text-xs font-semibold text-slate-500 hover:underline cursor-pointer"
                      >
                        Back to Log In
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleCompleteForgotPassword} className="space-y-3.5">
                      <div className="rounded-xl bg-[#ECF8F1] border border-[#CBEAD7] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#0B6B3A]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span className="truncate">{forgotEmail} verified</span>
                      </div>

                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          type={showForgotPasswordFields ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={forgotNewPassword}
                          onChange={(e) => setForgotNewPassword(e.target.value)}
                          placeholder="Enter new password (min 8 characters)"
                          className="w-full h-11 pl-11 pr-11 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowForgotPasswordFields((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B6B3A] cursor-pointer p-1"
                          aria-label={
                            showForgotPasswordFields ? 'Hide password' : 'Show password'
                          }
                        >
                          {showForgotPasswordFields ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          type={showForgotPasswordFields ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={forgotConfirmPassword}
                          onChange={(e) => setForgotConfirmPassword(e.target.value)}
                          placeholder="Confirm new password"
                          className="w-full h-11 pl-11 pr-4 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                        />
                      </div>

                      {forgotConfirmPassword.length > 0 &&
                        forgotNewPassword !== forgotConfirmPassword && (
                          <p className="text-xs text-red-600 px-2">
                            Passwords do not match.
                          </p>
                        )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>
                          {submitting
                            ? 'Updating Password...'
                            : 'Save New Password & Log In'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleExitForgotPassword()}
                        className="w-full text-xs font-semibold text-[#0B6B3A] hover:underline cursor-pointer"
                      >
                        Cancel &amp; Back to Log In
                      </button>
                    </form>
                  )
                ) : adminBootstrapMode ? (
                  <form onSubmit={handleBootstrapAdmin} className="space-y-4">
                    <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#0F1B3D]">
                      <KeyRound className="w-4 h-4 text-[#0B6B3A]" />
                      <span>First-Run Admin Setup</span>
                    </div>

                    <div className="rounded-xl bg-[#ECF8F1] border border-[#CBEAD7] px-3.5 py-2.5 text-xs text-[#085C33]">
                      Set your clinic admin password once for{' '}
                      <span className="font-bold">{loginEmail}</span>. Once saved, it is hashed and locked on the server.
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Choose admin password (min 6 chars)"
                        className="w-full h-12 pl-11 pr-11 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B6B3A] cursor-pointer p-1"
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={adminConfirmPassword}
                        onChange={(e) => setAdminConfirmPassword(e.target.value)}
                        placeholder="Confirm admin password"
                        className="w-full h-12 pl-11 pr-4 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>
                        {submitting
                          ? 'Securing Admin Account...'
                          : 'Set Admin Password & Open Dashboard'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAdminBootstrapMode(false);
                        resetMessages();
                      }}
                      className="w-full text-xs font-semibold text-slate-500 hover:underline cursor-pointer"
                    >
                      Back to Log In
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handlePasswordLogin} className="space-y-4">
                    <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#0F1B3D]">
                      <Mail className="w-4 h-4 text-[#0B6B3A]" />
                      <span>Login with Email</span>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-600 pl-3">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder="Enter your email address"
                          className="w-full h-12 pl-11 pr-4 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none focus:border-[#0B6B3A]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-600 pl-3">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full h-12 pl-11 pr-11 rounded-full border border-[#DDE7E1] text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none focus:border-[#0B6B3A]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((v) => !v)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B6B3A] cursor-pointer p-1"
                          aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        >
                          {showLoginPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setShowForgotPassword(true);
                          setForgotStep('enter-email');
                          setForgotEmail(loginEmail);
                          setForgotCode('');
                          setForgotNewPassword('');
                          setForgotConfirmPassword('');
                          resetMessages();
                        }}
                        className="text-xs font-semibold text-[#0B6B3A] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-12 rounded-full bg-[#0B6B3A] hover:bg-[#095830] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                    >
                      <span>{submitting ? 'Signing in...' : 'Log In'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Legal Footer inside card */}
            <p className="mt-6 text-center text-xs text-slate-600 leading-relaxed">
              By continuing, you agree to our{' '}
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="text-[#0B6B3A] font-medium underline hover:text-[#084F2B] cursor-pointer"
              >
                Terms of Service
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="text-[#0B6B3A] font-medium underline hover:text-[#084F2B] cursor-pointer"
              >
                Privacy Policy
              </button>
            </p>
          </div>

          {!isSupabaseConfigured && onPreviewGuestShell && (
            <button
              type="button"
              onClick={onPreviewGuestShell}
              className="mt-3 text-xs font-medium text-[#0B6B3A] hover:underline cursor-pointer"
            >
              Preview Patient Dashboard UI Shell (Supabase NEEDS CONFIG)
            </button>
          )}
        </div>
      </div>

      {/* Bottom Dark-Green Curved Wave + Pulse + "Better Care. Healthier Tomorrow." */}
      <footer className="relative z-10 w-full mt-4 overflow-hidden">
        <div
          className="relative px-6 sm:px-12 py-4 sm:py-5 flex items-center gap-4 text-white"
          style={{
            background:
              'linear-gradient(90deg, #065D32 0%, #0E874B 55%, #1CA35A 100%)',
            clipPath: 'polygon(0 18%, 100% 68%, 100% 100%, 0% 100%)',
          }}
        >
          <div className="pt-3 flex items-center gap-3">
            <svg viewBox="0 0 88 32" className="w-16 h-6 shrink-0" fill="none" aria-hidden="true">
              <path
                d="M2 18H22L28 6L35 28L42 12L48 18H84"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-base sm:text-xl italic font-medium tracking-wide text-white/95">
              {loginHero.footerTagline}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

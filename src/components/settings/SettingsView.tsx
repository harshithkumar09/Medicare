import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import type {
  AppointmentRecord,
  ConsentRecord,
  HealthRecord,
  Profile,
  SupportedLanguage,
} from '../../types/database';

interface SettingsViewProps {
  userId: string | null;
  userEmail: string | null;
  profile: Profile | null;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  consents: ConsentRecord[];
  appointments: AppointmentRecord[];
  healthRecords: HealthRecord[];
  loadingConsents: boolean;
  onRefreshUserData: () => Promise<void>;
  onRefreshConsents: () => Promise<void>;
}

const LANGUAGE_OPTIONS: Array<{ code: SupportedLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
  { code: 'ml', label: 'മലയാളം (Malayalam)' },
  { code: 'tulu', label: 'ತುಳು (Tulu)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

const CONSENT_PURPOSES: Array<{
  purpose: ConsentRecord['purpose'];
  title: string;
  description: string;
}> = [
  {
    purpose: 'account_registration',
    title: 'Account & Profile Processing',
    description:
      'Storing your name, phone number, email, and preferred language for portal access.',
  },
  {
    purpose: 'appointment_booking',
    title: 'Appointment Booking & Clinical Scheduling',
    description:
      'Sharing booking details with your selected doctor and clinic front desk.',
  },
  {
    purpose: 'voice_transcription',
    title: 'Multilingual Voice & AI Chat Assistance',
    description:
      'Processing voice/text booking queries to extract speciality, doctor, and preferred slot.',
  },
  {
    purpose: 'notifications',
    title: 'Appointment Reminders & Updates',
    description:
      'Sending booking confirmations, reminders, and clinic schedule updates.',
  },
];

export function SettingsView({
  userId,
  userEmail,
  profile,
  language,
  onLanguageChange,
  consents,
  appointments,
  healthRecords,
  loadingConsents,
  onRefreshUserData,
  onRefreshConsents,
}: SettingsViewProps) {
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(
    profile?.preferred_language ?? language
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [togglingPurpose, setTogglingPurpose] = useState<string | null>(null);
  const [consentStatus, setConsentStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [deletionRequested, setDeletionRequested] = useState(false);
  const [requestingDeletion, setRequestingDeletion] = useState(false);
  const [deletionMessage, setDeletionMessage] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
    if (profile?.preferred_language) {
      setPreferredLanguage(profile.preferred_language);
    }
  }, [profile]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);

    if (!isSupabaseConfigured || !supabase) {
      setProfileStatus({
        type: 'error',
        message: 'NEEDS CONFIG — Connect Supabase credentials to save profile settings.',
      });
      return;
    }

    if (!userId) {
      setProfileStatus({
        type: 'error',
        message: 'Please sign in to save your profile changes.',
      });
      return;
    }

    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: userId,
            full_name: fullName.trim() || null,
            phone: phone.trim() || null,
            preferred_language: preferredLanguage,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

      if (error) {
        setProfileStatus({ type: 'error', message: error.message });
      } else {
        onLanguageChange(preferredLanguage);
        await onRefreshUserData();
        setProfileStatus({
          type: 'success',
          message: 'Profile and language preferences saved.',
        });
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleConsent = async (
    purpose: ConsentRecord['purpose'],
    currentlyGranted: boolean,
    existingRow?: ConsentRecord
  ) => {
    setConsentStatus(null);
    if (!isSupabaseConfigured || !supabase || !userId) {
      setConsentStatus({
        type: 'error',
        message: !isSupabaseConfigured
          ? 'NEEDS CONFIG — Supabase credentials required to update DPDP consent records.'
          : 'Please sign in to manage your privacy consents.',
      });
      return;
    }

    setTogglingPurpose(purpose);
    try {
      const nextGranted = !currentlyGranted;
      if (existingRow) {
        const { error } = await supabase
          .from('consent_records')
          .update({
            granted: nextGranted,
            withdrawn_at: nextGranted ? null : new Date().toISOString(),
          })
          .eq('id', existingRow.id)
          .eq('user_id', userId);

        if (error) {
          setConsentStatus({ type: 'error', message: error.message });
          return;
        }
      } else {
        const meta = CONSENT_PURPOSES.find((p) => p.purpose === purpose);
        const { error } = await supabase.from('consent_records').insert({
          user_id: userId,
          patient_phone: phone.trim() || null,
          purpose,
          granted: nextGranted,
          policy_version: '2025.1',
          consent_text: meta?.description ?? purpose,
          granted_at: new Date().toISOString(),
          withdrawn_at: nextGranted ? null : new Date().toISOString(),
        });

        if (error) {
          setConsentStatus({ type: 'error', message: error.message });
          return;
        }
      }

      await onRefreshConsents();
      setConsentStatus({
        type: 'success',
        message: nextGranted
          ? 'Consent granted and recorded.'
          : 'Consent withdrawn and timestamped under DPDP Act 2023.',
      });
    } finally {
      setTogglingPurpose(null);
    }
  };

  const handleExportData = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      framework: 'DPDP Act 2023 Data Portability Export',
      account: {
        id: userId,
        email: userEmail,
        profile,
      },
      consents,
      appointments,
      healthRecords,
    };

    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `medicare-dpdp-export-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRequestAccountDeletion = async () => {
    setDeletionMessage(null);
    if (!isSupabaseConfigured || !supabase || !userId) {
      setDeletionMessage(
        !isSupabaseConfigured
          ? 'NEEDS CONFIG — Connect Supabase to submit an account deletion request.'
          : 'Please sign in to submit an account deletion request.'
      );
      return;
    }

    setRequestingDeletion(true);
    try {
      const contactInfo = phone.trim() || userEmail || userId;
      const { error } = await supabase.from('handoff_requests').insert({
        user_id: userId,
        contact_info: contactInfo,
        language: preferredLanguage,
        summary:
          'DPDP Act 2023 Data Erasure / Account Deletion Request submitted from Patient Settings.',
        status: 'open',
      });

      if (error) {
        setDeletionMessage(error.message);
      } else {
        setDeletionRequested(true);
        setDeletionMessage(
          'Your DPDP data erasure request has been queued for clinic Data Protection review.'
        );
      }
    } finally {
      setRequestingDeletion(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile & Language Preferences */}
        <section
          className="bg-white rounded-[20px] border border-[#E5EFE9] p-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center">
              <UserRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F1B3D]">Profile &amp; Language</h2>
              <p className="text-xs text-slate-500">
                Keep your contact details and preferred clinic language up to date
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#DCE8E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={userEmail ?? profile?.email ?? ''}
                disabled
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#E5EFE9] bg-[#F6FAF7] text-sm text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Phone Number (for OTP &amp; clinic reminders)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#DCE8E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#0B6B3A]" />
                Preferred Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as SupportedLanguage)
                }
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#DCE8E1] text-sm text-[#0F1B3D] bg-white focus:outline-none focus:border-[#0B6B3A]"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {profileStatus && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-medium ${
                  profileStatus.type === 'success'
                    ? 'bg-[#E6F6EC] text-[#0B6B3A] border border-[#CFEAD9]'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                {profileStatus.message}
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </section>

        {/* DPDP Privacy Consents & Data Controls */}
        <section
          className="bg-white rounded-[20px] border border-[#E5EFE9] p-6 flex flex-col justify-between gap-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F1B3D]">
                  Privacy &amp; DPDP Consents
                </h2>
                <p className="text-xs text-slate-500">
                  Designed with DPDP Act 2023 principles — grant or withdraw consent anytime
                </p>
              </div>
            </div>

            {consentStatus && (
              <div
                className={`mb-4 rounded-xl px-4 py-2.5 text-xs font-medium ${
                  consentStatus.type === 'success'
                    ? 'bg-[#E6F6EC] text-[#0B6B3A] border border-[#CFEAD9]'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                {consentStatus.message}
              </div>
            )}

            {loadingConsents ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {CONSENT_PURPOSES.map((item) => {
                  const latestRecord = consents.find((c) => c.purpose === item.purpose);
                  const isGranted = latestRecord ? latestRecord.granted : false;
                  const busy = togglingPurpose === item.purpose;

                  return (
                    <div
                      key={item.purpose}
                      className="rounded-xl border border-[#E5EFE9] bg-[#F8FCF9] p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-[#0F1B3D]">
                            {item.title}
                          </p>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              isGranted
                                ? 'bg-[#E6F6EC] text-[#0B6B3A]'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isGranted ? 'Granted' : latestRecord ? 'Withdrawn' : 'Not set'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleToggleConsent(item.purpose, isGranted, latestRecord)
                        }
                        className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                          isGranted
                            ? 'bg-white border-red-200 text-red-700 hover:bg-red-50'
                            : 'bg-[#0B6B3A] border-[#0B6B3A] text-white hover:bg-[#08552E]'
                        }`}
                      >
                        {busy ? 'Updating...' : isGranted ? 'Withdraw' : 'Grant'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Data Export & Erasure */}
          <div className="pt-4 border-t border-[#E5EFE9] space-y-3">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportData}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#DCE8E1] bg-white hover:bg-[#F3FAF6] text-[#0F1B3D] text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#0B6B3A]" />
                Export My Data (JSON)
              </button>

              <button
                type="button"
                disabled={requestingDeletion || deletionRequested}
                onClick={handleRequestAccountDeletion}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {deletionRequested ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                {deletionRequested
                  ? 'Erasure Request Submitted'
                  : requestingDeletion
                    ? 'Submitting...'
                    : 'Request Account Deletion'}
              </button>
            </div>

            {deletionMessage && (
              <p className="text-xs text-slate-600 bg-[#F8FCF9] border border-[#E5EFE9] rounded-xl px-3.5 py-2.5">
                {deletionMessage}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

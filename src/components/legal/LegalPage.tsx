import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { MedicareLogo } from '../brand/MedicareLogo';

interface LegalPageProps {
  doc: 'terms' | 'privacy';
  clinicName: string;
  onBack: () => void;
}

export function LegalPage({ doc, clinicName, onBack }: LegalPageProps) {
  const isPrivacy = doc === 'privacy';

  return (
    <div className="min-h-screen bg-[#F4FAF6] text-[#0F1B3D] py-8 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <MedicareLogo variant="light-bg" clinicName={clinicName} />
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white border border-[#DCEEE3] text-sm font-semibold text-[#0B6B3A] hover:bg-[#ECF8F1] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>

        <article className="bg-white rounded-[24px] border border-[#E2EFE7] p-6 sm:p-10 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#085C33]">
                {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
              </h1>
              <p className="text-xs text-slate-500">
                Policy Version 2025.1 · Designed with DPDP Act 2023 principles (requires legal review)
              </p>
            </div>
          </div>

          {isPrivacy ? (
            <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
              <section className="space-y-1.5">
                <h2 className="font-bold text-[#0F1B3D]">1. Purpose &amp; Data Minimization</h2>
                <p>
                  {clinicName} collects only the information necessary to authenticate your account, hold and confirm clinic appointments, verify mobile numbers via OTP, and issue booking notifications.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="font-bold text-[#0F1B3D]">2. Explicit Consent &amp; Voice Processing</h2>
                <p>
                  Appointment booking consent and voice transcription consent are captured separately. Audio recordings used for speech-to-text transcription are deleted immediately after processing.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="font-bold text-[#0F1B3D]">3. Rights &amp; Auditability</h2>
                <p>
                  You may withdraw consent, export your records, or request account deletion from Settings. Security-sensitive events are audit-logged without storing passwords, OTPs, payment secrets, or raw audio.
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
              <section className="space-y-1.5">
                <h2 className="font-bold text-[#0F1B3D]">1. Scheduling Scope Only</h2>
                <p>
                  {clinicName} and its AI Appointment Assistant assist exclusively with appointment scheduling, doctor discovery, clinic FAQs, and booking management. The platform does not provide medical diagnosis, prescriptions, or clinical advice.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="font-bold text-[#0F1B3D]">2. Slot Holds &amp; Confirmation</h2>
                <p>
                  Selected time slots are temporarily held for 5 minutes during verification and payment. An appointment is confirmed only after server-side payment verification.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="font-bold text-[#0F1B3D]">3. Cancellations &amp; Emergencies</h2>
                <p>
                  Rescheduling and refunds follow the clinic&apos;s published cancellation policy. For any medical emergency, contact emergency services (112) or visit the nearest hospital immediately.
                </p>
              </section>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}

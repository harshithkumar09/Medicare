import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Headset,
  HelpCircle,
  Search,
  Send,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import type { FaqItem, SupportedLanguage } from '../../types/database';

interface HelpSupportViewProps {
  faqs: FaqItem[];
  loading: boolean;
  error: string | null;
  needsConfig?: boolean;
  userId: string | null;
  defaultContact: string;
  language: SupportedLanguage;
}

export function HelpSupportView({
  faqs,
  loading,
  error,
  needsConfig,
  userId,
  defaultContact,
  language,
}: HelpSupportViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [contactInfo, setContactInfo] = useState(defaultContact);
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [handoffStatus, setHandoffStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [faqs, searchQuery]);

  const handleSubmitHandoff = async (e: FormEvent) => {
    e.preventDefault();
    setHandoffStatus(null);

    if (!isSupabaseConfigured || !supabase) {
      setHandoffStatus({
        type: 'error',
        message: 'NEEDS CONFIG — Connect Supabase to send requests to clinic staff.',
      });
      return;
    }

    if (!userId) {
      setHandoffStatus({
        type: 'error',
        message: 'Please sign in to submit a clinic staff support request.',
      });
      return;
    }

    if (!contactInfo.trim() || !summary.trim()) {
      setHandoffStatus({
        type: 'error',
        message: 'Please enter both your contact detail and how we can help.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error: insertError } = await supabase.from('handoff_requests').insert({
        user_id: userId,
        contact_info: contactInfo.trim(),
        language,
        summary: summary.trim(),
        status: 'open',
      });

      if (insertError) {
        setHandoffStatus({ type: 'error', message: insertError.message });
      } else {
        setSummary('');
        setHandoffStatus({
          type: 'success',
          message:
            'Request sent to our clinic front desk. A coordinator will follow up with you shortly.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Searchable FAQs */}
      <section
        className="lg:col-span-7 bg-white rounded-[20px] border border-[#E5EFE9] p-6 space-y-5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F1B3D]">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-slate-500">
              Answers on appointments, multilingual voice booking, and clinic policies
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search FAQs..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-full border border-[#DCE8E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
          />
        </div>

        {needsConfig ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
            <strong>NEEDS CONFIG</strong> — Connect Supabase and run migration{' '}
            <code className="font-mono">003_doctors_services_appointments.sql</code> to
            load clinic FAQs.
          </div>
        ) : error ? (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        ) : loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredFaqs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DCE8E1] p-6 text-center text-sm text-slate-500">
            {faqs.length === 0
              ? 'No FAQs have been published by the clinic yet.'
              : 'No FAQs matched your search.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredFaqs.map((faq) => {
              const isOpen = expandedId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-xl border border-[#E5EFE9] bg-[#F8FCF9] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#EFF8F2] transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0B6B3A]">
                        {faq.category}
                      </span>
                      <p className="text-sm font-semibold text-[#0F1B3D]">
                        {faq.question}
                      </p>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-sm text-slate-600 leading-relaxed border-t border-[#E5EFE9] bg-white">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Human Staff Handoff Form */}
      <section
        className="lg:col-span-5 bg-white rounded-[20px] border border-[#E5EFE9] p-6 space-y-5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center">
            <Headset className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F1B3D]">Contact Clinic Staff</h2>
            <p className="text-xs text-slate-500">
              Need help with scheduling, payments, or records? Message our front desk.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitHandoff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Phone Number or Email
            </label>
            <input
              type="text"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="+91 98XXXXXXXX or email"
              required
              className="w-full min-h-[44px] px-4 rounded-xl border border-[#DCE8E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              How can we help?
            </label>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe your question, preferred doctor, or appointment code..."
              required
              className="w-full px-4 py-3 rounded-xl border border-[#DCE8E1] text-sm text-[#0F1B3D] focus:outline-none focus:border-[#0B6B3A] resize-y"
            />
          </div>

          {handoffStatus && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium flex items-start gap-2 ${
                handoffStatus.type === 'success'
                  ? 'bg-[#E6F6EC] text-[#0B6B3A] border border-[#CFEAD9]'
                  : 'bg-amber-50 text-amber-900 border border-amber-200'
              }`}
            >
              {handoffStatus.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{handoffStatus.message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#0B6B3A] hover:bg-[#08552E] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Sending Request...' : 'Send to Clinic Desk'}
          </button>
        </form>
      </section>
    </div>
  );
}

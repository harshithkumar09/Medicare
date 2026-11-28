import type { ReactNode } from 'react';

export type HeroIllustrationType =
  | 'dashboard'
  | 'doctors'
  | 'services'
  | 'booking'
  | 'payment'
  | 'confirmation'
  | 'appointments'
  | 'records'
  | 'assistant'
  | 'settings'
  | 'help';

interface HeroBannerProps {
  title: string;
  subtitle: string;
  illustration: HeroIllustrationType;
  action?: ReactNode;
}

function BannerIllustration({ type }: { type: HeroIllustrationType }) {
  switch (type) {
    case 'doctors':
      return (
        <div className="flex items-center gap-4 pr-2" aria-hidden="true">
          <svg viewBox="0 0 88 88" className="w-16 h-16 sm:w-20 sm:h-20 text-[#0B6B3A]" fill="none">
            <path
              d="M24 14V34C24 45.0457 32.9543 54 44 54C55.0457 54 64 45.0457 64 34V14"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="24" cy="14" r="4" fill="currentColor" />
            <circle cx="64" cy="14" r="4" fill="currentColor" />
            <path
              d="M44 54V66C44 72.6274 49.3726 78 56 78C62.6274 78 68 72.6274 68 66V56"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="68" cy="50" r="8" fill="#16964B" fillOpacity="0.22" stroke="currentColor" strokeWidth="4" />
          </svg>
          <svg viewBox="0 0 88 80" className="w-16 h-16 sm:w-20 sm:h-20" fill="none">
            <path
              d="M44 74C44 74 8 52 8 26.5C8 14.6 17.4 5 29 5C35.8 5 41.8 8.4 44 13.4C46.2 8.4 52.2 5 59 5C70.6 5 80 14.6 80 26.5C80 52 44 74 44 74Z"
              fill="#0E9F56"
            />
            <path
              d="M15 37H29L35 23L42 50L49 31L54 37H73"
              stroke="#FFFFFF"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case 'services':
      return (
        <div className="flex items-center gap-5 pr-2" aria-hidden="true">
          <svg viewBox="0 0 88 80" className="w-16 h-16 sm:w-20 sm:h-20" fill="none">
            <path
              d="M44 74C44 74 8 52 8 26.5C8 14.6 17.4 5 29 5C35.8 5 41.8 8.4 44 13.4C46.2 8.4 52.2 5 59 5C70.6 5 80 14.6 80 26.5C80 52 44 74 44 74Z"
              stroke="#0B7A43"
              strokeWidth="4.5"
              fill="#FFFFFF"
              fillOpacity="0.45"
            />
            <path
              d="M16 38H29L35 24L42 50L49 32L54 38H72"
              stroke="#0B7A43"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <svg viewBox="0 0 80 80" className="hidden sm:block w-16 h-16 text-[#0B6B3A]" fill="none">
            <rect x="14" y="24" width="52" height="42" rx="10" fill="#FFFFFF" fillOpacity="0.55" stroke="currentColor" strokeWidth="4" />
            <path d="M30 24V18C30 14.6863 32.6863 12 36 12H44C47.3137 12 50 14.6863 50 18V24" stroke="currentColor" strokeWidth="4" />
            <path d="M40 36V54M31 45H49" stroke="#16964B" strokeWidth="4.5" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'payment':
      return (
        <div className="pr-2" aria-hidden="true">
          <svg viewBox="0 0 88 92" className="w-16 h-16 sm:w-20 sm:h-20" fill="none">
            <path
              d="M44 6L76 19V44C76 64.5 62.3 81.5 44 87C25.7 81.5 12 64.5 12 44V19L44 6Z"
              fill="#16964B"
              fillOpacity="0.16"
              stroke="#0B6B3A"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <rect x="30" y="42" width="28" height="22" rx="5" fill="#0B6B3A" />
            <path
              d="M36 42V35C36 30.5817 39.5817 27 44 27C48.4183 27 52 30.5817 52 35V42"
              stroke="#0B6B3A"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="44" cy="53" r="3" fill="#FFFFFF" />
          </svg>
        </div>
      );

    case 'booking':
    case 'appointments':
      return (
        <div className="pr-2" aria-hidden="true">
          <svg viewBox="0 0 96 88" className="w-16 h-16 sm:w-22 sm:h-20" fill="none">
            <rect x="10" y="16" width="60" height="54" rx="10" fill="#FFFFFF" fillOpacity="0.65" stroke="#0B7A43" strokeWidth="4.5" />
            <path d="M10 32H70" stroke="#0B7A43" strokeWidth="4.5" />
            <path d="M26 8V22M54 8V22" stroke="#0B7A43" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="26" cy="44" r="3.5" fill="#0B7A43" />
            <circle cx="40" cy="44" r="3.5" fill="#0B7A43" />
            <circle cx="54" cy="44" r="3.5" fill="#0B7A43" />
            <circle cx="26" cy="57" r="3.5" fill="#0B7A43" />
            <circle cx="40" cy="57" r="3.5" fill="#0B7A43" />
            <circle cx="68" cy="64" r="18" fill="#E6F6EC" stroke="#0B7A43" strokeWidth="4.5" />
            <path d="M68 55V65L75 69" stroke="#0B7A43" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );

    case 'assistant':
      return (
        <div className="pr-2" aria-hidden="true">
          <svg viewBox="0 0 88 88" className="w-16 h-16 sm:w-20 sm:h-20" fill="none">
            <rect x="18" y="24" width="52" height="42" rx="16" fill="#0B6B3A" />
            <path d="M44 12V24" stroke="#0B6B3A" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="44" cy="10" r="4.5" fill="#16964B" />
            <circle cx="34" cy="43" r="4.5" fill="#DDF7E8" />
            <circle cx="54" cy="43" r="4.5" fill="#DDF7E8" />
            <path d="M35 55C37.5 57.5 50.5 57.5 53 55" stroke="#DDF7E8" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'records':
      return (
        <div className="pr-2" aria-hidden="true">
          <svg viewBox="0 0 88 88" className="w-16 h-16 sm:w-20 sm:h-20" fill="none">
            <rect x="20" y="14" width="48" height="62" rx="10" fill="#FFFFFF" fillOpacity="0.65" stroke="#0B6B3A" strokeWidth="4.5" />
            <path d="M32 14C32 10.6863 34.6863 8 38 8H50C53.3137 8 56 10.6863 56 14V18H32V14Z" fill="#0B6B3A" />
            <path d="M32 34H56M32 46H56M32 58H46" stroke="#16964B" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'confirmation':
      return (
        <div className="flex flex-col items-center text-center py-2" aria-hidden="true">
          <div className="relative w-16 h-16 rounded-full bg-[#16964B] text-white flex items-center justify-center shadow-md">
            <svg viewBox="0 0 36 36" className="w-9 h-9" fill="none">
              <path
                d="M9 18.5L15 24.5L27 12"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      );

    case 'settings':
    case 'help':
      return (
        <div className="pr-2" aria-hidden="true">
          <svg viewBox="0 0 96 80" className="w-16 h-16 sm:w-22 sm:h-20" fill="none">
            <circle cx="48" cy="40" r="32" fill="#16964B" fillOpacity="0.16" />
            <path
              d="M20 42H33L39 26L46 54L53 34L58 42H76"
              stroke="#0B6B3A"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case 'dashboard':
    default:
      return (
        <div className="flex items-center gap-5 pr-2" aria-hidden="true">
          <svg viewBox="0 0 96 86" className="w-20 h-18 sm:w-24 sm:h-22" fill="none">
            <path
              d="M48 80C48 80 8 56 8 28.5C8 15.5 18.2 5 31 5C38.4 5 44.8 8.6 48 14C51.2 8.6 57.6 5 65 5C77.8 5 88 15.5 88 28.5C88 56 48 80 48 80Z"
              fill="#0E9F56"
            />
            <path
              d="M17 40H31L37.5 24L45 55L52.5 33L58 40H79"
              stroke="#FFFFFF"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
  }
}

export function HeroBanner({ title, subtitle, illustration, action }: HeroBannerProps) {
  const isCentered = illustration === 'confirmation';

  return (
    <section
      className={`relative overflow-hidden rounded-[22px] px-6 py-6 sm:px-9 sm:py-7 border border-[#D4EEDF] ${
        isCentered
          ? 'flex flex-col items-center text-center'
          : 'flex items-center justify-between gap-4'
      }`}
      style={{
        background:
          'linear-gradient(120deg, var(--color-banner-start) 0%, var(--color-banner-mid) 55%, var(--color-banner-end) 100%)',
      }}
    >
      {/* Subtle organic wave + bottom-right leaf decoration matching screenshots */}
      <svg
        className="pointer-events-none absolute right-0 top-0 h-full w-1/2 opacity-45"
        viewBox="0 0 400 160"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M120 0C180 65 260 35 400 110V0H120Z" fill="#B6E6CA" />
        <path d="M210 160C260 95 330 120 400 50V160H210Z" fill="#9EDCB8" />
      </svg>
      <svg
        viewBox="0 0 80 60"
        className="pointer-events-none absolute bottom-0 right-2 w-16 h-12 opacity-60"
        fill="none"
        aria-hidden="true"
      >
        <path d="M74 60C54 60 38 46 36 22C58 22 72 38 74 60Z" fill="#22C55E" fillOpacity="0.45" />
        <path d="M52 60C42 46 44 28 60 12C72 26 70 46 52 60Z" fill="#4ADE80" fillOpacity="0.4" />
      </svg>

      {isCentered && (
        <div className="relative z-10 mb-2">
          <BannerIllustration type="confirmation" />
        </div>
      )}

      <div className={`relative z-10 min-w-0 ${isCentered ? 'max-w-xl' : 'max-w-2xl'}`}>
        <h1 className="text-2xl sm:text-[34px] font-bold tracking-tight text-[#075E33] leading-[1.15]">
          {title}
        </h1>
        <p className="mt-2 text-sm sm:text-[16px] text-[#0F1B3D]/85 leading-relaxed">
          {subtitle}
        </p>
        {action && <div className="mt-4">{action}</div>}
      </div>

      {!isCentered && (
        <div className="relative z-10 hidden sm:flex items-center shrink-0">
          <BannerIllustration type={illustration} />
        </div>
      )}
    </section>
  );
}

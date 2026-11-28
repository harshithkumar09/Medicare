interface MedicareLogoProps {
  variant?: 'dark-bg' | 'light-bg';
  size?: 'sm' | 'lg';
  clinicName?: string;
  tagline?: string;
  logoUrl?: string | null;
  badge?: string;
  compact?: boolean;
  onClick?: () => void;
}

export function MedicareLogo({
  variant = 'dark-bg',
  size = 'sm',
  clinicName = 'MEDICARE',
  tagline = 'AI Appointment Care',
  logoUrl = null,
  badge,
  compact = false,
  onClick,
}: MedicareLogoProps) {
  const isDarkBg = variant === 'dark-bg';
  const isLarge = size === 'lg';

  const content = (
    <div className={`flex items-center select-none ${isLarge ? 'gap-4' : 'gap-3'}`}>
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={clinicName}
          referrerPolicy="no-referrer"
          className={`${
            isLarge ? 'w-16 h-16 rounded-2xl p-1.5' : 'w-10 h-10 rounded-xl p-1'
          } object-contain bg-white/95 shrink-0 shadow-sm`}
        />
      ) : (
        <div
          className={`relative shrink-0 flex items-center justify-center ${
            isLarge ? 'w-16 h-16' : 'w-10 h-10'
          }`}
        >
          <svg
            viewBox="0 0 48 44"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`${isLarge ? 'w-16 h-16' : 'w-10 h-10'} drop-shadow-sm`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={`medicare-heart-${variant}-${size}`}
                x1="6"
                y1="4"
                x2="42"
                y2="40"
                gradientUnits="userSpaceOnUse"
              >
                <stop
                  offset="0%"
                  stopColor={isDarkBg ? '#DDF7E8' : '#1BB96A'}
                />
                <stop
                  offset="100%"
                  stopColor={isDarkBg ? '#73DA9F' : '#0B6B3A'}
                />
              </linearGradient>
            </defs>
            <path
              d="M24 41.5C24 41.5 4 29.2 4 14.8C4 8.2 9.2 3 15.6 3C19.4 3 22.6 4.9 24 7.7C25.4 4.9 28.6 3 32.4 3C38.8 3 44 8.2 44 14.8C44 29.2 24 41.5 24 41.5Z"
              fill={`url(#medicare-heart-${variant}-${size})`}
            />
            <path
              d="M8.5 21H15.5L18.8 14L22.6 28L26.2 17.5L28.8 21H39.5"
              stroke={isDarkBg ? '#075930' : '#FFFFFF'}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {!compact && (
        <div className="min-w-0 text-left">
          <div className="flex items-center gap-2">
            <span
              className={`${
                isLarge ? 'text-[30px] sm:text-[34px]' : 'text-[19px]'
              } font-bold tracking-tight leading-none whitespace-nowrap ${
                isDarkBg ? 'text-white' : 'text-[#0B6B3A]'
              }`}
            >
              {clinicName}
            </span>
            {badge && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase rounded bg-white/20 text-white">
                {badge}
              </span>
            )}
          </div>
          <p
            className={`${
              isLarge ? 'text-sm sm:text-[15px] mt-1.5' : 'text-[11px] mt-1'
            } font-medium leading-none whitespace-nowrap ${
              isDarkBg ? 'text-emerald-100/90' : 'text-[#0F1B3D]/80'
            }`}
          >
            {tagline}
          </p>
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="text-left cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-[#0B6B3A] transition-transform active:scale-[0.99]"
      >
        {content}
      </button>
    );
  }

  return content;
}

interface DoctorAvatarProps {
  name: string;
  className?: string;
}

const AVATAR_STYLES = [
  {
    bgFrom: '#EAF3F8',
    bgTo: '#DCEEE5',
    tie: '#1D4ED8',
    shirt: '#FFFFFF',
    skin: '#ECC19C',
    skinShadow: '#DBA57C',
    hair: '#1E2430',
    glasses: true,
    beard: true,
  },
  {
    bgFrom: '#EEF6F1',
    bgTo: '#DCEEE5',
    tie: '#0B6B3A',
    shirt: '#0B6B3A',
    skin: '#F0C5A2',
    skinShadow: '#DEA880',
    hair: '#1A1F2B',
    glasses: false,
    beard: false,
  },
  {
    bgFrom: '#ECF4F9',
    bgTo: '#E1EFE8',
    tie: '#0F62FE',
    shirt: '#FFFFFF',
    skin: '#E7B690',
    skinShadow: '#D59C73',
    hair: '#181D27',
    glasses: false,
    beard: true,
  },
];

export function DoctorAvatar({ name, className = 'w-24 h-28' }: DoctorAvatarProps) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }

  const isFemaleHint =
    /priya|meera|kavitha|ananya|divya|sneha|asha|lakshmi|neha|pooja/i.test(name);
  const style = isFemaleHint
    ? AVATAR_STYLES[1]
    : name.toLowerCase().includes('rahul')
      ? AVATAR_STYLES[0]
      : AVATAR_STYLES[hash % 2 === 0 ? 2 : 0];

  const gradId = `doc-bg-${hash}`;

  return (
    <div
      className={`${className} rounded-2xl overflow-hidden flex items-end justify-center shrink-0 border border-[#E6F0EA]`}
      style={{
        background: `linear-gradient(160deg, ${style.bgFrom} 0%, ${style.bgTo} 100%)`,
      }}
      aria-label={name}
    >
      <svg viewBox="0 0 96 112" className="w-full h-full" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={style.bgFrom} />
            <stop offset="100%" stopColor={style.bgTo} />
          </linearGradient>
        </defs>
        <rect width="96" height="112" fill={`url(#${gradId})`} />

        {/* Soft halo behind head */}
        <circle cx="48" cy="42" r="31" fill="#FFFFFF" fillOpacity="0.45" />

        {/* Long hair back for female doctors */}
        {isFemaleHint && (
          <path
            d="M27 39C27 23 36 14 48 14C60 14 69 23 69 39V63C69 68 64 71 60 71H36C32 71 27 68 27 63V39Z"
            fill={style.hair}
          />
        )}

        {/* White coat shoulders */}
        <path
          d="M11 112C11 86 27 72 48 72C69 72 85 86 85 112H11Z"
          fill="#FFFFFF"
        />
        {/* Coat subtle shading */}
        <path
          d="M11 112C11 94 21 80 34 75L42 112H11Z"
          fill="#F1F5F9"
        />
        <path
          d="M85 112C85 94 75 80 62 75L54 112H85Z"
          fill="#F1F5F9"
        />

        {/* Shirt / scrub V-neck */}
        <path d="M37 72L48 97L59 72H37Z" fill={style.shirt} />

        {/* Tie for male doctors */}
        {!isFemaleHint && (
          <path d="M46 76H50L51.5 96L48 103L44.5 96L46 76Z" fill={style.tie} />
        )}

        {/* Coat lapels */}
        <path d="M35 72L45 97L31 92L35 72Z" fill="#E2E8F0" />
        <path d="M61 72L51 97L65 92L61 72Z" fill="#E2E8F0" />

        {/* Neck */}
        <rect x="41" y="57" width="14" height="19" rx="7" fill={style.skinShadow} />

        {/* Ears */}
        <ellipse cx="30.5" cy="43" rx="3" ry="5" fill={style.skinShadow} />
        <ellipse cx="65.5" cy="43" rx="3" ry="5" fill={style.skinShadow} />

        {/* Head */}
        <ellipse cx="48" cy="41" rx="17" ry="20.5" fill={style.skin} />

        {/* Beard trim for male doctors */}
        {!isFemaleHint && style.beard && (
          <path
            d="M32 45C32 56 39 62 48 62C57 62 64 56 64 45C62 51 56 54 48 54C40 54 34 51 32 45Z"
            fill={style.hair}
            fillOpacity="0.45"
          />
        )}

        {/* Hair front */}
        <path
          d={
            isFemaleHint
              ? 'M31 38C31 24 38 16 48 16C58 16 65 24 65 38C60 30 53 28 48 28C41 28 35 31 31 38Z'
              : 'M30.5 36C30.5 22 37.5 14 48 14C58.5 14 65.5 22 65.5 36C62 28 55 24 47 24C39 24 33 29 30.5 36Z'
          }
          fill={style.hair}
        />

        {/* Eyes */}
        <circle cx="41.5" cy="41" r="1.7" fill="#0F1B3D" />
        <circle cx="54.5" cy="41" r="1.7" fill="#0F1B3D" />

        {/* Glasses */}
        {style.glasses && (
          <g stroke="#1E293B" strokeWidth="1.5">
            <rect x="35.5" y="37" width="11" height="8" rx="3" fill="none" />
            <rect x="49.5" y="37" width="11" height="8" rx="3" fill="none" />
            <line x1="46.5" y1="40.5" x2="49.5" y2="40.5" />
          </g>
        )}

        {/* Warm smile */}
        <path
          d="M42.5 50.5C45.5 53.5 50.5 53.5 53.5 50.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Stethoscope */}
        <path
          d="M34 74C29 85 32 98 42 103M62 74C67 85 64 98 54 103"
          stroke="#1E293B"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="63" cy="96" r="4.2" fill="#CBD5E1" stroke="#1E293B" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

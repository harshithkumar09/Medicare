export function DoctorIllustration() {
  return (
    <div className="relative flex items-end justify-center select-none pointer-events-none">
      {/* Soft circular clinic halo behind doctor */}
      <div
        className="absolute bottom-4 w-72 h-72 sm:w-80 sm:h-80 rounded-full opacity-70"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(182,230,202,0.45) 70%, transparent 100%)',
        }}
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 360 400"
        className="relative z-10 w-[260px] sm:w-[320px] xl:w-[350px] h-auto drop-shadow-sm"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Smiling healthcare physician with stethoscope"
      >
        {/* Subtle green backdrop wave */}
        <path
          d="M35 350C35 220 110 140 205 140C295 140 340 215 340 350H35Z"
          fill="#28A963"
          fillOpacity="0.16"
        />

        {/* Hair Back */}
        <path
          d="M126 118C126 74 156 50 184 50C214 50 240 76 240 118V168H126V118Z"
          fill="#1B2230"
        />

        {/* Neck */}
        <path d="M166 154H202V194H166V154Z" fill="#E8B28E" />
        <path d="M166 160C176 170 192 170 202 160V172H166V160Z" fill="#D59A74" />

        {/* Green Scrubs Inner V-Neck */}
        <path
          d="M122 194L184 182L246 194L262 358H106L122 194Z"
          fill="#0B7A43"
        />
        <path
          d="M162 186L184 228L206 186H162Z"
          fill="#085C33"
        />

        {/* White Lab Coat */}
        <path
          d="M78 242C86 202 118 184 154 182L184 268L214 182C250 184 282 202 290 242L308 358H60L78 242Z"
          fill="#FFFFFF"
        />
        <path
          d="M154 182L134 224L154 240L184 268L154 182Z"
          fill="#EFF5F1"
        />
        <path
          d="M214 182L234 224L214 240L184 268L214 182Z"
          fill="#EFF5F1"
        />
        <path
          d="M184 268V358"
          stroke="#DCE7E1"
          strokeWidth="2.5"
        />

        {/* Coat Pocket & Pen */}
        <rect x="218" y="276" width="38" height="40" rx="5" fill="#F4F9F6" stroke="#DCE7E1" strokeWidth="2" />
        <path d="M230 266V278" stroke="#0B6B3A" strokeWidth="3.5" strokeLinecap="round" />

        {/* Crossed Forearms */}
        <path
          d="M78 258C76 286 98 308 134 312L234 312C256 312 276 296 282 272"
          stroke="#DCE7E1"
          strokeWidth="2"
        />
        <rect x="108" y="290" width="150" height="44" rx="22" fill="#F8FBF9" stroke="#DCE7E1" strokeWidth="2" />
        <path d="M98 304C112 294 128 298 138 310" stroke="#E8B28E" strokeWidth="14" strokeLinecap="round" />
        <path d="M262 302C248 292 232 296 222 308" stroke="#E8B28E" strokeWidth="14" strokeLinecap="round" />

        {/* Stethoscope */}
        <path
          d="M142 184C132 222 142 268 184 274C226 268 236 222 226 184"
          stroke="#1E293B"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M142 236C124 252 122 274 134 286"
          stroke="#1E293B"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="136" cy="288" r="11" fill="#CBD5E1" stroke="#475569" strokeWidth="3" />
        <circle cx="136" cy="288" r="4" fill="#0B6B3A" />

        {/* Face */}
        <ellipse cx="184" cy="118" rx="38" ry="45" fill="#F1BE9B" />
        {/* Ears */}
        <ellipse cx="145" cy="122" rx="6" ry="9" fill="#E5AA84" />
        <ellipse cx="223" cy="122" rx="6" ry="9" fill="#E5AA84" />

        {/* Hair Front Parting */}
        <path
          d="M143 108C145 78 164 62 184 62C206 62 224 78 225 108C212 96 196 88 184 82C172 90 156 98 143 108Z"
          fill="#1B2230"
        />

        {/* Eyebrows & Warm Eyes */}
        <path d="M161 107C166 104 172 104 176 107" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M192 107C196 104 202 104 207 107" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="169" cy="116" r="3.5" fill="#0F1B3D" />
        <circle cx="199" cy="116" r="3.5" fill="#0F1B3D" />
        <circle cx="170" cy="115" r="1.2" fill="#FFFFFF" />
        <circle cx="200" cy="115" r="1.2" fill="#FFFFFF" />

        {/* Nose & Friendly Smile */}
        <path d="M184 118V128L188 130" stroke="#D59A74" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="M170 137C176 145 192 145 198 137H170Z"
          fill="#FFFFFF"
          stroke="#C27B63"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

import { motion } from 'framer-motion';

interface Props {
  size?: number;
}

/**
 * Adorable animated mini Dr. Astra-Bot hovering & snipping a glowing suture ribbon
 * with gold-and-titanium surgical micro-scissors for in-app loading states.
 */
export function SurgicalBotSpinner({ size = 128 }: Props) {
  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: Math.round(size * 0.82) }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 180 148" className="h-full w-full overflow-visible">
        <defs>
          <radialGradient id="botHoverGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#92db67" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="botShell" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="60%" stopColor="#e2eef8" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <linearGradient id="botCap" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#0d9488" />
          </linearGradient>
        </defs>

        {/* Glowing surgical suture thread beneath bot */}
        <path
          d="M16 122 Q60 116 96 122"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <motion.path
          d="M104 122 Q136 126 164 120"
          fill="none"
          stroke="#92db67"
          strokeWidth="2.5"
          strokeDasharray="5 4"
          strokeLinecap="round"
          animate={{ x: [0, 5, 0], opacity: [0.95, 0.5, 0.95] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Soft hover thruster shadow */}
        <ellipse cx="76" cy="134" rx="34" ry="8" fill="url(#botHoverGlow)" />

        {/* Floating adorable Dr. Astra-Bot */}
        <motion.g
          animate={{ y: [0, -5, 0], rotate: [-1.5, 1.5, -1.5] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '76px', originY: '70px' }}
        >
          {/* Antenna & glowing orb */}
          <path d="M76 28 Q78 19 80 14" fill="none" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
          <motion.circle
            cx="80"
            cy="12"
            r="4.5"
            fill="#92db67"
            animate={{ scale: [0.92, 1.18, 0.92] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />

          {/* Body capsule + mini ECG badge */}
          <rect x="54" y="80" width="44" height="34" rx="16" fill="url(#botShell)" />
          <rect x="64" y="89" width="24" height="14" rx="5" fill="#0b1724" stroke="#92db67" strokeOpacity="0.45" />
          <path d="M67 96 L71 96 L74 91 L77 100 L80 94 L85 96" fill="none" stroke="#92db67" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

          {/* Ear pods */}
          <rect x="36" y="47" width="8" height="18" rx="4" fill="#38bdf8" />
          <rect x="108" y="47" width="8" height="18" rx="4" fill="#38bdf8" />

          {/* Head shell */}
          <rect x="42" y="29" width="68" height="54" rx="24" fill="url(#botShell)" />

          {/* Surgical scrub cap + white/emerald cross */}
          <path d="M47 42 A31 24 0 0 1 105 42 Z" fill="url(#botCap)" />
          <circle cx="76" cy="30" r="6.5" fill="#f8fafc" />
          <rect x="74.6" y="26.2" width="2.8" height="7.6" rx="0.8" fill="#10b981" />
          <rect x="72.2" y="28.6" width="7.6" height="2.8" rx="0.8" fill="#10b981" />

          {/* Glossy dark visor */}
          <rect x="50" y="43" width="52" height="31" rx="14" fill="#0b1929" />

          {/* Expressive glowing cyan eyes + rosy blushes + happy smile */}
          <circle cx="65" cy="57" r="4.8" fill="#38bdf8" />
          <circle cx="63.5" cy="55" r="1.6" fill="#ffffff" />
          <circle cx="88" cy="57" r="4.8" fill="#38bdf8" />
          <circle cx="86.5" cy="55" r="1.6" fill="#ffffff" />
          <ellipse cx="57" cy="64" rx="3.8" ry="2" fill="#f472b6" fillOpacity="0.4" />
          <ellipse cx="95" cy="64" rx="3.8" ry="2" fill="#f472b6" fillOpacity="0.4" />
          <path d="M72 64 Q76 68 80 64" fill="none" stroke="#92db67" strokeWidth="1.9" strokeLinecap="round" />

          {/* Right arm reaching out to micro-scissors */}
          <path d="M98 92 Q114 92 126 104" fill="none" stroke="#e2e8f0" strokeWidth="5" strokeLinecap="round" />
        </motion.g>

        {/* Animated Snipping Surgical Micro-Scissors */}
        <g transform="translate(128, 114) rotate(-14)">
          <motion.g
            animate={{ rotate: [-18, -2, -18] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path d="M0 -2 Q-18 -5 -36 0 Q-18 1 0 2 Z" fill="#e2e8f0" />
            <line x1="0" y1="0" x2="24" y2="-7" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="30" cy="-9" rx="7" ry="5" fill="none" stroke="#fbbf24" strokeWidth="2.4" />
          </motion.g>
          <motion.g
            animate={{ rotate: [18, 2, 18] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path d="M0 2 Q-18 5 -36 0 Q-18 -1 0 -2 Z" fill="#cbd5e1" />
            <line x1="0" y1="0" x2="24" y2="7" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="30" cy="9" rx="7" ry="5" fill="none" stroke="#fbbf24" strokeWidth="2.4" />
          </motion.g>
          <circle cx="0" cy="0" r="3.4" fill="#0f172a" />
          <circle cx="0" cy="0" r="1.8" fill="#92db67" />
        </g>

        {/* Cute starlight sparkle popping right at scissor tips */}
        <motion.circle
          cx="98"
          cy="118"
          r="3.2"
          fill="#92db67"
          animate={{ scale: [0.2, 1.5, 0.2], opacity: [0, 1, 0] }}
          transition={{ duration: 1.1, repeat: Infinity, delay: 0.45 }}
        />
      </svg>
    </div>
  );
}

import { useId } from 'react';

interface NebulaeLogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export function NebulaeLogo({ size = 36, animated = false, className = '' }: NebulaeLogoProps) {
  const uid = useId().replace(/:/g, '');
  const coreGradId = `nebulae-core-${uid}`;
  const armPurpleId = `nebulae-purple-${uid}`;
  const armBlueId = `nebulae-blue-${uid}`;
  const ringGradId = `nebulae-ring-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-[0_0_14px_rgba(124,58,237,0.48)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={coreGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="32%" stopColor="#BAE6FD" />
          <stop offset="68%" stopColor="#8B5CF6" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#090D1F" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={armPurpleId} x1="10" y1="12" x2="54" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.2" />
        </linearGradient>

        <linearGradient id={armBlueId} x1="54" y1="14" x2="10" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.2" />
        </linearGradient>

        <linearGradient id={ringGradId} x1="8" y1="32" x2="56" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#A855F7" stopOpacity="0.2" />
        </linearGradient>
      </defs>

      {/* Deep cosmic disc backdrop */}
      <circle cx="32" cy="32" r="28" fill="#090E23" stroke="rgba(139, 92, 246, 0.25)" strokeWidth="1" />

      {/* Outer nebula aura */}
      <circle cx="32" cy="32" r="24" fill={`url(#${coreGradId})`} opacity="0.32" />

      {/* Galaxy spiral arms & tilted orbital ring */}
      <g className={animated ? 'galaxy-orbit origin-center' : ''}>
        <ellipse
          cx="32"
          cy="32"
          rx="23"
          ry="10.5"
          transform="rotate(-26 32 32)"
          stroke={`url(#${ringGradId})`}
          strokeWidth="1.75"
        />

        <path
          d="M14 25C18.5 14.5 31 11 41.5 15.5C49 18.8 53 26.5 50.5 34.5"
          stroke={`url(#${armPurpleId})`}
          strokeWidth="3"
          strokeLinecap="round"
        />

        <path
          d="M50 39C45.5 49.5 33 53 22.5 48.5C15 45.2 11 37.5 13.5 29.5"
          stroke={`url(#${armBlueId})`}
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Orbiting starlight nodes */}
        <circle cx="48.5" cy="20" r="2" fill="#38BDF8" />
        <circle cx="15.5" cy="44" r="1.75" fill="#C084FC" />
        <circle cx="22" cy="15" r="1.2" fill="#E0F2FE" opacity="0.85" />
      </g>

      {/* Luminous galactic star core */}
      <circle cx="32" cy="32" r="7.5" fill={`url(#${coreGradId})`} />
      <path
        d="M32 21.5L34.2 29.8L42.5 32L34.2 34.2L32 42.5L29.8 34.2L21.5 32L29.8 29.8L32 21.5Z"
        fill="#F8FAFC"
      />
    </svg>
  );
}

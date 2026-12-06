"use client";

export default function NovaMascot({
  size = 112,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="NOVA AI Assistant Mascot"
    >
      <defs>
        <linearGradient
          id="novaBodyGrad"
          x1="22"
          y1="18"
          x2="98"
          y2="104"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EDE9FE" />
        </linearGradient>
        <linearGradient
          id="novaVisorGrad"
          x1="34"
          y1="42"
          x2="86"
          y2="74"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#5B21B6" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#9333EA" />
        </linearGradient>
        <linearGradient
          id="novaAccentGrad"
          x1="0"
          y1="0"
          x2="120"
          y2="120"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#C4B5FD" />
        </linearGradient>
      </defs>

      {/* Soft lavender aura */}
      <circle cx="60" cy="62" r="52" fill="#F3EEFF" />
      <circle cx="60" cy="62" r="44" fill="#EDE9FE" opacity="0.65" />

      {/* Friendly antenna */}
      <path
        d="M60 17V27"
        stroke="#8B5CF6"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="60" cy="14" r="5.5" fill="url(#novaAccentGrad)" />
      <circle cx="58.5" cy="12.5" r="1.6" fill="#FFFFFF" />

      {/* Side ear pods */}
      <rect
        x="17"
        y="47"
        width="9"
        height="24"
        rx="4.5"
        fill="#DDD6FE"
        stroke="#8B5CF6"
        strokeWidth="1.5"
      />
      <rect
        x="94"
        y="47"
        width="9"
        height="24"
        rx="4.5"
        fill="#DDD6FE"
        stroke="#8B5CF6"
        strokeWidth="1.5"
      />

      {/* Head shell */}
      <rect
        x="24"
        y="27"
        width="72"
        height="58"
        rx="26"
        fill="url(#novaBodyGrad)"
        stroke="#C4B5FD"
        strokeWidth="2.2"
      />

      {/* Rounded visor */}
      <rect
        x="33"
        y="39"
        width="54"
        height="34"
        rx="16"
        fill="url(#novaVisorGrad)"
      />

      {/* Expressive friendly eyes */}
      <ellipse cx="48" cy="54" rx="4.5" ry="5.5" fill="#FAF5FF" />
      <ellipse cx="72" cy="54" rx="4.5" ry="5.5" fill="#FAF5FF" />
      <circle cx="49.5" cy="52.5" r="1.5" fill="#C4B5FD" />
      <circle cx="73.5" cy="52.5" r="1.5" fill="#C4B5FD" />

      {/* Gentle smile */}
      <path
        d="M54 63.5C56 66 64 66 66 63.5"
        stroke="#DDD6FE"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Shoulders / collar */}
      <path
        d="M36 93C36 86.3726 41.3726 81 48 81H72C78.6274 81 84 86.3726 84 93V97C84 100.314 81.3137 103 78 103H42C38.6863 103 36 100.314 36 97V93Z"
        fill="url(#novaBodyGrad)"
        stroke="#C4B5FD"
        strokeWidth="2"
      />
      {/* Chest badge */}
      <circle cx="60" cy="92" r="5" fill="#8B5CF6" />
      <circle cx="60" cy="92" r="2.2" fill="#FFFFFF" />

      {/* Subtle sparkle accents */}
      <path
        d="M98 24L99.5 28L103.5 29.5L99.5 31L98 35L96.5 31L92.5 29.5L96.5 28L98 24Z"
        fill="#A855F7"
      />
      <circle cx="21" cy="27" r="2.2" fill="#C4B5FD" />
    </svg>
  );
}

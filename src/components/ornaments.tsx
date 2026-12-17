// Authentic Islamic ornaments drawn as inline SVG (no emojis, no icon-font hacks).

export function StarMotif({
  size = 22,
  className = '',
}: {
  size?: number
  className?: string
}) {
  // Eight-pointed Islamic star (khatim)
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden>
      <path
        d="M50 4 61 25 84 16 75 39 96 50 75 61 84 84 61 75 50 96 39 75 16 84 25 61 4 50 25 39 16 16 39 25Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Kaaba({ size = 30, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      {/* cube body */}
      <path d="M32 6 56 16v34L32 60 8 50V16Z" fill="#211c17" />
      {/* top face */}
      <path d="M32 6 56 16 32 26 8 16Z" fill="#2f281f" />
      {/* gold band (kiswah) */}
      <path d="M8 28 56 28 56 35 8 35Z" fill="#c2a164" opacity="0.95" />
      <path d="M32 16 56 26v0L32 36 8 26Z" fill="#3a3127" opacity="0.6" />
    </svg>
  )
}

/** Subtle repeating geometric pattern, for textured backgrounds. */
export function PatternBg({ className = '', opacity = 0.06 }: { className?: string; opacity?: number }) {
  return (
    <svg
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      aria-hidden
      style={{ opacity }}
    >
      <defs>
        <pattern id="islamicGrid" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M20 0 40 20 20 40 0 20Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="20" cy="20" r="4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#islamicGrid)" />
    </svg>
  )
}

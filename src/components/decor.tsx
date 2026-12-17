// Colorful Islamic ornaments (mosaic/tilework style) drawn as SVG.

function makeStar(R: number, r: number): string {
  let d = ''
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2
    const rad = i % 2 === 0 ? R : r
    d += `${i === 0 ? 'M' : 'L'}${(rad * Math.cos(a)).toFixed(2)} ${(rad * Math.sin(a)).toFixed(2)} `
  }
  return d + 'Z'
}

const STAR = makeStar(9, 3.6)
const DIAMOND = 'M0 -7 L7 0 L0 7 L-7 0 Z'

export type DecorVariant = 'morning' | 'evening'

const PALETTE = {
  morning: { star: '#cf9a3f', edge: '#ecc676', dia: '#2f8f86', dot: '#bf6a44', bg: '#fbf1de' },
  evening: { star: '#c2a05c', edge: '#e2cd94', dia: '#5669ad', dot: '#9163a8', bg: '#ece7f4' },
} as const

/** A horizontal Islamic mosaic band (tiraz) of gold stars and colored diamonds. */
export function TirazBand({
  variant = 'morning',
  className = '',
  height = 26,
}: {
  variant?: DecorVariant
  className?: string
  height?: number
}) {
  const c = PALETTE[variant]
  const id = `tiraz-${variant}`
  return (
    <svg
      className={className}
      width="100%"
      height={height}
      viewBox={`0 0 340 26`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <pattern id={id} width="34" height="26" patternUnits="userSpaceOnUse">
          <rect width="34" height="26" fill={c.bg} />
          <g transform="translate(17 13)">
            <path d={STAR} fill={c.star} stroke={c.edge} strokeWidth="0.8" />
            <circle r="2.2" fill={c.dot} />
          </g>
          <g transform="translate(0 13)">
            <path d={DIAMOND} fill={c.dia} />
          </g>
          <g transform="translate(34 13)">
            <path d={DIAMOND} fill={c.dia} />
          </g>
        </pattern>
      </defs>
      <rect width="340" height="26" fill={`url(#${id})`} />
    </svg>
  )
}

/** A flowing arabesque divider: a central medallion with symmetric gold vinework. */
export function ArabesqueDivider({
  variant = 'morning',
  className = '',
  width = 300,
}: {
  variant?: DecorVariant
  className?: string
  width?: number
}) {
  const c = PALETTE[variant]
  // one half of the scroll, drawn from the centre outwards; mirrored for the other side
  const half = (
    <g fill="none" stroke={c.star} strokeWidth="2.4" strokeLinecap="round">
      <path d="M20 0 C 52 -20, 92 -18, 116 -2 C 134 10, 154 7, 165 -3" />
      <path d="M116 -2 C 128 8, 146 18, 150 8" strokeWidth="2" />
      {/* leaves */}
      <path
        d="M54 -13 C 60 -29, 80 -27, 76 -11 C 68 -6, 57 -7, 54 -13 Z"
        fill={c.star}
        stroke={c.edge}
        strokeWidth="0.8"
      />
      <path
        d="M104 -4 C 110 -17, 126 -16, 123 -3 C 116 1, 107 1, 104 -4 Z"
        fill={c.edge}
        stroke="none"
      />
      {/* terminal curl + bud */}
      <path d="M165 -3 C 176 -7, 178 5, 168 7 C 161 7, 160 -1, 165 -3" strokeWidth="2" />
      <circle cx="173" cy="0" r="3.4" fill={c.dia} stroke="none" />
      <circle cx="60" cy="6" r="2.6" fill={c.dot} stroke="none" />
    </g>
  )
  return (
    <svg
      className={className}
      width={width}
      height={Math.round((width * 64) / 300)}
      viewBox="-150 -32 300 64"
      aria-hidden
    >
      <g>{half}</g>
      <g transform="scale(-1,1)">{half}</g>
      {/* central medallion */}
      <circle r="17" fill="none" stroke={c.edge} strokeWidth="1.4" />
      <path d={STAR} fill={c.star} stroke={c.edge} strokeWidth="0.8" transform="scale(1.25)" />
      <circle r="6.5" fill={c.dia} />
      <circle r="2.6" fill={c.edge} />
    </svg>
  )
}

/** A colored star medallion ornament. */
export function Medallion({ variant = 'morning', size = 30 }: { variant?: DecorVariant; size?: number }) {
  const c = PALETTE[variant]
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden>
      <path d={STAR} fill={c.star} stroke={c.edge} strokeWidth="0.8" transform="scale(1.1)" />
      <circle r="2.6" fill={c.dot} />
    </svg>
  )
}

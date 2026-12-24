interface Props {
  size?: number
  strokeWidth?: number
}
const base = (size: number, strokeWidth: number) =>
  ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }) as const

/** A string of prayer beads. */
export function Beads({ size = 24, strokeWidth = 2 }: Props) {
  const at = Array.from({ length: 9 }, (_, i) => ((i * 36 + 36) * Math.PI) / 180)
  return (
    <svg {...base(size, strokeWidth * 0.85)}>
      {at.map((a) => (
        <circle key={a} cx={12 - Math.sin(a - Math.PI) * 7.3} cy={9.7 - Math.cos(a - Math.PI) * 7.3} r="1.9" />
      ))}
      <path d="M12 17v2M10.200 22.200 12 19l1.800 3.200" />
    </svg>
  )
}
/** A dome between two minarets. */
export function Mosque({ size = 24, strokeWidth = 2 }: Props) {
  return (
    <svg {...base(size, strokeWidth)}>
      <path d="M12 3.200v1.600M6.500 13c0-4 3.500-5 5.500-8.200C14 8 17.500 9 17.500 13M3.200 21V8.500M20.800 21V8.500M2 21h20M6.500 13h11v8M6.500 13v8M10 21v-2.500a2 2 0 0 1 4 0V21" />
    </svg>
  )
}

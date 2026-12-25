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

/* The tab bar speaks in solid shapes, as the bars of the phone do. */
const solid = { width: 25, height: 25, viewBox: '0 0 24 24', fill: 'currentColor', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
export const SunSolid = () => (
  <svg {...solid} strokeWidth={2.1}>
    <circle cx="12" cy="12" r="3.700" />
    <path d="M12 2.600v1.500M12 19.900v1.500M2.600 12h1.500M19.900 12h1.500M5.350 5.350l1.060 1.060M17.590 17.590l1.060 1.060M5.350 18.650l1.060-1.060M17.590 6.410l1.060-1.060" />
  </svg>
)
export const BookSolid = () => (
  <svg {...solid} stroke="none">
    <path d="M11.250 6.300C9.700 4.900 7.200 4.200 3.600 4.200 2.700 4.200 2 4.900 2 5.800v11.300c0 .85.65 1.500 1.500 1.500 3.500 0 6 .6 7.750 2zM12.750 6.300C14.300 4.900 16.800 4.200 20.400 4.200c.9 0 1.600.7 1.600 1.600v11.300c0 .85-.65 1.500-1.500 1.500-3.500 0-6 .6-7.750 2z" />
  </svg>
)
export const PeopleSolid = () => (
  <svg {...solid} stroke="none">
    <circle cx="8.800" cy="7.800" r="3.900" />
    <path d="M1.500 18.600c0-3.500 3.100-5.700 7.300-5.700s7.300 2.200 7.300 5.700c0 .9-.6 1.400-1.500 1.400H3c-.9 0-1.500-.5-1.500-1.400z" />
    <path d="M14.300 11.100a4.900 4.900 0 0 0 .3-6.400 3.500 3.500 0 1 1-.3 6.400zM17.900 20h3.200c.9 0 1.500-.5 1.500-1.300 0-3-2.200-5-5.700-5.200-.5 0-.9 0-1.300.1 1.700 1.200 2.600 2.900 2.600 5 0 .5-.1 1-.3 1.400z" />
  </svg>
)
export const BeadsSolid = () => (
  <svg {...solid} strokeWidth={1.700}>
    {Array.from({ length: 9 }, (_, i) => ((i * 36 + 36) * Math.PI) / 180).map((a) => (
      <circle key={a} cx={12 - Math.sin(a - Math.PI) * 7.3} cy={9.7 - Math.cos(a - Math.PI) * 7.3} r="2.200" stroke="none" />
    ))}
    <path fill="none" d="M12 17v2M10.200 22.200 12 19l1.800 3.200" />
  </svg>
)

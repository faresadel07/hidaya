// Plain drawings of the objects, for the moment before they load and for devices that cannot show them.
const turn = (i: number, of: number, r: number): [number, number] => [Math.sin((i / of) * 2 * Math.PI) * r, -Math.cos((i / of) * 2 * Math.PI) * r]

const HUES = { amber: ['#ffd98a', '#d9780f', '#6b2c04'], olive: ['#f0cf98', '#a56a34', '#4a2810'], turquoise: ['#c8fbf2', '#2fa79b', '#0b4a4d'], agate: ['#ffa79c', '#b51c1c', '#480408'] }

/** The beads as they hang from a finger, in the place the solid ones will take. */
export function BeadsArt({ stone, near = false }: { stone: keyof typeof HUES; near?: boolean }) {
  const [light, body, dark] = HUES[stone]
  return (
    <svg viewBox={near ? '-1.22 -0.25 2.44 2.44' : '-1.28 -1.43 2.56 3.56'} aria-hidden>
      <defs>
        <radialGradient id={`w-${stone}`} cx=".36" cy=".28" r=".8"><stop offset="0" stopColor={light} /><stop offset=".42" stopColor={body} /><stop offset="1" stopColor={dark} /></radialGradient>
      </defs>
      <path d="M-.05 1.6h.1l.05.5h-.2Z" fill="#7d1f1a" />
      <rect x="-.09" y="1.48" width=".18" height=".16" rx=".04" fill="#c9ccd3" />
      <rect x="-.11" y="1.03" width=".22" height=".45" rx=".1" fill={`url(#w-${stone})`} />
      {Array.from({ length: 33 }, (_, i) => {
        const a = Math.PI + ((i + 0.5 + (i > 16 ? 1.7 : i === 16 ? 0.85 : 0)) / 34.7) * 2 * Math.PI
        const pinch = 0.86 + 0.14 * Math.cos(a) - 0.16 * Math.max(0, -Math.cos(a)) ** 3
        return <circle key={i} cx={Math.sin(a) * 1.06 * pinch} cy={-Math.cos(a) * 1.16 - 0.16} r=".094" fill={`url(#w-${stone})`} />
      })}
    </svg>
  )
}

/** A compass laid with north up, its needle already on the qibla of the chosen city. */
export function CompassArt({ bearing }: { bearing: number }) {
  return (
    <svg viewBox="-60 -60 120 120" aria-hidden>
      <defs>
        <linearGradient id="w-rim" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff3d3" /><stop offset=".5" stopColor="#c99a45" /><stop offset="1" stopColor="#7a531b" /></linearGradient>
        <radialGradient id="w-dial" cx=".4" cy=".3" r=".9"><stop offset="0" stopColor="#1f6f6b" /><stop offset="1" stopColor="#062a31" /></radialGradient>
      </defs>
      <circle r="54" fill="url(#w-dial)" stroke="url(#w-rim)" strokeWidth="4" />
      {Array.from({ length: 60 }, (_, i) => {
        const [x, y] = turn(i, 60, 47)
        const [u, v] = turn(i, 60, i % 15 ? (i % 5 ? 45 : 42) : 38)
        return <path key={i} d={`M${x} ${y}L${u} ${v}`} stroke="#fff" strokeOpacity={i % 5 ? 0.35 : 0.9} strokeWidth={i % 15 ? 1 : 2} strokeLinecap="round" />
      })}
      <path d="m0-35 3.5 6h-7Z" fill="#ff8a6b" />
      <g transform={`rotate(${bearing})`}>
        <path d="M0-26 6 0H-6Z" fill="#ffd27a" />
        <path d="M0 26 6 0H-6Z" fill="#fff" fillOpacity=".28" />
        <g transform={`translate(0 -33) rotate(${-bearing})`}>
          <rect x="-7.5" y="-7.5" width="15" height="15" rx="2" fill="#0b0b0d" stroke="#fff" strokeOpacity=".5" strokeWidth=".8" />
          <path d="M-7.5-2.5h15" stroke="#e9c27a" strokeWidth="2.4" />
        </g>
      </g>
      <circle r="4" fill="#fff" />
    </svg>
  )
}

/** An open book with a gilded edge and a ribbon. */
export function BookArt() {
  const lines = [-14, -6, 2, 10]
  return (
    <svg viewBox="-60 -44 120 92" aria-hidden>
      <defs>
        <linearGradient id="w-page" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fffaf0" /><stop offset=".86" stopColor="#f1e2c4" /><stop offset="1" stopColor="#c9ae7e" /></linearGradient>
        <linearGradient id="w-cover" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d9a94f" /><stop offset="1" stopColor="#8b5c1c" /></linearGradient>
      </defs>
      <path d="M-55-24Q-28-34 0-22 28-34 55-24V33Q28 23 0 35-28 23-55 33Z" fill="url(#w-cover)" />
      <path d="M-50-28Q-26-37 0-24V30Q-26 18-50 27Z" fill="url(#w-page)" />
      <path d="M50-28Q26-37 0-24V30Q26 18 50 27Z" fill="url(#w-page)" />
      <path d="M0-24V30" stroke="#a88a55" strokeWidth="1.5" />
      {lines.map((y, i) => (
        <g key={y} stroke="#8c7448" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d={`M-42 ${y - 5}Q-25 ${y - 9}-8 ${y}`} />
          <path d={`M${i === 3 ? 24 : 42} ${i === 3 ? y - 6 : y - 5}Q25 ${y - 9} 8 ${y}`} />
        </g>
      ))}
      <path d="M-5-25h10V8L0 3-5 8Z" fill="#b3324b" />
    </svg>
  )
}


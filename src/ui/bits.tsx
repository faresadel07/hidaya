import { DIR, t } from '../lib/i18n'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { buzz } from '../lib/state'
import { useBack } from './nav'

export function Ring({ value, size = 44, width = 4, color = 'currentColor', children }: { value: number; size?: number; width?: number; color?: string; children?: ReactNode }) {
  const r = (size - width) / 2
  const c = 2 * Math.PI * r
  return (
    <span style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', flex: 'none' }}>
      <svg className="ring" width={size} height={size} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-2)" strokeWidth={width} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, value))}
          opacity={value > 0 ? 1 : 0}
          style={{ transition: 'stroke-dashoffset .4s cubic-bezier(.3,.9,.3,1)' }}
        />
      </svg>
      {children}
    </span>
  )
}

export function Avatar({ name, hue, size = 48, ring }: { name: string; hue: number; size?: number; ring?: 'done' | 'waiting' }) {
  return (
    <span
      className="avatar"
      aria-hidden
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(150deg, hsl(${hue} 62% 60%), hsl(${(hue + 40) % 360} 58% 38%))`,
        boxShadow: ring === 'done' ? '0 0 0 2.5px var(--gap-ring), 0 0 0 5px var(--amber)' : ring === 'waiting' ? '0 0 0 2.5px var(--gap-ring), 0 0 0 4.5px var(--ink-3)' : undefined,
      }}
    >
      {[...name][0]}
    </span>
  )
}

export function Bar({ back, children }: { back?: string; children?: ReactNode }) {
  const go = useBack(back ?? '/')
  return (
    <div className="bar">
      {back ? (
        <button className="round glass" onClick={go} aria-label={t('رجوع')}>
          <ChevronRight size={24} />
        </button>
      ) : (
        <span />
      )}
      <div className="side">{children}</div>
    </div>
  )
}
export const Chevron = () => <ChevronLeft size={18} opacity={0.6} aria-hidden />

/** A row with a switch. The switch can be tapped, or slid with the finger. */
export function Toggle({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const slide = useRef<{ x: number; on: boolean; now: boolean; moved: boolean } | null>(null)
  const swallow = useRef(0)
  return (
    <button
      className="row"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => {
        if (performance.now() > swallow.current) onChange(!on)
      }}
      onPointerDown={(e) => {
        if (e.isPrimary && (e.target as Element).closest('.switch')) slide.current = { x: e.clientX, on, now: on, moved: false }
      }}
      onPointerMove={(e) => {
        const s = slide.current
        if (!s) return
        const dx = -DIR * (e.clientX - s.x)
        if (!s.moved && Math.abs(dx) < 5) return
        if (!s.moved) e.currentTarget.setPointerCapture(e.pointerId)
        s.moved = true
        const want = s.on ? dx > -12 : dx > 12
        if (want === s.now) return
        s.now = want
        buzz(6)
        onChange(want)
      }}
      onPointerUp={() => {
        if (slide.current?.moved) swallow.current = performance.now() + 350
        slide.current = null
      }}
      onPointerCancel={() => (slide.current = null)}
    >
      <span className="grow">
        <b>{label}</b>
        {hint && <span>{hint}</span>}
      </span>
      <span className="switch">
        <i />
      </span>
    </button>
  )
}

export function Lantern({ size = 28, lit, half = false }: { size?: number; lit: boolean; half?: boolean }) {
  const glass = lit ? 'url(#lantern-lit)' : half ? 'url(#lantern-half)' : 'var(--fill)'
  const metal = lit ? '#ffd891' : half ? '#e9cfa2' : 'var(--ink-3)'
  return (
    <svg className={lit ? 'lantern lit' : 'lantern'} width={size} height={size * 1.25} viewBox="0 0 64 80" aria-hidden style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id="lantern-glow">
          <stop offset="0" stopColor="#ffc56e" stopOpacity=".6" />
          <stop offset=".5" stopColor="#ffad45" stopOpacity=".18" />
          <stop offset="1" stopColor="#ffad45" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lantern-lit" cx=".5" cy=".62" r=".65">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset=".4" stopColor="#ffc865" />
          <stop offset="1" stopColor="#d9702a" stopOpacity=".78" />
        </radialGradient>
        <linearGradient id="lantern-half" x1="0" y1="1" x2="0" y2="0">
          <stop offset=".1" stopColor="#ffb953" stopOpacity=".6" />
          <stop offset=".7" stopColor="#ffffff" stopOpacity=".08" />
        </linearGradient>
      </defs>
      {lit && <circle className="glow" cx="32" cy="45" r="54" fill="url(#lantern-glow)" />}
      <circle cx="32" cy="6" r="4.5" fill="none" stroke={metal} strokeWidth="2.4" />
      <path d="M32 11c1 6 11 7.500 14 14H18c3-6.500 13-8 14-14Z" fill={metal} />
      <path d="M17 27h30l5 17-6 21H18l-6-21Z" fill={glass} stroke={metal} strokeWidth="2.4" strokeLinejoin="round" />
      {(lit || half) && <path className="flame" d="M32 38c5 6 7 9.500 7 13a7 7 0 0 1-14 0c0-3.500 2-7 7-13Z" fill={lit ? '#fffdf2' : '#ffd993'} />}
      <path d="M32 27v38M17 27l15 17 15-17M18 65l14-21 14 21M12 44h40" fill="none" stroke={metal} strokeWidth="1.3" opacity=".5" />
      <path d="M16 65h32l3 6H13Z" fill={metal} />
      <path d="M22 71h20v3.500H22Z" fill={metal} opacity=".7" />
    </svg>
  )
}

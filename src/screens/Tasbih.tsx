import { RotateCcw } from 'lucide-react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'
import { num } from '../lib/format'
import { EN, t } from '../lib/i18n'
import { buzz, tasbih } from '../lib/state'
import { useStore } from '../lib/store'
import { Bar } from '../ui/bits'
import { useMood } from '../ui/mood'

const PHRASES = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'سبحان الله وبحمده', 'سبحان الله العظيم', 'لا حول ولا قوة إلا بالله']
const TARGETS = [33, 100, 0]
const N = 33
const STEP = 360 / N
const GAP = 21

/** One bead of the string. The thread opens a gap at the top, where the counted bead passes through. */
function Bead({ i, turn }: { i: number; turn: MotionValue<number> }) {
  const place = useTransform(turn, (t) => {
    const a = (((i * STEP + t) % 360) + 360) % 360
    const near = a > 180 ? a - 360 : a
    // The neighbours of the top bead stand clear of it; the others share the rest of the thread evenly.
    const away = Math.abs(near)
    const spread = away < STEP ? (away / STEP) * GAP : GAP + ((away - STEP) * (180 - GAP)) / (180 - STEP)
    const r = (Math.sign(near) * spread * Math.PI) / 180
    return `translate(${(Math.sin(r) * 150).toFixed(2)}px, ${(-Math.cos(r) * 150).toFixed(2)}px)`
  })
  return (
    <motion.g style={{ transform: place }}>
      <circle r={i % 11 ? 12.4 : 14} fill={i % 11 ? 'url(#bead)' : 'url(#marker)'} />
      <ellipse cx="-4" cy="-5" rx="3.6" ry="2.4" fill="#fff" opacity=".65" transform="rotate(-35 -4 -5)" />
    </motion.g>
  )
}

export default function Tasbih() {
  useMood(null, 0.36)
  const state = useStore(tasbih)
  const turn = useMotionValue(state.total * STEP)
  const goal = useRef(state.total)
  const phrase = PHRASES[state.phrase] ?? PHRASES[0]
  const full = state.target > 0 && state.count >= state.target

  useEffect(() => {
    if (goal.current === state.total) return
    goal.current = state.total
    const run = animate(turn, state.total * STEP, { type: 'spring', bounce: 0.24, duration: 0.42 })
    return () => run.stop()
  }, [state.total, turn])

  const tap = () => {
    const restart = state.target > 0 && state.count >= state.target
    const count = restart ? 1 : state.count + 1
    tasbih.set({ ...state, count, total: state.total + 1 })
    buzz(count === state.target ? [16, 60, 16, 60, 30] : 9)
  }
  return (
    <div className="page" style={{ paddingBottom: 'max(var(--bottom), 20px)' }}>
      <Bar back="/"><button className="round glass" onClick={() => tasbih.set({ ...state, count: 0 })} disabled={!state.count} aria-label={t('تصفير العداد')}><RotateCcw size={20} /></button></Bar>
      <div className="scroller" role="radiogroup" aria-label={t('الذكر')}>
        {PHRASES.map((p, i) => <button key={p} className="chip" role="radio" aria-checked={i === state.phrase} onClick={() => tasbih.set({ ...state, phrase: i, count: 0 })}>{p}</button>)}
      </div>
      <button className="beads" onClick={tap} aria-label={t('{0}، {1}{2}. اضغط للتسبيح', phrase, num(state.count), state.target ? t(' من {0}', num(state.target)) : '')}>
        <svg viewBox="-180 -180 360 360" aria-hidden>
          <defs>
            <radialGradient id="bead" cx=".34" cy=".3" r=".85"><stop offset="0" stopColor="#f6d6a2" /><stop offset=".35" stopColor="#c57f36" /><stop offset=".8" stopColor="#6b3413" /><stop offset="1" stopColor="#3a1a08" /></radialGradient>
            <radialGradient id="marker" cx=".34" cy=".3" r=".85"><stop offset="0" stopColor="#d6fff2" /><stop offset=".4" stopColor="#38a893" /><stop offset="1" stopColor="#0b4a45" /></radialGradient>
          </defs>
          <circle r="150" fill="none" stroke="rgb(255 226 178 / .55)" strokeWidth="1.6" />
          {Array.from({ length: N }, (_, i) => <Bead key={i} i={i} turn={turn} />)}
        </svg>
        <span className="center">
          <b className="num">{num(state.count)}</b>
          <span style={{ display: 'block', fontWeight: 600, fontSize: '1.12rem', maxWidth: 190 }} lang="ar" dir="rtl">{phrase}</span>
          {EN && <span className="muted" style={{ display: 'block', maxWidth: 200, marginInline: 'auto' }}>{t(phrase)}</span>}
          <span className="muted num">{full ? t('اكتملت، زادك الله') : state.target ? t('من {0}', num(state.target)) : ' '}</span>
        </span>
      </button>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }} role="radiogroup" aria-label={t('العدد')}>
        {TARGETS.map((n) => <button key={n} className="chip num" role="radio" aria-checked={state.target === n} onClick={() => tasbih.set({ ...state, target: n, count: 0 })}>{n ? num(n) : t('مفتوح')}</button>)}
      </div>
      <p className="muted num" style={{ textAlign: 'center' }}>{t('مجموع تسبيحك {0}', num(state.total))}</p>
    </div>
  )
}

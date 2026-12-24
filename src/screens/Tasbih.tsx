import { RotateCcw } from 'lucide-react'
import { animate, useMotionValue, useMotionValueEvent } from 'motion/react'
import { useEffect, useRef, type PointerEvent } from 'react'
import { num } from '../lib/format'
import { EN, t } from '../lib/i18n'
import { buzz, STONES, tasbih } from '../lib/state'
import { useStore } from '../lib/store'
import type { Beads } from '../objects/beads'
import { Bar } from '../ui/bits'
import { BeadsArt } from '../ui/drawings'
import { Glide } from '../ui/Glide'
import { useMood } from '../ui/mood'
import { Object3 } from '../ui/Object3'
import { speedometer } from '../ui/physics'

const PHRASES = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'سبحان الله وبحمده', 'سبحان الله العظيم', 'لا حول ولا قوة إلا بالله']
const TARGETS = [33, 100, 0]
const NAMES = { amber: t('عنبر'), olive: t('خشب الزيتون'), turquoise: t('فيروز'), agate: t('عقيق') }
const LOOKS = { amber: '#ffb347, #b04a04', olive: '#d9a566, #6b3d17', turquoise: '#6fe0d3, #0f5f63', agate: '#ff5a50, #5c070c' }

/** Tap to pass a bead, or pull the string with a finger and count as many as go by. */
export default function Tasbih() {
  useMood(null, 0.42)
  const state = useStore(tasbih)
  const piece = useRef<Beads | null>(null)
  const turn = useMotionValue(state.total)
  const phrase = PHRASES[state.phrase] ?? PHRASES[0]
  const full = state.target > 0 && state.count >= state.target
  useEffect(() => piece.current?.dress(state.stone), [state.stone])
  useMotionValueEvent(turn, 'change', (v) => piece.current?.pass(v))

  const advance = () => {
    const s = tasbih.get()
    const next = s.target > 0 && s.count >= s.target ? 1 : s.count + 1
    tasbih.set({ ...s, count: next, total: s.total + 1 })
    buzz(next === s.target ? [16, 60, 16, 60, 30] : 9)
  }
  const settle = (velocity = 0) => animate(turn, tasbih.get().total, { type: 'spring', bounce: 0.2, duration: 0.42, velocity })

  const pull = useRef<{ x: number; y: number; far: number; moved: boolean; speed: ReturnType<typeof speedometer>; run: number } | null>(null)
  const swallow = useRef(0)
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const p = pull.current
    if (!p) return
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y]
    if (!p.moved) {
      if (Math.hypot(dx, dy) < 8) return
      p.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
      turn.stop()
    }
    // The string follows along its own curve; inside the loop a pull downwards moves it.
    const box = e.currentTarget.getBoundingClientRect()
    const [rx, ry] = [e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height * 0.42]
    const r = Math.hypot(rx, ry)
    const along = r < 60 ? dy : (dx * -ry + dy * rx) / r
    p.x = e.clientX
    p.y = e.clientY
    p.far += along / (box.height * 0.062)
    p.run += along / (box.height * 0.062)
    p.speed.add(p.run)
    while (p.far >= 1) {
      advance()
      p.far -= 1
    }
    // The string does not run backwards; it only gives a little.
    if (p.far < 0) p.far = Math.max(-0.4, p.far)
    turn.set(tasbih.get().total + p.far)
  }
  const drop = () => {
    const p = pull.current
    pull.current = null
    if (!p?.moved) return
    swallow.current = performance.now() + 350
    const speed = p.speed.read()
    if (p.far + speed * 0.05 > 0.5) advance()
    settle(speed)
  }
  return (
    <div className="page tasbih">
      <Bar back="/"><button className="round glass" onClick={() => tasbih.set({ ...state, count: 0 })} disabled={!state.count} aria-label={t('تصفير العداد')}><RotateCcw size={20} /></button></Bar>
      <div className="scroller" role="radiogroup" aria-label={t('الذكر')}>
        {PHRASES.map((p, i) => <button key={p} className="chip" role="radio" aria-checked={i === state.phrase} onClick={() => tasbih.set({ ...state, phrase: i, count: 0 })}>{p}</button>)}
      </div>
      <button
        className="beads"
        data-sideways
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0) pull.current = { x: e.clientX, y: e.clientY, far: 0, run: 0, moved: false, speed: speedometer() }
        }}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
        onClick={() => {
          if (performance.now() < swallow.current) return
          advance()
          settle()
        }}
        aria-label={t('{0}، {1}{2}. اضغط للتسبيح', phrase, num(state.count), state.target ? t(' من {0}', num(state.target)) : '')}
      >
        <Object3
          name="beads"
          make={(k) => k.beads(state.stone)}
          drawing={<BeadsArt stone={state.stone} />}
          onReady={(p) => {
            piece.current = p
            p?.pass(turn.get())
          }}
        />
        <span className="center">
          {state.count ? <b className="num">{num(state.count)}</b> : <span className="start" style={{ display: 'block' }}>{t('المس أو اسحب')}</span>}
          <span style={{ display: 'block', fontWeight: 600, fontSize: '1.12rem', maxWidth: 170 }} lang="ar" dir="rtl">{phrase}</span>
          {EN && <span className="muted" style={{ display: 'block', maxWidth: 180, marginInline: 'auto' }}>{t(phrase)}</span>}
          <span className="muted num">{full ? t('اكتملت، زادك الله') : state.target ? t('من {0}', num(state.target)) : ' '}</span>
        </span>
      </button>
      <div className="choices">
        <Glide className="glass segmented" role="radiogroup" label={t('العدد')} index={TARGETS.findIndex((n) => n === state.target)}>
          {TARGETS.map((n) => <button key={n} data-g className="num" role="radio" aria-checked={state.target === n} onClick={() => tasbih.set({ ...state, target: n, count: 0 })}>{n ? num(n) : t('مفتوح')}</button>)}
        </Glide>
        <Glide className="glass segmented stones" role="radiogroup" label={t('حجر المسبحة')} index={STONES.indexOf(state.stone)}>
          {STONES.map((s) => <button key={s} data-g role="radio" aria-checked={state.stone === s} aria-label={NAMES[s]} onClick={() => tasbih.set({ ...state, stone: s })}><i style={{ background: `radial-gradient(circle at 34% 28%, #fff 0 7%, ${LOOKS[s]} 82%)` }} /></button>)}
        </Glide>
      </div>
      <p className="muted num" style={{ textAlign: 'center', minHeight: 24 }}>{state.total > 0 && t('مجموع تسبيحك {0}', num(state.total))}</p>
    </div>
  )
}

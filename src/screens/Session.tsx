import { DIR, t } from '../lib/i18n'
import { Check, ChevronLeft, ChevronRight, Heart, Info, RotateCcw, Send, Undo2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { dayIn } from '../../shared/streak'
import { ayat } from '../lib/content'
import { count, num } from '../lib/format'
import { hadithUrl, loadAdhkar, type Dhikr, type DhikrSet } from '../lib/quran'
import { buzz, change, doneCount, favourites, progress, setCount, settings, toggleFavourite } from '../lib/state'
import { useStore } from '../lib/store'
import { Lantern, Ring } from '../ui/bits'
import { useBack } from '../ui/nav'
import { openGift } from '../ui/give'
import { useData, useNow } from '../ui/hooks'
import { Sheet } from '../ui/Sheet'
import { useMood } from '../ui/mood'
import { useTapAnywhere, when } from '../ui/tapAnywhere'

const LIGHT: Record<string, { alt: number; evening: boolean }> = {
  morning: { alt: 3, evening: false },
  evening: { alt: -2.5, evening: true },
  sleep: { alt: -20, evening: true },
  prayer: { alt: -9, evening: false },
  duas: { alt: -9, evening: true },
}

function Text({ d, size }: { d: Dhikr; size: number }) {
  const { data } = useData(`dhikr:${d.id}`, () => (d.ayat ? ayat(...d.ayat) : Promise.resolve(d.text ?? '')))
  const long = (data?.length ?? 0) > 420
  return (
    <p lang="ar" dir="rtl" className={d.ayat ? 'ayah' : 'dhikr'} style={{ fontSize: size * (long ? 0.86 : 1) }}>
      {data}
    </p>
  )
}

function Player({ set }: { set: DhikrSet }) {
  const [query, setQuery] = useSearchParams()
  const navigate = useNavigate()
  const leave = useBack('/adhkar')
  const { place, dhikrSize, tapTried } = useStore(settings)
  const day = dayIn(place.tz, useNow(60_000))
  const done = useStore(progress)
  const saved = useStore(favourites)
  const n = set.items.length
  const counted = set.id !== 'duas'
  const doneOf = (d: Dhikr) => Math.min(d.repeat, doneCount(done, day, set.id, d.id))
  const asked = Number(query.get('at'))
  const [i, setI] = useState(() => {
    if (Number.isInteger(asked) && asked >= 1 && asked <= n) return asked - 1
    if (!counted) return 0
    const open = set.items.findIndex((d) => doneOf(d) < d.repeat)
    return open < 0 ? 0 : open
  })
  const [dir, setDir] = useState(1)
  const [source, setSource] = useState(false)
  const timer = useRef(0)
  const act = useRef(() => {})
  const { area, click, pause, resting } = useTapAnywhere(() => act.current())
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useMood(LIGHT[set.id] ?? null, 0.42)

  const end = i >= n
  const go = (to: number) => {
    window.clearTimeout(timer.current)
    if (to >= n) pause()
    setDir(to > i ? 1 : -1)
    setI(Math.max(0, Math.min(n, to)))
    if (query.has('at')) setQuery({}, { replace: true })
  }
  const d = end ? null : set.items[i]
  const have = d ? doneOf(d) : 0
  const undo = () => {
    if (!d || have === 0) return
    window.clearTimeout(timer.current)
    setCount(day, set.id, d.id, have - 1)
    buzz()
  }
  const tap = () => {
    if (!d) return
    if (!tapTried) change({ tapTried: true })
    if (!counted || have >= d.repeat) return go(i + 1)
    setCount(day, set.id, d.id, have + 1)
    if (have + 1 >= d.repeat) {
      pause()
      buzz([12, 50, 20])
      timer.current = window.setTimeout(() => {
        setDir(1)
        setI((c) => (c === i ? c + 1 : c))
      }, 420)
    } else buzz()
  }
  const key = useRef({ tap, go, i, leave, source })
  useLayoutEffect(() => {
    act.current = tap
    key.current = { tap, go, i, leave, source }
  })
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const k = key.current
      if (k.source || document.querySelector('.sheet')) return
      const onButton = (e.target as HTMLElement).closest('button,a')
      if (e.key === 'ArrowLeft') k.go(k.i + DIR)
      else if (e.key === 'ArrowRight') k.go(k.i - DIR)
      else if (e.key === 'Escape') k.leave()
      else if (e.key === ' ' && !onButton) k.tap()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const ref = d ? `d:${set.id}/${d.id}` : `s:${set.id}`
  const liked = saved.includes(ref)
  return (
    <div
      className="session"
      {...area}
      onClickCapture={(e) => {
        // A run of taps that goes on past the last dhikr must not press what appears under the finger.
        if (!end || !resting(when(e.timeStamp))) return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div className="segments" role="progressbar" aria-label={set.title} aria-valuemin={0} aria-valuemax={n} aria-valuenow={Math.min(i, n)}>
        {set.items.map((x, k) => {
          const v = counted ? doneOf(x) / x.repeat : k <= i ? 1 : 0
          return <i key={x.id} style={{ '--v': v } as React.CSSProperties} />
        })}
      </div>
      <div className="bar" style={{ padding: '10px var(--gutter) 0' }}>
        <button className="round glass" onClick={leave} aria-label={t('إغلاق')}><X size={22} /></button>
        <b className="heading">{set.title}</b>
        {d ? <button className="round glass" onClick={() => toggleFavourite(ref)} aria-pressed={liked} aria-label={t('حفظ في محفوظاتك')}><Heart size={20} fill={liked ? 'currentColor' : 'none'} /></button> : <span className="round" />}
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={i}
            custom={dir}
            style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}
            variants={{ in: (v: number) => ({ opacity: 0, x: -v * DIR * 70 }), on: { opacity: 1, x: 0 }, out: (v: number) => ({ opacity: 0, x: v * DIR * 70, transition: { duration: 0.18 } }) }}
            initial="in"
            animate="on"
            exit="out"
            transition={{ type: 'spring', bounce: 0, duration: 0.42 }}
            data-sideways
            drag="x"
            dragDirectionLock
            dragSnapToOrigin
            dragElastic={0.5}
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, info) => {
              const throwTo = (info.offset.x + info.velocity.x * 0.2) * DIR
              if (throwTo > 90) go(i + 1)
              else if (throwTo < -90 && i > 0) go(i - 1)
            }}
          >
            {d ? (
              <div className="text" tabIndex={0}>
                <div>
                  {d.when && <h1 style={{ fontSize: '1.2rem' }}>{d.when}</h1>}
                  <Text d={d} size={dhikrSize} />
                  {d.english && <p className="english" lang="en" style={{ maxWidth: 520, marginInline: 'auto', textAlign: 'center' }}>{d.english}</p>}
                  {d.fadl && <p className="lead" style={{ maxWidth: 460, marginInline: 'auto' }}>{d.fadl}</p>}
                </div>
              </div>
            ) : (
              <div className="lantern-big" style={{ margin: 'auto', gap: 18, padding: 24 }}>
                <Lantern lit size={96} />
                <h1 className="title" style={{ marginTop: 26 }}>{counted ? t('تقبّل الله منك') : t('انتهت الأدعية')}</h1>
                <p className="lead">{counted ? t('ذكّر بها صاحبا، فتجتمعان على الذكر كل يوم.') : t('شارك دعاء منها مع من تحب.')}</p>
                <button className="btn amber" onClick={() => openGift(ref)}><Send size={18} className="flip" />{t(' ذكّر صاحبك')}</button>
                <button className="btn soft" onClick={() => navigate('/adhkar', { replace: true })}>{t('تم')}</button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      {d && (
        <div className="count">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button className="chip" onClick={() => setSource(true)}><Info size={16} /> <span className="clip">{d.takhrij.replace(/^(رواه|Narrated by) /, '').split(/[،,]/)[0]}</span></button>
            <button className="chip" onClick={() => openGift(ref)}><Send size={15} className="flip" />{t(' إرسال')}</button>
            {counted && <button className="chip" style={{ visibility: have > 0 ? undefined : 'hidden' }} onClick={undo} aria-label={t('تراجع')}><Undo2 size={17} /></button>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <button className="round" onClick={() => go(i - 1)} disabled={i === 0} aria-label={t('السابق')}><ChevronRight size={26} /></button>
            <button className="counter press" data-tap onClick={click} aria-label={counted ? t('{0} من {1}. اضغط للعد', num(have), num(d.repeat)) : t('التالي')}>
              <Ring value={counted ? have / d.repeat : (i + 1) / n} size={132} width={6} color="var(--amber)" />
              <span className="glass" style={{ display: 'grid', placeItems: 'center' }}>
                {!counted ? <ChevronLeft size={38} /> : have >= d.repeat ? <Check size={42} /> : <b className="num" aria-hidden>{num(d.repeat - have)}</b>}
              </span>
            </button>
            <button className="round" onClick={() => go(i + 1)} aria-label={t('التالي')}><ChevronLeft size={26} /></button>
          </div>
          <span className="muted num" aria-live="polite">{!tapTried ? (counted ? t('المس أي مكان في الشاشة للعد') : t('المس أي مكان للدعاء التالي')) : counted ? (d.repeat === 1 ? t('مرة واحدة') : count(d.repeat, 'مرة', 'مرتان', 'مرات', 'مرة')) : t('{0} من {1}', num(i + 1), num(n))}</span>
        </div>
      )}
      <Sheet open={source && !!d} onClose={() => setSource(false)} title={t('المصدر')}>
        {d && (
          <>
            <p style={{ fontSize: '1.08rem' }}>{d.takhrij}</p>
            <p>{t('الدرجة: {0}', d.grade)}</p>
            {d.enc && <a className="btn soft block" href={hadithUrl(d.enc)} target="_blank" rel="noreferrer">{t('الشرح في موسوعة الأحاديث النبوية')}</a>}
            {counted && <button className="btn soft block" onClick={() => { setCount(day, set.id, d.id, 0); setSource(false) }}><RotateCcw size={18} />{t(' أعد عدّ هذا الذكر')}</button>}
          </>
        )}
      </Sheet>
    </div>
  )
}

export default function Session() {
  const { set } = useParams()
  const { data, error, retry } = useData('adhkar', loadAdhkar)
  if (error) return <div className="empty" style={{ marginTop: '30vh' }}><p>{t('تعذّر تحميل الأذكار.')}</p><button className="btn" onClick={retry}>{t('إعادة المحاولة')}</button></div>
  if (!data) return null
  const found = data.find((s) => s.id === set)
  return found ? <Player key={found.id} set={found} /> : <Navigate to="/adhkar" replace />
}

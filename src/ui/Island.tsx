import { t } from '../lib/i18n'
import { ChevronDown, Moon, Pause, Play, Repeat, SkipBack, SkipForward, TriangleAlert, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { audio, listening, player$, sleep } from '../lib/audio'
import { clockText, countdown, num } from '../lib/format'
import { hush, notice } from '../lib/island'
import { PRAYER_NAMES, prayerState } from '../lib/prayer'
import { pageOf, placeOf, surahName, surahTitle } from '../lib/quran'
import { reciterName } from '../lib/reciters'
import { settings } from '../lib/state'
import { useSelect, useStore } from '../lib/store'
import { useNow } from './hooks'

const SPRING = { type: 'spring', bounce: 0.22, duration: 0.52 } as const

function Wave({ on }: { on: boolean }) {
  return (
    <span className={on ? 'wave on' : 'wave'} aria-hidden>
      <i /><i /><i /><i />
    </span>
  )
}

/** Seconds left. They turn here alone: anything larger that is drawn every second holds back a screen on its way in. */
function Left({ to }: { to: Date }) {
  return <>{countdown(Math.max(0, to.getTime() - useNow(1000).getTime()))}</>
}

/** Where the recitation is, several times a second, so it is drawn apart from the capsule around it. */
function Place() {
  const { surah, at, length } = useStore(audio)
  if (surah && length > 0) return <Seek at={at} length={length} />
  return (
    <div className="track">
      <i style={{ transform: `scaleX(${at})` }} />
    </div>
  )
}

/** The surah from its start to its end. The finger moves it, and the sound follows when the finger lifts. */
function Seek({ at, length }: { at: number; length: number }) {
  const [held, setHeld] = useState<number | null>(null)
  const shown = held ?? at
  const time = (s: number) => {
    const [h, m, x] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60]
    const p = (v: number) => String(v).padStart(2, '0')
    return num(h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`)
  }
  const done = () => {
    if (held === null) return
    player$.seek(held)
    setHeld(null)
  }
  return (
    <div className="seek" dir="ltr">
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={shown}
        style={{ '--v': `${shown * 100}%` } as CSSProperties}
        aria-label={t('موضع التلاوة')}
        aria-valuetext={t('{0} من {1}', time(shown * length), time(length))}
        onChange={(e) => setHeld(Number(e.target.value))}
        onPointerUp={done}
        onPointerCancel={() => setHeld(null)}
        onKeyUp={done}
        onBlur={done}
      />
      <span className="num">{time(shown * length)}</span>
      <span className="num">{time(length)}</span>
    </div>
  )
}

/** The capsule at the top of the app: messages first, then the recitation, then a prayer that is about to begin. */
export function Island() {
  const note = useStore(notice)
  const id = useSelect(audio, (a) => a.id)
  const error = useSelect(audio, (a) => a.error)
  const sounding = useSelect(audio, (a) => a.playing)
  const heard = useSelect(audio, (a) => a.playing && !a.loading)
  const repeat = useSelect(audio, (a) => a.repeat)
  const turn = useSelect(audio, (a) => a.turn)
  const s = useStore(settings)
  const now = useNow(10_000)
  const rest = useStore(sleep)
  const [wide, setWide] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  const playing = id !== null
  if (!playing && wide) setWide(false)
  useEffect(() => {
    if (!wide) return
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setWide(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setWide(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [wide])

  const { next } = prayerState(now, s.place, s)
  const soon = s.placeChosen && next.at.getTime() - now.getTime() < 15 * 60_000
  const view = note ? 'note' : playing ? (wide ? 'full' : 'audio') : soon ? 'prayer' : null
  const at = id === null ? null : placeOf(id)
  // Headings that would sit under the capsule step aside while it stays.
  const resting = view === 'audio' || view === 'prayer'
  useEffect(() => {
    document.documentElement.toggleAttribute('data-island', resting)
    return () => document.documentElement.removeAttribute('data-island')
  }, [resting])

  return (
    <div className="island-wrap">
      <AnimatePresence>
        {view && (
          <motion.div
            ref={box}
            className="island"
            layout
            initial={{ opacity: 0, scale: 0.6, y: -16, borderRadius: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0, borderRadius: view === 'full' ? 34 : 27 }}
            exit={{ opacity: 0, scale: 0.6, y: -16 }}
            transition={SPRING}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={view === 'note' ? `note-${note?.key}` : view}
                layout="position"
                initial={{ opacity: 0, filter: 'blur(8px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(8px)', transition: { duration: 0.12 } }}
                transition={{ duration: 0.25, delay: 0.06 }}
              >
                {view === 'note' && note && (
                  <div className="note" role="status">
                    {note.icon}
                    <div>
                      <b>{note.title}</b>
                      {note.detail && <small>{note.detail}</small>}
                    </div>
                    {note.action && (
                      <button
                        onClick={() => {
                          hush()
                          note.action?.run()
                        }}
                      >
                        {note.action.label}
                      </button>
                    )}
                  </div>
                )}
                {view === 'audio' && at && (
                  <button className="compact" onClick={() => setWide(true)} aria-label={t('التلاوة: {0}، الآية {1}. افتح أزرار التحكم', surahTitle(at.surah), num(at.ayah))}>
                    {error ? <TriangleAlert size={17} color="var(--bad)" /> : <Wave on={heard} />}
                    <span>{error ? t('تعذّر تشغيل التلاوة') : `${surahName(at.surah)} ${num(at.ayah)}`}</span>
                  </button>
                )}
                {view === 'prayer' && (
                  <button className="compact" onClick={() => navigate('/prayer')}>
                    <span>{t(PRAYER_NAMES[next.key])}</span>
                    <span className="num" style={{ color: 'var(--amber)' }} title={clockText(next.at, s.place.tz)}>
                      <Left to={next.at} />
                    </span>
                  </button>
                )}
                {view === 'full' && at && id !== null && (
                  <div className="full">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <button
                        style={{ flex: 1, minWidth: 0 }}
                        onClick={() => {
                          setWide(false)
                          navigate(`/mushaf/${pageOf(id)}`)
                        }}
                      >
                        <b style={{ display: 'block', fontSize: '1.08rem' }}>
                          {t('{0}، {1}', surahTitle(at.surah), num(at.ayah))}
                        </b>
                        {!error && s.each > 1 && <small className="num" style={{ opacity: 0.75 }}>{t('المرة {0} من {1}', num(turn), num(s.each))}</small>}
                        {error && <small style={{ color: 'var(--bad)' }}>{t('تحقق من الاتصال ثم اضغط تشغيل')}</small>}
                      </button>
                      <Wave on={heard} />
                    </div>
                    <div className="choices-row">
                    <button
                      className="voice"
                      onClick={() => {
                        setWide(false)
                        listening.set('change')
                      }}
                      aria-label={t('غيّر القارئ، الآن {0}', reciterName(s.reciter))}
                    >
                      {reciterName(s.reciter)}
                      <ChevronDown size={16} aria-hidden />
                    </button>
                    {rest !== null && (
                      <button className="voice" onClick={() => sleep.set(null)} aria-label={t('إلغاء مؤقت النوم')}>
                        <Moon size={15} aria-hidden />
                        <span className="num">{rest === 'surah' ? t('آخر السورة') : t('{0} د', num(Math.max(1, Math.ceil((rest - now.getTime()) / 60_000))))}</span>
                      </button>
                    )}
                    </div>
                    <Place />
                    <div className="controls" dir="ltr">
                      <button onClick={player$.repeat} aria-pressed={repeat} aria-label={t('تكرار المقطع')}>
                        <Repeat size={20} />
                      </button>
                      <button onClick={() => player$.step(-1)} aria-label={t('الآية السابقة')}>
                        <SkipBack size={24} fill="currentColor" />
                      </button>
                      <button onClick={player$.toggle} aria-label={sounding ? t('إيقاف مؤقت') : t('تشغيل')}>
                        {sounding ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" />}
                      </button>
                      <button onClick={() => player$.step(1)} aria-label={t('الآية التالية')}>
                        <SkipForward size={24} fill="currentColor" />
                      </button>
                      <button onClick={player$.stop} aria-label={t('إنهاء التلاوة')}>
                        <X size={22} />
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

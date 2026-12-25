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
import { useStore } from '../lib/store'
import { useNow } from './hooks'

const SPRING = { type: 'spring', bounce: 0.22, duration: 0.52 } as const

function Wave({ on }: { on: boolean }) {
  return (
    <span className={on ? 'wave on' : 'wave'} aria-hidden>
      <i /><i /><i /><i />
    </span>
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
  const a = useStore(audio)
  const s = useStore(settings)
  const now = useNow(1000)
  const rest = useStore(sleep)
  const [wide, setWide] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  const playing = a.id !== null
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
  const at = a.id === null ? null : placeOf(a.id)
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
                    {a.error ? <TriangleAlert size={17} color="var(--bad)" /> : <Wave on={a.playing && !a.loading} />}
                    <span>{a.error ? t('تعذّر تشغيل التلاوة') : `${surahName(at.surah)} ${num(at.ayah)}`}</span>
                  </button>
                )}
                {view === 'prayer' && (
                  <button className="compact" onClick={() => navigate('/prayer')}>
                    <span>{t(PRAYER_NAMES[next.key])}</span>
                    <span className="num" style={{ color: 'var(--amber)' }} title={clockText(next.at, s.place.tz)}>
                      {countdown(next.at.getTime() - now.getTime())}
                    </span>
                  </button>
                )}
                {view === 'full' && at && a.id !== null && (
                  <div className="full">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <button
                        style={{ flex: 1, minWidth: 0 }}
                        onClick={() => {
                          setWide(false)
                          navigate(`/mushaf/${pageOf(a.id ?? 1)}`)
                        }}
                      >
                        <b style={{ display: 'block', fontSize: '1.08rem' }}>
                          {t('{0}، {1}', surahTitle(at.surah), num(at.ayah))}
                        </b>
                        {!a.error && s.each > 1 && <small className="num" style={{ opacity: 0.75 }}>{t('المرة {0} من {1}', num(a.turn), num(s.each))}</small>}
                        {a.error && <small style={{ color: 'var(--bad)' }}>{t('تحقق من الاتصال ثم اضغط تشغيل')}</small>}
                      </button>
                      <Wave on={a.playing && !a.loading} />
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
                    {a.surah && a.length > 0 ? (
                      <Seek at={a.at} length={a.length} />
                    ) : (
                      <div className="track">
                        <i style={{ transform: `scaleX(${a.at})` }} />
                      </div>
                    )}
                    <div className="controls" dir="ltr">
                      <button onClick={player$.repeat} aria-pressed={a.repeat} aria-label={t('تكرار المقطع')}>
                        <Repeat size={20} />
                      </button>
                      <button onClick={() => player$.step(-1)} aria-label={t('الآية السابقة')}>
                        <SkipBack size={24} fill="currentColor" />
                      </button>
                      <button onClick={player$.toggle} aria-label={a.playing ? t('إيقاف مؤقت') : t('تشغيل')}>
                        {a.playing ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" />}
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

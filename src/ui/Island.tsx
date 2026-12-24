import { t } from '../lib/i18n'
import { ChevronDown, Pause, Play, Repeat, SkipBack, SkipForward, TriangleAlert, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { audio, listening, player$, reciterName } from '../lib/audio'
import { clockText, countdown, num } from '../lib/format'
import { hush, notice } from '../lib/island'
import { PRAYER_NAMES, prayerState } from '../lib/prayer'
import { pageOf, placeOf, surahName, surahTitle } from '../lib/quran'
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

/** The capsule at the top of the app: messages first, then the recitation, then a prayer that is about to begin. */
export function Island() {
  const note = useStore(notice)
  const a = useStore(audio)
  const s = useStore(settings)
  const now = useNow(1000)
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
                        {a.error && <small style={{ color: 'var(--bad)' }}>{t('تحقق من الاتصال ثم اضغط تشغيل')}</small>}
                      </button>
                      <Wave on={a.playing && !a.loading} />
                    </div>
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
                    <div className="track">
                      <i style={{ transform: `scaleX(${a.at})` }} />
                    </div>
                    <div className="controls" dir="ltr">
                      <button onClick={player$.repeat} aria-pressed={a.repeat} aria-label={t('تكرار المقطع')}>
                        <Repeat size={20} />
                      </button>
                      <button onClick={player$.previous} aria-label={t('الآية السابقة')}>
                        <SkipBack size={24} fill="currentColor" />
                      </button>
                      <button onClick={player$.toggle} aria-label={a.playing ? t('إيقاف مؤقت') : t('تشغيل')}>
                        {a.playing ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" />}
                      </button>
                      <button onClick={player$.next} aria-label={t('الآية التالية')}>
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

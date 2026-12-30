import { ChevronRight, Eye, EyeOff, List, Pause, Play, Search, SlidersHorizontal, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { audio, listening, player$, readyTimes } from '../lib/audio'
import type { Ink } from '../lib/glyphs'
import { t } from '../lib/i18n'
import { AYAT, firstOnPage, isPage, loadLayout, loadText, PAGES, pageOf } from '../lib/quran'
import { reading, settings } from '../lib/state'
import { useSelect, useStore } from '../lib/store'
import { Glide } from '../ui/Glide'
import { useData, useMedia } from '../ui/hooks'
import { IndexSheet } from '../ui/IndexSheet'
import { useLook } from '../ui/mode'
import { useMood } from '../ui/mood'
import { AyahMenu } from '../ui/mushaf/AyahMenu'
import { Leaf, Waiting } from '../ui/mushaf/Leaf'
import { useMarking, type Selection } from '../ui/mushaf/useMarking'
import { useTurning } from '../ui/mushaf/useTurning'
import { chrome, Front, isTab, trail, useBack } from '../ui/nav'
import { ReaderSheet } from '../ui/ReaderSheet'
import { TafsirSheet } from '../ui/TafsirSheet'

function Book({ page }: { page: number }) {
  const navigate = useNavigate()
  const back = useBack('/')
  // Opened from a friend or a search elsewhere, the page offers the way back; opened from its tab it does not need one.
  const [guest] = useState(() => {
    const from = trail.list.at(-1)?.pathname
    return trail.list.length > 0 && !!from && !isTab(from)
  })
  const front = useContext(Front)
  const bars = useStore(chrome)
  const [query] = useSearchParams()
  const s = useStore(settings)
  const nightly = useMedia('(prefers-color-scheme: dark)')
  const look = useLook()
  const two = useMedia('(min-width: 1060px) and (min-aspect-ratio: 5/4)')
  const ink: Ink = s.paper !== 'auto' ? s.paper : look === 'night' ? 'dark' : look === 'comfort' ? 'sepia' : look === 'light' || !nightly ? 'light' : 'dark'
  const layout = useData('layout', loadLayout)
  const text = useData('text', loadText).data
  const playing = useSelect(audio, (a) => a.id)
  const sounding = useSelect(audio, (a) => a.playing || a.loading)
  useMood(null, 0, true)

  const per = two ? 2 : 1
  const spreads = Math.ceil(PAGES / per)
  const target = Math.floor((page - 1) / per)
  const roll = useRef<HTMLDivElement>(null)
  const [sel, setSel] = useState<Selection | null>(null)
  const [tafsir, setTafsir] = useState<[number, number] | null>(null)
  const [sheet, setSheet] = useState<'options' | 'index' | 'search' | null>(null)

  // Memorising: every ayah is hidden until it is tapped or asked for.
  const [seen, setSeen] = useState<ReadonlySet<number> | null>(null)
  const uncover = (id: number) =>
    setSeen((was) => {
      const now = new Set(was)
      if (!now.delete(id)) now.add(id)
      return now
    })
  /** The first hidden ayah of the pages on show, or null when all are uncovered. */
  const nextHidden = () => {
    if (!seen) return null
    const start = firstOnPage(at * per + 1)
    const end = at * per + per < PAGES ? firstOnPage(at * per + per + 1) - 1 : AYAT
    for (let id = start; id <= end; id++) if (!seen.has(id)) return id
    return null
  }

  // A linked ayah glows for a moment so the eye finds it.
  const linked = Number(query.get('ayah')) || 0
  const [faded, setFaded] = useState(0)
  const glow = linked !== faded ? linked : 0
  useEffect(() => {
    if (!linked) return
    const t = window.setTimeout(() => setFaded(linked), 3200)
    return () => window.clearTimeout(t)
  }, [linked])

  // The bars over the page wear the colour of its paper.
  useEffect(() => {
    if (!front) return
    document.documentElement.dataset.paper = ink
    return () => {
      delete document.documentElement.dataset.paper
    }
  }, [ink, front])

  // Reading takes the whole screen: the bars leave, and every line glides to its new place.
  const before = useRef<Map<Element, DOMRect> | null>(null)
  const parts = () => [...(roll.current?.querySelectorAll('.spread:not([inert]) :is(.line, .folio)') ?? [])]
  const unmark = useCallback(() => setSel(null), [])
  const showBars = useCallback((on: boolean) => {
    if (chrome.get() === on) return
    before.current = new Map(parts().map((n) => [n, n.getBoundingClientRect()]))
    setSel(null)
    chrome.set(on)
  }, [])
  useLayoutEffect(() => {
    const was = before.current
    before.current = null
    if (!was || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const n of parts()) {
      const a = was.get(n)
      for (const old of n.getAnimations()) old.cancel()
      const b = n.getBoundingClientRect()
      if (!a || !b.width) continue
      const dx = a.left + a.width / 2 - b.left - b.width / 2
      const dy = a.top + a.height / 2 - b.top - b.height / 2
      n.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.32,.72,0,1)' })
    }
  }, [bars])
  useEffect(() => () => chrome.set(true), [])

  const ready = !!layout.data
  const go = useCallback((to: number) => navigate(`/mushaf/${Math.min(PAGES, Math.max(1, to))}`, { replace: true }), [navigate])

  const { at, atRef, sheetOf, swallow, marked, hand } = useTurning({ roll, per, spreads, target, front, ready, go, showBars, unmark })

  // A tap on an ayah is heard from that ayah at once.
  useEffect(() => void readyTimes(s.reciter), [s.reciter])

  // Looking up one ayah does not move the reader's place; opening a surah or turning a page does.
  const visiting = linked > 0 && !query.has('read')
  useEffect(() => {
    if (!visiting) reading.set({ page, at: Date.now() })
  }, [page, visiting])

  // While reciting, turn the page together with the reciter, unless the reader has moved elsewhere.
  const previous = useRef<number | null>(null)
  useEffect(() => {
    const was = previous.current
    previous.current = playing
    if (playing === null || was === null || playing === was) return
    const spreadOf = (id: number) => Math.floor((pageOf(id) - 1) / per)
    if (spreadOf(was) === atRef.current && spreadOf(playing) !== atRef.current) go(pageOf(playing))
  }, [playing, per, go, atRef])

  const select = useMarking({ roll, ready, sel, setSel, marked, swallow, sheetOf })

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('.sheet')) return
      if (e.key === 'ArrowLeft') go((atRef.current + 1) * per + 1)
      else if (e.key === 'ArrowRight') go((atRef.current - 1) * per + 1)
      else if (e.key === 'Escape') setSel(null)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [go, per, atRef])

  const shown = useMemo(() => [at - 1, at, at + 1].filter((i) => i >= 0 && i < spreads), [at, spreads])
  const [from, to] = sel ? [sel.from, sel.to] : glow ? [glow, glow] : [0, 0]

  return (
    <div className={`reader paper ${ink}`} data-bars={bars || undefined} data-guest={guest || undefined} data-memorise={seen ? '' : undefined}>
      {guest && <button className="ctl" onClick={back} aria-label={t('رجوع')}><ChevronRight size={25} /></button>}
      {layout.error ? (
        <div className="empty" style={{ margin: 'auto', color: 'inherit' }}>
          <p>{t('تعذّر فتح المصحف. تحقق من الاتصال.')}</p>
          <button className="btn" style={{ background: 'var(--t)', color: 'var(--p)' }} onClick={layout.retry}>{t('إعادة المحاولة')}</button>
        </div>
      ) : (
        <div
          className="leaves"
          ref={roll}
          dir="rtl"
          tabIndex={-1}
          {...hand}
          onDragStart={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            if (performance.now() < swallow.current) return
            const node = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')
            if (node && seen) uncover(Number(node.dataset.a))
            else if (node) select(node)
            else if (sel) setSel(null)
            else showBars(!bars)
          }}
          onKeyDown={(e) => {
            const node = e.target as HTMLElement
            if ((e.key === 'Enter' || e.key === ' ') && node.dataset.a) {
              e.preventDefault()
              if (seen) uncover(Number(node.dataset.a))
              else select(node)
            }
          }}
        >
          {!layout.data && <div className="spread"><section className="leaf"><Waiting /></section></div>}
          {layout.data &&
              shown.map((i) => (
                <div key={i} data-spread={i} className={two ? 'spread two' : 'spread'} inert={i !== at}>
                  {Array.from({ length: per }, (_, k) => i * per + k + 1).filter(isPage).map((p) => (
                    <Leaf key={p} page={p} lines={layout.data[p - 1]} text={text} ink={ink} tajweed={s.tajweed} from={from} to={to} playing={playing ?? 0} seen={seen} />
                  ))}
                </div>
              ))}
        </div>
      )}
      <AnimatePresence initial={false}>
        {bars && (
          <motion.div key="tools" className="deck" initial={{ transform: 'translateY(190px)' }} animate={{ transform: 'translateY(0px)' }} exit={{ transform: 'translateY(190px)' }} transition={{ type: 'spring', bounce: 0, duration: 0.42 }}>
            <Glide clear className="liquid tools-bar" index={-1} role="toolbar" label={t('أدوات القراءة')}>
              {seen ? (
                <button
                  data-g
                  onClick={() => {
                    const id = nextHidden()
                    if (id !== null) uncover(id)
                    else setSeen(new Set())
                  }}
                >
                  {nextHidden() === null ? <EyeOff size={18} /> : <Eye size={18} />}
                  {nextHidden() === null ? t('أخفِ') : t('أظهر آية')}
                </button>
              ) : (
                <button data-g onClick={() => setSheet('index')}><List size={19} />{t('الفهرس')}</button>
              )}
              <button data-g onClick={() => (playing === null ? listening.set({ from: firstOnPage(page) }) : player$.toggle())}>
                {sounding ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
                {sounding ? t('إيقاف') : t('استماع')}
              </button>
              {seen ? (
                <button data-g onClick={() => setSeen(null)}><X size={18} />{t('إنهاء الحفظ')}</button>
              ) : (
                <>
                  <button data-g onClick={() => setSheet('search')}><Search size={18} />{t('بحث')}</button>
                  <button data-g onClick={() => setSheet('options')}><SlidersHorizontal size={18} />{t('خيارات')}</button>
                </>
              )}
            </Glide>
          </motion.div>
        )}
      </AnimatePresence>
      {!bars && <button className="reveal" onClick={() => showBars(true)} aria-label={t('إظهار الأدوات')} />}
      <AnimatePresence>
        {sel && !sel.busy && !tafsir && (
          <AyahMenu key="menu" sel={sel} change={setSel} close={() => setSel(null)} onTafsir={() => setTafsir([sel.from, sel.to])} />
        )}
      </AnimatePresence>
      <TafsirSheet range={tafsir} onClose={() => setTafsir(null)} />
      <ReaderSheet open={sheet === 'options'} onClose={() => setSheet(null)} page={page} onPage={(p) => { setSheet(null); go(p) }} onMemorise={() => { setSheet(null); setSel(null); setSeen(new Set()); showBars(true) }} />
      <IndexSheet open={sheet === 'index' || sheet === 'search'} search={sheet === 'search'} onClose={() => setSheet(null)} page={page} />
    </div>
  )
}

export default function Reader() {
  const raw = useParams().page
  // The tab opens the page itself, where reading stopped.
  const page = raw === undefined ? reading.get().page : /^\d{1,3}$/.test(raw) ? Number(raw) : 0
  return isPage(page) ? <Book page={page} /> : <Navigate to="/mushaf" replace />
}

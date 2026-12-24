import { EN, t } from '../lib/i18n'
import { Bookmark, BookText, ChevronRight, Copy, Headphones, Image as ImageIcon, Minus, Play, Plus, SlidersHorizontal, UserPlus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { formatRef, MAX_AYAT } from '../../shared/ref'
import { audio, player$ } from '../lib/audio'
import { ayahLabel } from '../lib/content'
import { num } from '../lib/format'
import { pageFont, type Ink, type PageFont } from '../lib/glyphs'
import { firstOnPage, isPage, juzOf, loadLayout, loadText, PAGES, pageOf, placeOf, SURAHS, surahName, surahTitle, type Line } from '../lib/quran'
import { social } from '../lib/social'
import { bookmarks, reading, settings, toggleBookmark } from '../lib/state'
import { useSelect, useStore } from '../lib/store'
import { Avatar } from '../ui/bits'
import { useBack } from '../ui/nav'
import { byNeed, copyRef, give, useShareImage } from '../ui/give'
import { useData, useMedia } from '../ui/hooks'
import { ReaderSheet } from '../ui/ReaderSheet'
import { useLook } from '../ui/mode'
import { useMood } from '../ui/mood'
import { TafsirSheet } from '../ui/TafsirSheet'

interface Selection {
  from: number
  to: number
  /** Where the finger was, for the menu to grow from. */
  x: number
  top: number
  bottom: number
}

const Star = () => (
  <svg width="1.1em" height="1.1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
    <rect x="5" y="5" width="14" height="14" />
    <rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)" />
  </svg>
)

interface LeafProps {
  page: number
  lines: Line[]
  text: string[] | null
  ink: Ink
  tajweed: boolean
  from: number
  to: number
  playing: number
}
const Leaf = memo(function Leaf({ page, lines, text, ink, tajweed, from, to, playing }: LeafProps) {
  const [state, setState] = useState<{ font: PageFont; ok: boolean } | null>(null)
  useEffect(() => {
    let live = true
    const { font, ready } = pageFont(page, ink, tajweed)
    ready.then(
      () => live && setState({ font, ok: true }),
      () => live && setState({ font, ok: false }),
    )
    return () => {
      live = false
    }
  }, [page, ink, tajweed])

  const first = firstOnPage(page)
  const last = page < PAGES ? firstOnPage(page + 1) - 1 : 6236
  const names = [...new Set([placeOf(first).surah, ...SURAHS.filter((s) => s.page === page)])].map(surahName)
  const seen = new Set<number>()
  const mark = (id: number) => (id >= from && id <= to ? 'sel' : id === playing ? 'now' : undefined)
  const label = (id: number) => {
    const { ayah } = placeOf(id)
    return t('الآية {0}{1}', num(ayah), text ? `: ${text[id - 1]}` : '')
  }
  const button = (id: number) => (seen.has(id) ? { 'aria-hidden': true } : (seen.add(id), { role: 'button', tabIndex: 0, 'aria-label': label(id) }))

  return (
    <section className="leaf" aria-label={t('صفحة {0}', num(page))}>
      <div className="running">
        <span>{names.map((n) => (EN ? n : t('سورة {0}', n))).slice(-2).join(t('، '))}</span>
        <span>{t('الجزء {0}', num(juzOf(first)))}</span>
      </div>
      <div className="lines">
        {state?.ok !== false ? (
          <div
            className="fit"
            style={{ fontFamily: state?.font.family, fontPalette: state?.font.palette, opacity: state ? 1 : 0, transition: 'opacity .25s' } as CSSProperties}
          >
            {lines.map((line, i) => {
              if (typeof line === 'string') {
                if (line === 'b') return <div key={i} className="line basmala">{text?.[0]}</div>
                const n = Number(line.slice(1))
                return (
                  <h2 key={i} className="line head" aria-label={surahTitle(SURAHS[n - 1])}>
                    <Star />
                    <b aria-hidden>{String(n).padStart(3, '0')}surah</b>
                    <Star />
                  </h2>
                )
              }
              const parts = []
              for (let k = 0; k < line.length; k += 2) {
                const id = line[k] as number
                parts.push(
                  <span key={id} data-a={id} className={mark(id)} {...button(id)}>
                    {line[k + 1]}
                  </span>,
                )
              }
              return <div key={i} className="line">{parts}</div>
            })}
          </div>
        ) : (
          // Without a connection the same verified words appear in the bundled typeface.
          <div className="fallback">
            {text &&
              Array.from({ length: last - first + 1 }, (_, i) => first + i).map((id) => {
                const { surah, ayah } = placeOf(id)
                return (
                  <span key={id}>
                    {ayah === 1 && (
                      <>
                        <b style={{ display: 'block', fontFamily: 'var(--ui)', fontSize: '.8em' }}>{surahTitle(surah)}</b>
                        {surah.n !== 1 && surah.n !== 9 && <span style={{ display: 'block' }}>{text[0]}</span>}
                      </>
                    )}
                    <span data-a={id} className={mark(id)} {...button(id)}>
                      {text[id - 1]} {num(ayah)}
                    </span>{' '}
                  </span>
                )
              })}
          </div>
        )}
      </div>
      <span className="folio num">{num(page)}</span>
    </section>
  )
})

function Menu({ sel, change, close, onTafsir }: { sel: Selection; change: (s: Selection) => void; close: () => void; onTafsir: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const state = useStore(social).state
  const saved = useStore(bookmarks).some((b) => b.id === sel.from)
  const image = useShareImage()
  const a = placeOf(sel.from)
  const b = placeOf(sel.to)
  const ref = formatRef({ kind: 'ayah', surah: a.surah.n, from: a.ayah, to: b.ayah })
  const friends = byNeed(state?.friends ?? [])

  // Opens on the side with more room and keeps clear of the edges.
  const [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' })
  const { x, top, bottom } = sel
  useLayoutEffect(() => {
    const el = box.current
    const area = el?.offsetParent
    if (!el || !area) return
    const [w, h] = [el.offsetWidth, el.offsetHeight]
    const above = top - h - 12 > 50
    // An ayah that fills the page leaves no free side, so the menu settles at the bottom.
    const y = above ? top - h - 12 : Math.min(bottom + 12, area.clientHeight - h - 60)
    const left = Math.min(Math.max(10, x - w / 2), area.clientWidth - w - 10)
    setPlace({ left, top: Math.max(50, y), transformOrigin: `${x - left}px ${above ? '100%' : '0%'}` })
  }, [x, top, bottom, friends.length])

  return (
    <motion.div
      ref={box}
      className="glass pop"
      role="dialog"
      aria-label={ayahLabel(a.surah.n, a.ayah, b.ayah)}
      style={place}
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.14 } }}
      transition={{ type: 'spring', bounce: 0.2, duration: 0.38 }}
    >
      <div className="head">
        <span>{ayahLabel(a.surah.n, a.ayah, b.ayah)}</span>
        <span className="range">
          <button onClick={() => change({ ...sel, to: sel.to - 1 })} disabled={sel.to === sel.from} aria-label={t('آية أقل')}><Minus size={18} /></button>
          <button onClick={() => change({ ...sel, to: sel.to + 1 })} disabled={b.ayah >= a.surah.ayat || sel.to - sel.from + 1 >= MAX_AYAT} aria-label={t('أضف الآية التالية')}><Plus size={18} /></button>
        </span>
      </div>
      <div className="people">
        {friends.map((f) => (
          <button
            key={f.id}
            aria-label={t('أرسل إلى {0}', f.name)}
            onClick={(e) => {
              const from = e.currentTarget.querySelector('.avatar')?.getBoundingClientRect()
              void give(ref, [f], from)
              close()
            }}
          >
            <Avatar name={f.name} hue={f.hue} size={50} ring={f.streak.mine ? 'done' : 'waiting'} />
            <span className="name">{f.name}</span>
          </button>
        ))}
        <Link to="/friends" aria-label={t('دعوة صاحب')}>
          <span className="avatar" style={{ width: 50, height: 50, background: 'var(--fill)' }}><UserPlus size={21} /></span>
          <span className="name">{friends.length ? t('دعوة') : t('ادعُ صاحبا')}</span>
        </Link>
      </div>
      <div className="acts">
        <button onClick={() => { player$.play(sel.from, sel.to > sel.from ? sel.to : a.surah.first + a.surah.ayat - 1); close() }}><Headphones size={21} />{t('استماع')}</button>
        <button onClick={onTafsir}><BookText size={21} />{t('تفسير')}</button>
        <button onClick={() => toggleBookmark(sel.from)} aria-pressed={saved}><Bookmark size={21} fill={saved ? 'currentColor' : 'none'} />{saved ? t('محفوظة') : t('حفظ')}</button>
        <button onClick={() => void image.run(ref)} disabled={image.busy}><ImageIcon size={21} />{t('صورة')}</button>
        <button onClick={() => { void copyRef(ref); close() }}><Copy size={20} />{t('نسخ')}</button>
      </div>
    </motion.div>
  )
}

function Book({ page }: { page: number }) {
  const navigate = useNavigate()
  const back = useBack('/mushaf')
  const [query] = useSearchParams()
  const s = useStore(settings)
  const nightly = useMedia('(prefers-color-scheme: dark)')
  const look = useLook()
  const two = useMedia('(min-width: 1060px) and (min-aspect-ratio: 5/4)')
  const ink: Ink = s.paper !== 'auto' ? s.paper : look === 'night' ? 'dark' : look === 'comfort' ? 'sepia' : look === 'light' || !nightly ? 'light' : 'dark'
  const layout = useData('layout', loadLayout)
  const text = useData('text', loadText).data
  const playing = useSelect(audio, (a) => a.id)
  const idle = playing === null
  useMood(null, 0, true)

  const per = two ? 2 : 1
  const spreads = Math.ceil(PAGES / per)
  const target = Math.floor((page - 1) / per)
  const roll = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(target)
  const atRef = useRef(target)
  const [sel, setSel] = useState<Selection | null>(null)
  const [tafsir, setTafsir] = useState<[number, number] | null>(null)
  const [options, setOptions] = useState(false)

  // A linked ayah glows for a moment so the eye finds it.
  const linked = Number(query.get('ayah')) || 0
  const [faded, setFaded] = useState(0)
  const glow = linked !== faded ? linked : 0
  useEffect(() => {
    if (!linked) return
    const t = window.setTimeout(() => setFaded(linked), 3200)
    return () => window.clearTimeout(t)
  }, [linked])

  const go = useCallback((to: number) => navigate(`/mushaf/${Math.min(PAGES, Math.max(1, to))}`, { replace: true }), [navigate])

  // The scroll position follows the address; `atRef` tells our own moves from outside ones.
  const width = useRef(0)
  useLayoutEffect(() => {
    const el = roll.current
    if (!el) return
    const jump = () => {
      if (el.clientWidth === width.current) return
      width.current = el.clientWidth
      el.scrollLeft = -atRef.current * el.clientWidth
    }
    width.current = 0
    jump()
    const o = new ResizeObserver(jump)
    o.observe(el)
    return () => o.disconnect()
  }, [per, layout.data])
  useEffect(() => {
    const el = roll.current
    if (target === atRef.current || !el) return
    const near = Math.abs(target - atRef.current) === 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    atRef.current = target
    setAt(target)
    setSel(null)
    el.scrollTo({ left: -target * el.clientWidth, behavior: near ? 'smooth' : 'instant' })
  }, [target, per])

  const settle = useRef(0)
  const onScroll = () => {
    const el = roll.current
    if (!el || el.clientWidth !== width.current) return
    setSel(null)
    const i = Math.min(spreads - 1, Math.max(0, Math.round(-el.scrollLeft / el.clientWidth)))
    if (i !== at) setAt(i)
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      if (i === atRef.current) return
      atRef.current = i
      go(i * per + 1)
    }, 110)
  }
  useEffect(() => () => window.clearTimeout(settle.current), [])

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
  }, [playing, per, go])

  const select = (node: HTMLElement) => {
    const id = Number(node.dataset.a)
    const area = roll.current?.parentElement?.getBoundingClientRect()
    if (!id || !area) return
    // Tapping the selected ayah again clears it.
    if (sel && sel.from === id && sel.to === id) return setSel(null)
    // The menu stays clear of the whole ayah, not only of the line that was touched.
    const all = [...(node.closest('.leaf') ?? node).querySelectorAll(`[data-a="${id}"]`)].map((n) => n.getBoundingClientRect())
    const r = node.getBoundingClientRect()
    setSel({
      from: id,
      to: id,
      x: r.left - area.left + r.width / 2,
      top: Math.min(...all.map((b) => b.top)) - area.top,
      bottom: Math.max(...all.map((b) => b.bottom)) - area.top,
    })
  }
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
  }, [go, per])

  const shown = useMemo(() => [at - 1, at, at + 1].filter((i) => i >= 0 && i < spreads), [at, spreads])
  const [from, to] = sel ? [sel.from, sel.to] : glow ? [glow, glow] : [0, 0]

  return (
    <div className={`reader paper ${ink}`}>
      <button className="ctl" style={{ top: 'calc(var(--top) + 6px)', insetInlineStart: 8 }} onClick={back} aria-label={t('رجوع إلى الفهرس')}><ChevronRight size={25} /></button>
      <button className="ctl" style={{ top: 'calc(var(--top) + 6px)', insetInlineEnd: 8 }} onClick={() => setOptions(true)} aria-label={t('خيارات القراءة')}><SlidersHorizontal size={21} /></button>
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
          onScroll={onScroll}
          onClick={(e) => {
            const node = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')
            if (node) select(node)
            else setSel(null)
          }}
          onKeyDown={(e) => {
            const node = e.target as HTMLElement
            if ((e.key === 'Enter' || e.key === ' ') && node.dataset.a) {
              e.preventDefault()
              select(node)
            }
          }}
        >
          <div className="roll" style={{ width: `${spreads * 100}%` }}>
            {layout.data &&
              shown.map((i) => (
                <div key={i} className={two ? 'spread two' : 'spread'} style={{ width: `${100 / spreads}%`, right: `${(i * 100) / spreads}%` }} inert={i !== at}>
                  {Array.from({ length: per }, (_, k) => i * per + k + 1).filter(isPage).map((p) => (
                    <Leaf key={p} page={p} lines={layout.data[p - 1]} text={text} ink={ink} tajweed={s.tajweed} from={from} to={to} playing={playing ?? 0} />
                  ))}
                </div>
              ))}
          </div>
        </div>
      )}
      {idle && (
        <button className="ctl" style={{ bottom: 'calc(max(var(--bottom), 10px) + 2px)', insetInlineStart: 8 }} onClick={() => player$.play(firstOnPage(page), 6236)} aria-label={t('استمع من أول الصفحة')}><Play size={20} fill="currentColor" /></button>
      )}
      <AnimatePresence>
        {sel && !tafsir && (
          <Menu key="menu" sel={sel} change={setSel} close={() => setSel(null)} onTafsir={() => setTafsir([sel.from, sel.to])} />
        )}
      </AnimatePresence>
      <TafsirSheet range={tafsir} onClose={() => setTafsir(null)} />
      <ReaderSheet open={options} onClose={() => setOptions(false)} page={page} onPage={(p) => { setOptions(false); go(p) }} />
    </div>
  )
}

export default function Reader() {
  const raw = useParams().page ?? ''
  const page = /^\d{1,3}$/.test(raw) ? Number(raw) : 0
  return isPage(page) ? <Book page={page} /> : <Navigate to="/mushaf" replace />
}

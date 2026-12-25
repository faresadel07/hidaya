import { EN, t } from '../lib/i18n'
import { Bookmark, BookText, ChevronRight, Copy, Headphones, Image as ImageIcon, List, Minus, Pause, Play, Plus, Search, SlidersHorizontal, UserPlus } from 'lucide-react'
import { animate, AnimatePresence, motion, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { memo, useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { formatRef, MAX_AYAT } from '../../shared/ref'
import { audio, listening, player$ } from '../lib/audio'
import { ayahLabel } from '../lib/content'
import { num } from '../lib/format'
import { pageFont, type Ink, type PageFont } from '../lib/glyphs'
import { firstOnPage, isPage, juzOf, loadLayout, loadText, PAGES, pageOf, placeOf, SURAHS, surahName, surahTitle, type Line } from '../lib/quran'
import { social } from '../lib/social'
import { bookmarks, buzz, reading, settings, toggleBookmark } from '../lib/state'
import { useSelect, useStore } from '../lib/store'
import { Avatar } from '../ui/bits'
import { steady } from '../ui/calm'
import { speedometer } from '../ui/physics'
import { makeTurn, type Turn } from '../ui/turn'
import { Glide } from '../ui/Glide'
import { IndexSheet } from '../ui/IndexSheet'
import { chrome, Front, isTab, trail, useBack } from '../ui/nav'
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
  /** The finger is still choosing, so the menu waits. */
  busy?: boolean
}

const Star = () => (
  <svg width="1.1em" height="1.1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
    <rect x="5" y="5" width="14" height="14" />
    <rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)" />
  </svg>
)

/** The shape of a page while it is on its way, so the paper is never blank. */
const Waiting = () => (
  <div className="waiting" role="status">
    <span className="sr">{t('تُفتح الصفحة')}</span>
    {Array.from({ length: 13 }, (_, i) => <i key={i} />)}
  </div>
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
  // A page is never left empty: when its font is slow to come, the words show in the bundled typeface until it does.
  const [late, setLate] = useState(false)
  useEffect(() => {
    let live = true
    const wait = window.setTimeout(() => setLate(true), 450)
    const load = () => {
      const { font, ready } = pageFont(page, ink, tajweed)
      ready.then(
        () => {
          if (!live) return
          window.removeEventListener('online', load)
          setState({ font, ok: true })
        },
        () => live && setState({ font, ok: false }),
      )
    }
    load()
    window.addEventListener('online', load)
    return () => {
      live = false
      window.removeEventListener('online', load)
      window.clearTimeout(wait)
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
        {!state && late && !text && <Waiting />}
        {state?.ok || (!state && !(late && text)) ? (
          <div
            className={state?.font.darkInk ? 'fit inverted' : 'fit'}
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
          // Without the font of the page the same verified words appear in the bundled typeface.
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
      className="liquid pop"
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
      <Glide className="acts" index={-1} role="group" label={t('خيارات')}>
        <button data-g onClick={() => { player$.play(sel.from, sel.to > sel.from ? sel.to : a.surah.first + a.surah.ayat - 1); close() }}><Headphones size={21} />{t('استماع')}</button>
        <button data-g onClick={onTafsir}><BookText size={21} />{t('تفسير')}</button>
        <button data-g onClick={() => toggleBookmark(sel.from)} aria-pressed={saved}><Bookmark size={21} fill={saved ? 'currentColor' : 'none'} />{saved ? t('محفوظة') : t('حفظ')}</button>
        <button data-g onClick={() => void image.run(ref)} disabled={image.busy}><ImageIcon size={21} />{t('صورة')}</button>
        <button data-g onClick={() => { void copyRef(ref); close() }}><Copy size={20} />{t('نسخ')}</button>
      </Glide>
    </motion.div>
  )
}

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
  const [at, setAt] = useState(target)
  const atRef = useRef(target)
  const [sel, setSel] = useState<Selection | null>(null)
  const [tafsir, setTafsir] = useState<[number, number] | null>(null)
  const [sheet, setSheet] = useState<'options' | 'index' | 'search' | null>(null)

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

  const go = useCallback((to: number) => navigate(`/mushaf/${Math.min(PAGES, Math.max(1, to))}`, { replace: true }), [navigate])

  // The page follows the address; `atRef` tells our own moves from outside ones.
  const count = useRef(spreads)
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  /** The sheet in the hand or on its way down. `dir` is 1 for the page after and -1 for the page before. */
  const sheetOf = useRef<{ dir: 1 | -1; turn: Turn; edge: MotionValue<number>; run?: AnimationPlaybackControls; undo: () => void } | null>(null)

  const lift = (dir: 1 | -1) => {
    const el = roll.current
    const i = atRef.current
    const spread = (k: number) => el?.querySelector<HTMLElement>(`[data-spread="${k}"]`) ?? null
    const [here, there] = [spread(i), spread(i + dir)]
    if (!el || !here || !there) return null
    setSel(null)
    // One page turns away whole. Of an open book the left page turns, and the next one is printed on its back.
    const [first, second] = dir > 0 ? [here, there] : [there, here]
    const front = two ? first.lastElementChild! : first
    const back = two ? second.firstElementChild : null
    const [a, b] = [front.getBoundingClientRect(), el.getBoundingClientRect()]
    const turn = makeTurn(el, front, back, { left: a.left - b.left, top: a.top - b.top, width: a.width, height: a.height })
    // What the sheet stands for is hidden, and the page it uncovers lies right below.
    const hidden = (two ? (dir > 0 ? here.lastElementChild : here.firstElementChild) : dir > 0 ? here : null) as HTMLElement | null
    if (hidden) hidden.style.visibility = 'hidden'
    there.style.zIndex = '2'
    return {
      turn,
      undo: () => {
        turn.remove()
        if (hidden) hidden.style.visibility = ''
        there.style.zIndex = ''
      },
    }
  }
  /** Takes the sheet by its edge; `height` is where along the page. */
  const take = (dir: 1 | -1) => {
    land()
    const up = lift(dir)
    if (!up) return null
    const wide = roll.current!.querySelector<HTMLElement>('.turning .sheet-of')!.offsetWidth
    const edge = motionValue(dir > 0 ? wide : up.turn.end)
    return (sheetOf.current = { dir, edge, ...up })
  }
  /** The sheet has arrived on the other side, or is back where it was. */
  const settle = (turned: boolean, byHand: boolean) => {
    const s = sheetOf.current
    if (!s) return
    s.run?.stop()
    if (!turned) {
      sheetOf.current = null
      s.undo()
      return
    }
    const i = atRef.current + s.dir
    atRef.current = i
    flushSync(() => setAt(i))
    sheetOf.current = null
    s.undo()
    go(i * per + 1)
    // Turning a page by hand means reading has begun.
    if (byHand && window.matchMedia('(hover: none)').matches) showBars(false)
  }
  const goal = useRef<{ turned: boolean; byHand: boolean } | null>(null)
  /** A sheet still falling lies down at once when the next one is taken. */
  const land = () => {
    const g = goal.current
    goal.current = null
    if (sheetOf.current) settle(g?.turned ?? false, g?.byHand ?? false)
  }
  const fall = (turned: boolean, byHand: boolean, lean: number, grip: number, speed: number, duration: number) => {
    const s = sheetOf.current
    if (!s) return
    goal.current = { turned, byHand }
    const wide = roll.current!.querySelector<HTMLElement>('.turning .sheet-of')!.offsetWidth
    const to = turned === s.dir > 0 ? s.turn.end : wide
    const draw = (v: number) => {
      steady(300)
      s.turn.set(Math.min(wide, v), lean, grip)
    }
    draw(s.edge.get())
    s.run = animate(s.edge, to, {
      type: 'spring',
      bounce: 0,
      duration,
      velocity: speed,
      restDelta: 0.5,
      onUpdate: draw,
      onComplete: () => sheetOf.current === s && land(),
    })
  }
  const place = (i: number) => {
    atRef.current = i
    setAt(i)
    setSel(null)
  }

  // An address from outside: the page beside turns by itself, a far one is simply there.
  const outside = useEffectEvent((to: number) => {
    const dir = to - atRef.current
    if (Math.abs(dir) !== 1 || still() || !front) {
      land()
      return place(to)
    }
    if (!take(dir as 1 | -1)) return place(to)
    fall(true, false, -0.12, (roll.current?.clientHeight ?? 700) * 0.8, 0, 0.85)
  })
  useEffect(() => {
    if (target !== atRef.current) outside(target)
  }, [target, per])
  // Turning the device in the hand changes what a spread is.
  useLayoutEffect(() => {
    if (count.current === spreads) return
    count.current = spreads
    sheetOf.current?.run?.stop()
    sheetOf.current?.undo()
    sheetOf.current = goal.current = null
    atRef.current = target
    setAt(target)
  }, [spreads, target])
  useEffect(() => () => sheetOf.current?.run?.stop(), [])

  // The finger on the paper.
  const hand = useRef<{ id: number; x: number; y: number; taken: boolean; wide: number; lean: number; grip: number; left: number; speed: ReturnType<typeof speedometer> } | null>(null)
  const marked = useRef(false)
  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || !layout.data) return
    const r = roll.current!.getBoundingClientRect()
    hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, taken: false, wide: r.width, lean: 0, grip: e.clientY - r.top, left: r.left, speed: speedometer() }
  }
  const onMove = (e: PointerEvent) => {
    const h = hand.current
    if (!h || h.id !== e.pointerId) return
    if (marked.current) return void (hand.current = null)
    const [dx, dy] = [e.clientX - h.x, e.clientY - h.y]
    if (!h.taken) {
      if (Math.hypot(dx, dy) < 9) return
      const dir = dx > 0 ? 1 : -1
      if (Math.abs(dx) < Math.abs(dy) * 1.15 || atRef.current + dir < 0 || atRef.current + dir >= spreads) return void (hand.current = null)
      h.taken = true
      e.currentTarget.setPointerCapture(e.pointerId)
      if (!still() && !take(dir)) return void (hand.current = null)
      h.x = e.clientX
      h.wide = roll.current!.querySelector<HTMLElement>('.turning .sheet-of')?.offsetWidth ?? h.wide
      h.speed.add(e.clientX)
      return
    }
    h.speed.add(e.clientX)
    const s = sheetOf.current
    if (!s) return
    steady(300)
    // The free edge catches up with the finger and then stays under it.
    const spine = h.left + (roll.current!.clientWidth + (two ? 0 : h.wide)) / 2
    const gone = Math.max(0, s.dir * dx)
    const reach = Math.min(1, gone / 90)
    const from = s.dir > 0 ? h.wide : -h.wide
    const at = spine - e.clientX
    const edge = from + (at - from) * reach * reach * (3 - 2 * reach)
    h.lean = Math.min(0.24, Math.max(-0.24, ((roll.current!.clientHeight / 2 - h.grip) / roll.current!.clientHeight) * 0.3 + (Math.atan2(dy, Math.max(80, Math.abs(dx))) * s.dir) / 2))
    s.edge.jump(Math.min(h.wide, Math.max(s.turn.end, edge)))
    s.turn.set(s.edge.get(), h.lean, h.grip)
  }
  const onUp = (e: PointerEvent) => {
    const h = hand.current
    if (!h || h.id !== e.pointerId) return
    hand.current = null
    if (!h.taken) return
    swallow.current = performance.now() + 350
    const speed = e.type === 'pointercancel' ? 0 : h.speed.read()
    const s = sheetOf.current
    if (!s) {
      const dir = e.clientX > h.x ? 1 : -1
      if (Math.abs(e.clientX - h.x) > 40 && atRef.current + dir >= 0 && atRef.current + dir < spreads) go((atRef.current + dir) * per + 1)
      return
    }
    // A throw decides by itself; otherwise the sheet falls to the side it is nearer to.
    const onward = s.dir * speed
    const gone = s.dir * (e.clientX - h.x)
    const turned = e.type !== 'pointercancel' && (onward > 260 || (onward > -260 && gone > h.wide * 0.32))
    fall(turned, true, h.lean, h.grip, -speed, 0.62)
  }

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

  /** Where the marked ayat lie on the page, so the menu stays clear of all of them. */
  const mark = (from: number, to: number, node: HTMLElement, busy = false) => {
    const area = roll.current?.parentElement?.getBoundingClientRect()
    if (!area) return
    const all = [...(node.closest('.leaf') ?? node).querySelectorAll<HTMLElement>('[data-a]')].filter((n) => Number(n.dataset.a) >= from && Number(n.dataset.a) <= to).map((n) => n.getBoundingClientRect())
    const r = node.getBoundingClientRect()
    setSel({
      from,
      to,
      busy,
      x: r.left - area.left + r.width / 2,
      top: Math.min(...all.map((b) => b.top)) - area.top,
      bottom: Math.max(...all.map((b) => b.bottom)) - area.top,
    })
  }
  const select = (node: HTMLElement) => {
    const id = Number(node.dataset.a)
    if (!id) return
    // Tapping the selected ayah again clears it.
    if (sel && sel.from === id && sel.to === id) return setSel(null)
    mark(id, id, node)
  }

  // Hold an ayah, then slide: every ayah the finger passes joins the selection.
  const marking = useRef(mark)
  useEffect(() => {
    marking.current = mark
  })
  const swallow = useRef(0)
  const ready = !!layout.data
  useEffect(() => {
    const el = roll.current
    if (!el || !ready) return
    let timer = 0
    let start: { x: number; y: number; id: number; node: HTMLElement } | null = null
    let range: [number, number] | null = null
    let last: HTMLElement | null = null
    const down = (e: TouchEvent) => {
      window.clearTimeout(timer)
      range = start = null
      const node = (e.target as Element).closest<HTMLElement>('[data-a]')
      if (!node || e.touches.length > 1) return
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY, id: Number(node.dataset.a), node }
      timer = window.setTimeout(() => {
        if (!start) return
        // A sheet already in the hand is not marked.
        if (sheetOf.current) return
        marked.current = true
        range = [start.id, start.id]
        last = start.node
        buzz(12)
        marking.current(start.id, start.id, start.node, true)
      }, 320)
    }
    const move = (e: TouchEvent) => {
      const at = e.touches[0]
      if (!start) return
      if (!range) {
        if (Math.hypot(at.clientX - start.x, at.clientY - start.y) > 8) {
          window.clearTimeout(timer)
          start = null
        }
        return
      }
      if (e.cancelable) e.preventDefault()
      const node = document.elementFromPoint(at.clientX, at.clientY)?.closest<HTMLElement>('[data-a]')
      if (!node || !el.contains(node)) return
      // One message holds ayat of one surah, up to its limit.
      const { surah } = placeOf(start.id)
      const id = Math.min(surah.first + surah.ayat - 1, Math.max(surah.first, Number(node.dataset.a)))
      const to: [number, number] = id < start.id ? [Math.max(id, start.id - MAX_AYAT + 1), start.id] : [start.id, Math.min(id, start.id + MAX_AYAT - 1)]
      if (to[0] === range[0] && to[1] === range[1]) return
      range = to
      last = node
      buzz(4)
      marking.current(to[0], to[1], node, true)
    }
    const up = () => {
      window.clearTimeout(timer)
      if (range && last) {
        swallow.current = performance.now() + 400
        marking.current(range[0], range[1], last)
      }
      marked.current = false
      start = range = null
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => {
      window.clearTimeout(timer)
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
    }
  }, [ready])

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
    <div className={`reader paper ${ink}`} data-bars={bars || undefined} data-guest={guest || undefined}>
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
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onDragStart={(e) => e.preventDefault()}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            if (performance.now() < swallow.current) return
            const node = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')
            if (node) select(node)
            else if (sel) setSel(null)
            else showBars(!bars)
          }}
          onKeyDown={(e) => {
            const node = e.target as HTMLElement
            if ((e.key === 'Enter' || e.key === ' ') && node.dataset.a) {
              e.preventDefault()
              select(node)
            }
          }}
        >
          {!layout.data && <div className="spread"><section className="leaf"><Waiting /></section></div>}
          {layout.data &&
              shown.map((i) => (
                <div key={i} data-spread={i} className={two ? 'spread two' : 'spread'} inert={i !== at}>
                  {Array.from({ length: per }, (_, k) => i * per + k + 1).filter(isPage).map((p) => (
                    <Leaf key={p} page={p} lines={layout.data[p - 1]} text={text} ink={ink} tajweed={s.tajweed} from={from} to={to} playing={playing ?? 0} />
                  ))}
                </div>
              ))}
        </div>
      )}
      <AnimatePresence initial={false}>
        {bars && (
          <motion.div key="tools" className="deck" initial={{ transform: 'translateY(190px)' }} animate={{ transform: 'translateY(0px)' }} exit={{ transform: 'translateY(190px)' }} transition={{ type: 'spring', bounce: 0, duration: 0.42 }}>
            <Glide clear className="liquid tools-bar" index={-1} role="toolbar" label={t('أدوات القراءة')}>
              <button data-g onClick={() => setSheet('index')}><List size={19} />{t('الفهرس')}</button>
              <button data-g onClick={() => (playing === null ? listening.set({ from: firstOnPage(page) }) : player$.toggle())}>
                {sounding ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
                {sounding ? t('إيقاف') : t('استماع')}
              </button>
              <button data-g onClick={() => setSheet('search')}><Search size={18} />{t('بحث')}</button>
              <button data-g onClick={() => setSheet('options')}><SlidersHorizontal size={18} />{t('خيارات')}</button>
            </Glide>
          </motion.div>
        )}
      </AnimatePresence>
      {!bars && <button className="reveal" onClick={() => showBars(true)} aria-label={t('إظهار الأدوات')} />}
      <AnimatePresence>
        {sel && !sel.busy && !tafsir && (
          <Menu key="menu" sel={sel} change={setSel} close={() => setSel(null)} onTafsir={() => setTafsir([sel.from, sel.to])} />
        )}
      </AnimatePresence>
      <TafsirSheet range={tafsir} onClose={() => setTafsir(null)} />
      <ReaderSheet open={sheet === 'options'} onClose={() => setSheet(null)} page={page} onPage={(p) => { setSheet(null); go(p) }} />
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

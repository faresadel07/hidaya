import { AnimatePresence, motion, useTransform } from 'motion/react'
import { createElement, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { Route, Routes, useLocation, useNavigate, useNavigationType, type Location } from 'react-router-dom'
import { loadLayout, loadText } from './lib/quran'
import { audio, readyTimes } from './lib/audio'
import { keepStorage } from './lib/backup'
import { comeBack, keepFresh } from './lib/social'
import { keepWhile } from './lib/update'
import { useStore } from './lib/store'
import { GiftSheet, Spark } from './ui/GiftSheet'
import { steady } from './ui/calm'
import { standalone } from './ui/hooks'
import { Island } from './ui/Island'
import { ListenSheet } from './ui/Reciters'
import { SkyView } from './ui/SkyView'
import { Layers } from './ui/Layers'
import { chrome, Front, isTab, screenOf } from './ui/nav'
import { pushed } from './ui/pushed'
import { useWalk } from './ui/walk'
import { TabBar } from './ui/TabBar'
import { Look } from './ui/Look'
import { stageView } from './ui/mood'
import Today from './screens/Today'

/** Screens load on demand, and all of them ahead of need once the first one has settled. */
const waiting: (() => Promise<unknown>)[] = []
function later(load: () => Promise<{ default: ComponentType }>) {
  let here: ComponentType | undefined
  const get = () => load().then((m) => void (here = m.default))
  waiting.push(get)
  // Not React's own lazy(): it draws a screen that has arrived after every other change, so on a busy phone the screen may never come.
  return function Coming() {
    const [now, setNow] = useState<{ screen?: ComponentType; error?: unknown }>(() => ({ screen: here }))
    useEffect(() => {
      if (now.screen) return
      let live = true
      get().then(
        () => live && setNow({ screen: here }),
        (error: unknown) => live && setNow({ error }),
      )
      return () => {
        live = false
      }
    }, [now.screen])
    if (now.error) throw now.error
    return now.screen ? createElement(now.screen) : null
  }
}
const Reader = later(() => import('./screens/Reader'))
const Adhkar = later(() => import('./screens/Adhkar'))
const Session = later(() => import('./screens/Session'))
const Friends = later(() => import('./screens/Friends'))
const Thread = later(() => import('./screens/Thread'))
const Join = later(() => import('./screens/Join'))
const Prayer = later(() => import('./screens/Prayer'))
const Qibla = later(() => import('./screens/Qibla'))
const Tasbih = later(() => import('./screens/Tasbih'))
const Calendar = later(() => import('./screens/Calendar'))
const HadithList = later(() => import('./screens/Hadith'))
const Saved = later(() => import('./screens/Saved'))
const Settings = later(() => import('./screens/Settings'))
const Install = later(() => import('./screens/Install'))
const About = later(() => import('./screens/About'))
const Lost = later(() => import('./screens/Lost'))

comeBack()

// A new version waits for the recitation to end.
keepWhile(() => audio.get().playing || audio.get().loading)

const offsets = new Map<string, number>()

function Screen({ path, location }: { path: string; location: Location }) {
  const ref = useRef<HTMLDivElement>(null)
  const edge = useRef<HTMLDivElement>(null)
  const front = useContext(Front)
  const type = useNavigationType()
  // Coming back, and a screen that shows from underneath, find their place again.
  useLayoutEffect(() => {
    if (ref.current && (type === 'POP' || !front || isTab(path))) ref.current.scrollTop = offsets.get(path) ?? 0
    // Only on entering the screen.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !front) return
    el.focus({ preventScroll: true })
    const settle = () => {
      const y = el.scrollTop
      // The scene behind moves with the page on the screens that open on it.
      stageView.set((s) => ({ ...s, scroll: isTab(path) ? Math.min(1, y / 420) : 0 }))
      // The large title gives way to a small one at the top.
      const title = el.querySelector<HTMLElement>('h1.title')
      const past = !!title && y > title.offsetTop + title.offsetHeight - 58
      if (edge.current && past !== edge.current.hasAttribute('data-on')) {
        edge.current.toggleAttribute('data-on', past)
        if (title) edge.current.firstElementChild!.textContent = title.textContent
      }
    }
    settle()
    const keep = () => {
      steady(140)
      offsets.set(path, el.scrollTop)
      settle()
    }
    el.addEventListener('scroll', keep, { passive: true })
    return () => el.removeEventListener('scroll', keep)
  }, [front, path])
  return (
    <main className="screen" ref={ref} tabIndex={-1}>
      <div className="edge" ref={edge} aria-hidden><b /></div>
      <Routes location={location}>
        <Route path="/" element={<Today />} />
        <Route path="/mushaf" element={<Reader />} />
        <Route path="/mushaf/:page" element={<Reader />} />
        <Route path="/adhkar" element={<Adhkar />} />
        <Route path="/adhkar/:set" element={<Session />} />
        <Route path="/friends" element={<Friends />} />
        <Route path="/friends/:id" element={<Thread />} />
        <Route path="/join/:code" element={<Join />} />
        <Route path="/prayer" element={<Prayer />} />
        <Route path="/qibla" element={<Qibla />} />
        <Route path="/tasbih" element={<Tasbih />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/hadith" element={<HadithList />} />
        <Route path="/hadith/:id" element={<HadithList />} />
        <Route path="/saved" element={<Saved />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/install" element={<Install />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<Lost />} />
      </Routes>
    </main>
  )
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [state, setState] = useWalk(location, useNavigationType())
  const path = screenOf(state.location.pathname)
  const bars = useStore(chrome)
  const back = useTransform(pushed, (p) => 1 - p * 0.07)
  const corner = useTransform(pushed, (p) => p * 34)

  const social = path.startsWith('/friends')
  useEffect(() => keepFresh(social ? 8 : 60), [social])
  useEffect(() => {
    // The mushaf first, so its tab opens on the page itself at once.
    const t = window.setTimeout(() => {
      const quiet = () => {}
      for (const load of [...waiting, loadLayout, loadText]) load().catch(quiet)
      // An installed app holds bookmarks and a khatma for years; the browser is asked not to clear them.
      if (standalone()) void keepStorage()
      // Kept by the service worker, so a recitation begins at its ayah also on a poor connection.
      void readyTimes()
    }, 1500)
    // The pages of the mushaf come later still, one after another, and never in the way.
    const pages = window.setTimeout(() => {
      if (standalone()) import('./lib/offline').then((o) => o.keepByItself()).catch(() => {})
    }, 8000)
    return () => {
      window.clearTimeout(t)
      window.clearTimeout(pages)
    }
  }, [])
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const open = (e: MessageEvent<{ type?: string; path?: string }>) => {
      if (e.data?.type === 'open' && e.data.path?.startsWith('/')) navigate(e.data.path)
    }
    navigator.serviceWorker.addEventListener('message', open)
    return () => navigator.serviceWorker.removeEventListener('message', open)
  }, [navigate])

  // While a screen is swiped back to a tab, the bar is already on its way in.
  const tab = isTab(path) ? path : state.under && isTab(state.under.pathname) ? screenOf(state.under.pathname) : null
  return (
    <>
      <motion.div className="stage" style={{ scale: back, borderRadius: corner }}>
        <SkyView />
        <Layers state={state} setState={setState} render={(l, name) => <Screen path={name} location={l} />} />
        <AnimatePresence initial={false}>
          {tab && (tab !== '/mushaf' || bars) && (
            <motion.div key="tabs" className="dock" initial={{ transform: 'translateY(120px)' }} animate={{ transform: 'translateY(0px)' }} exit={{ transform: 'translateY(120px)' }} transition={{ type: 'spring', bounce: 0, duration: 0.42 }}>
              <TabBar path={tab} onAgain={() => document.querySelector('[data-front] .screen')?.scrollTo({ top: 0, behavior: 'smooth' })} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <GiftSheet />
      <ListenSheet />
      <Island />
      <Spark />
      <Look />
    </>
  )
}

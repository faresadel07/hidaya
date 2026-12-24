import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Route, Routes, useLocation, useNavigate, useNavigationType, type Location } from 'react-router-dom'
import { DIR } from './lib/i18n'
import { keepFresh } from './lib/social'
import { GiftSheet, Spark } from './ui/GiftSheet'
import { Island } from './ui/Island'
import { SkyView } from './ui/SkyView'
import { TAB_PATHS } from './ui/nav'
import { TabBar } from './ui/TabBar'
import { Look } from './ui/Look'
import { stageView } from './ui/mood'
import Today from './screens/Today'

const Mushaf = lazy(() => import('./screens/Mushaf'))
const Reader = lazy(() => import('./screens/Reader'))
const Adhkar = lazy(() => import('./screens/Adhkar'))
const Session = lazy(() => import('./screens/Session'))
const Friends = lazy(() => import('./screens/Friends'))
const Thread = lazy(() => import('./screens/Thread'))
const Join = lazy(() => import('./screens/Join'))
const Prayer = lazy(() => import('./screens/Prayer'))
const Qibla = lazy(() => import('./screens/Qibla'))
const Tasbih = lazy(() => import('./screens/Tasbih'))
const Calendar = lazy(() => import('./screens/Calendar'))
const HadithList = lazy(() => import('./screens/Hadith'))
const Saved = lazy(() => import('./screens/Saved'))
const Settings = lazy(() => import('./screens/Settings'))
const Install = lazy(() => import('./screens/Install'))
const About = lazy(() => import('./screens/About'))
const Lost = lazy(() => import('./screens/Lost'))

/** Pages of one reader share a screen, so turning a page never remounts it. */
const screenOf = (path: string) => (/^\/mushaf\/./.test(path) ? '/mushaf/page' : path)
const depth = (path: string) => (TAB_PATHS.includes(path) ? 0 : path.split('/').filter(Boolean).length)
const offsets = new Map<string, number>()

/** A leaving screen keeps the location it was opened with, because its props no longer change. */
function Screen({ path, location }: { path: string; location: Location }) {
  const ref = useRef<HTMLDivElement>(null)
  const type = useNavigationType()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (type === 'POP' || TAB_PATHS.includes(path)) el.scrollTop = offsets.get(path) ?? 0
    el.focus({ preventScroll: true })
    // The scene behind moves with the page on the screens that open on it.
    const travel = () => stageView.set((s) => ({ ...s, scroll: TAB_PATHS.includes(path) ? Math.min(1, el.scrollTop / 420) : 0 }))
    travel()
    const keep = () => {
      offsets.set(path, el.scrollTop)
      travel()
    }
    el.addEventListener('scroll', keep, { passive: true })
    return () => el.removeEventListener('scroll', keep)
    // Only on entering the screen.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <main className="screen" ref={ref} tabIndex={-1}>
      <Suspense fallback={null}>
        <Routes location={location}>
          <Route path="/" element={<Today />} />
          <Route path="/mushaf" element={<Mushaf />} />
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
      </Suspense>
    </main>
  )
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const calm = useReducedMotion()
  const path = screenOf(location.pathname)
  const [{ at, direction }, setMove] = useState({ at: path, direction: 0 })
  if (at !== path) setMove({ at: path, direction: Math.sign(depth(path) - depth(at)) })

  const social = path.startsWith('/friends')
  useEffect(() => keepFresh(social ? 12 : 60), [social])
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const open = (e: MessageEvent<{ type?: string; path?: string }>) => {
      if (e.data?.type === 'open' && e.data.path?.startsWith('/')) navigate(e.data.path)
    }
    navigator.serviceWorker.addEventListener('message', open)
    return () => navigator.serviceWorker.removeEventListener('message', open)
  }, [navigate])

  const shift = calm ? 0 : 34
  return (
    <>
      <SkyView />
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={path}
          custom={direction}
          style={{ position: 'absolute', inset: 0 }}
          variants={{
            // In Arabic a deeper screen arrives from the left and leaves the same way; in English from the right.
            enter: (d: number) => ({ opacity: 0, x: -d * DIR * shift, scale: d ? 1 : calm ? 1 : 0.985 }),
            rest: { opacity: 1, x: 0, scale: 1 },
            leave: (d: number) => ({ opacity: 0, x: d * DIR * shift, transition: { duration: 0.16 }, pointerEvents: 'none' as const }),
          }}
          initial="enter"
          animate="rest"
          exit="leave"
          transition={{ type: 'spring', bounce: 0, duration: 0.42 }}
        >
          <Screen path={path} location={location} />
        </motion.div>
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {TAB_PATHS.includes(path) && (
          <motion.div key="tabs" initial={{ y: 110 }} animate={{ y: 0 }} exit={{ y: 110 }} transition={{ type: 'spring', bounce: 0.1, duration: 0.45 }} style={{ position: 'absolute', insetInline: 0, bottom: 0, zIndex: 20 }}>
            <TabBar path={path} />
          </motion.div>
        )}
      </AnimatePresence>
      <GiftSheet />
      <Island />
      <Spark />
      <Look />
    </>
  )
}

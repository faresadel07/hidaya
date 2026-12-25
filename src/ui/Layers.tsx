import { AnimatePresence, motion, useMotionValue, usePresence, usePresenceData, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { useNavigate, type Location } from 'react-router-dom'
import { DIR } from '../lib/i18n'
import { steady } from './calm'
import { carry, halt } from './carry'
import { Front, isTab, native, parentOf, screenOf, trail } from './nav'
import { project, speedometer } from './physics'
import type { Move, Walk } from './walk'

const GLIDE = { duration: 0.46 }
/** Phones move a whole width; on wide screens a short step with a fade reads better. */
const travel = () => (window.innerWidth <= 700 ? window.innerWidth : 70)

/** One screen of the walk. In Arabic a deeper screen comes from the left, in English from the right, and it leaves the way it came. */
function Layer({ under, move, swipe, children }: { under: boolean; move: Move; swipe: MotionValue<number>; children: ReactNode }) {
  const [present, remove] = usePresence()
  const leaving = usePresenceData() as Move | undefined
  const calm = useReducedMotion()
  const own = useMotionValue(0)
  const opacity = useMotionValue(1)
  const box = useRef<HTMLDivElement>(null)
  const fresh = useRef(true)
  const x = useTransform([own, swipe], ([o, p]: number[]) => (under ? DIR * (1 - p) * window.innerWidth : o - DIR * p * window.innerWidth))

  useLayoutEffect(() => {
    const m = (present ? move : leaving) ?? move
    steady(520)
    const fade = calm || !m.dir || travel() < window.innerWidth
    const slide = { el: box.current, at: (v: number) => ({ transform: `translateX(${v}px)` }) }
    const fading = { el: box.current, at: (v: number) => ({ opacity: v }) }
    if (present) {
      if (fresh.current && !under && !m.still) {
        own.jump(calm ? 0 : -m.dir * DIR * travel())
        if (fade) opacity.jump(0)
      }
      fresh.current = false
      carry(own, 0, GLIDE, [slide])
      carry(opacity, 1, { duration: 0.3 }, [fading])
      return
    }
    if (m.still) {
      if (box.current) box.current.style.visibility = 'hidden'
      // The walk has to finish drawing before it can let go of a screen.
      const soon = requestAnimationFrame(() => remove?.())
      return () => cancelAnimationFrame(soon)
    }
    let live = true
    let left = 2
    const gone = () => --left || !live || remove?.()
    carry(own, calm ? 0 : m.dir * DIR * travel(), GLIDE, [slide], gone)
    carry(opacity, fade ? 0 : 1, { duration: 0.22 }, [fading], gone)
    return () => {
      live = false
    }
    // Runs when the screen arrives and when it leaves.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [present])

  return (
    <motion.div ref={box} className="layer" data-front={(present && !under) || undefined} data-under={under || undefined} inert={!present || under} style={{ x, opacity }}>
      <Front value={!under && present}>{children}</Front>
    </motion.div>
  )
}

/** Things that already answer to a sideways finger. */
const OWN = '.glide, .scroller, .leaves, .switch, input, [data-sideways]'

interface Swipe {
  id: number
  x: number
  y: number
  from: number
  claimed: boolean
  speed: ReturnType<typeof speedometer>
}

export function Layers({ state, setState, render }: { state: Walk; setState: (next: (w: Walk) => Walk) => void; render: (location: Location, path: string) => ReactNode }) {
  const navigate = useNavigate()
  const swipe = useMotionValue(0)
  const touch = useRef<Swipe | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const leaving = useRef(false)
  const swallow = useRef(0)
  const { list, under, move } = state
  const top = list[list.length - 1]
  const path = screenOf(top.pathname)

  useLayoutEffect(() => {
    trail.list = list
    native.moved = native.swiped = leaving.current = false
    touch.current = null
    halt(swipe)
    swipe.jump(0)
    // A new place in the walk is what resets the gesture.
  }, [list, swipe])

  const below = (): Location => list.at(-2) ?? { ...top, key: 'parent', pathname: parentOf(top.pathname), search: '', hash: '', state: null }
  const finish = () => {
    if (leaving.current) return
    leaving.current = true
    native.swiped = true
    if (list.length > 1) navigate(-1)
    else navigate(parentOf(top.pathname), { replace: true })
  }
  const release = (speed: number) => {
    const back = swipe.get() + project(speed) > 0.5
    steady(420)
    const [w, front] = [window.innerWidth, box.current?.querySelector(':scope > [data-front]')]
    const beneath = [...(box.current?.children ?? [])].find((n) => n !== front && n.hasAttribute('data-under'))
    carry(
      swipe,
      back ? 1 : 0,
      { duration: 0.34, velocity: speed },
      [
        { el: front, at: (p) => ({ transform: `translateX(${-DIR * p * w}px)` }) },
        { el: beneath, at: (p) => ({ transform: `translateX(${DIR * (1 - p) * w}px)` }) },
      ],
      () => (back ? finish() : setState((walk) => ({ ...walk, under: null }))),
    )
  }
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || !e.isPrimary || isTab(path) || leaving.current || (e.target as Element).closest(OWN)) return
    // A screen caught on its way goes on from where it is.
    halt(swipe)
    const moving = swipe.get() > 0
    touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: swipe.get(), claimed: moving, speed: speedometer() }
  }
  const slide = (e: PointerEvent) => {
    const t = touch.current
    if (!t || t.id !== e.pointerId) return
    const dx = -DIR * (e.clientX - t.x)
    if (!t.claimed) {
      const dy = Math.abs(e.clientY - t.y)
      if (Math.hypot(dx, dy) < 10) return
      if (dx < dy * 1.2 || screenOf(below().pathname) === path) {
        touch.current = null
        return
      }
      t.claimed = true
      t.x = e.clientX
      e.currentTarget.setPointerCapture(e.pointerId)
      setState((w) => ({ ...w, under: below() }))
      return
    }
    steady(200)
    t.speed.add(e.clientX)
    swipe.set(Math.min(1, Math.max(0, t.from + dx / window.innerWidth)))
  }
  const up = (e: PointerEvent) => {
    const t = touch.current
    if (!t || t.id !== e.pointerId) return
    touch.current = null
    if (!t.claimed) return
    swallow.current = performance.now() + 350
    release(e.type === 'pointercancel' ? 0 : (-DIR * t.speed.read()) / window.innerWidth)
  }

  const shown = under ? [under, top] : [top]
  return (
    <div
      ref={box}
      className="layers"
      onPointerDown={down}
      onPointerMove={slide}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={(e: MouseEvent) => {
        if (!e.nativeEvent.isTrusted || performance.now() > swallow.current) return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <AnimatePresence initial={false} custom={move}>
        {shown.map((l) => {
          const name = screenOf(l.pathname)
          return (
            <Layer key={name} under={l === under} move={move} swipe={swipe}>
              {render(l, name)}
            </Layer>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

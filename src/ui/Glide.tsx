import { animate, motion, useMotionValue, useReducedMotion, useTransform, useVelocity } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, type AriaRole, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode, type TouchEvent } from 'react'
import { openLens, type Lens } from '../glass/lens'
import { buzz } from '../lib/state'
import { steady } from './calm'
import { rubber, speedometer } from './physics'

interface Props {
  as?: 'nav' | 'div'
  className: string
  /** The chosen option, or -1 for a row of actions, where the lens shows only under the finger. */
  index: number
  role?: AriaRole
  label: string
  style?: CSSProperties
  /** A lens of clear glass: the options are seen through it, larger and in their chosen colour. */
  clear?: boolean
  children: ReactNode
}
interface Touch {
  id: number
  x: number
  y: number
  over: number
  held: boolean
  moved: boolean
  hold: number
}

/**
 * A row of options with one lens over the chosen one. Press anywhere and slide: the lens follows
 * the finger across the options, and lifting the finger chooses. Links, keyboards, mice and screen readers
 * go through plain clicks, as they always do. Options carry `data-g`.
 */
export function Glide({ as = 'div', className, index, role, label, style, clear = false, children }: Props) {
  const box = useRef<HTMLElement>(null)
  const calm = useReducedMotion()
  const centre = useMotionValue(0)
  const top = useMotionValue(0)
  const width = useMotionValue(0)
  const height = useMotionValue(0)
  const lift = useMotionValue(0)
  const shown = useMotionValue(index < 0 ? 0 : 1)
  const left = useTransform([centre, width], ([c, w]: number[]) => c - w / 2)
  // A moving lens stretches along its way like a drop of water.
  const speed = useVelocity(centre)
  const [wider, taller] = clear ? [0.16, 0.34] : [0.07, 0.12]
  const scaleX = useTransform([speed, lift], ([v, l]: number[]) => (calm ? 1 : 1 + Math.min(0.2, Math.abs(v) / 7000) + l * wider))
  const scaleY = useTransform([speed, lift], ([v, l]: number[]) => (calm ? 1 : 1 - Math.min(0.1, Math.abs(v) / 14000) + l * taller))
  // What shows through the clear lens is the same row, held in place while the lens moves over it and enlarged evenly.
  const twin = {
    x: useTransform(left, (v) => -v),
    y: useTransform(top, (v) => -v),
    originX: useTransform(centre, (v) => `${v}px`),
    originY: useTransform([top, height], ([y, h]: number[]) => `${y + h / 2}px`),
    scaleX: useTransform([scaleX, lift], ([s, l]: number[]) => (1 + l * 0.16) / s),
    scaleY: useTransform([scaleY, lift], ([s, l]: number[]) => (1 + l * 0.16) / s),
  }
  // The row itself is not drawn where the lens covers it.
  const half = useTransform([width, scaleX, shown], ([w, s, o]: number[]) => (w * s * o) / 2)
  const hole = {
    '--from': useTransform([centre, half], ([c, h]: number[]) => `${c - h}px`),
    '--to': useTransform([centre, half], ([c, h]: number[]) => `${c + h}px`),
  }

  const touch = useRef<Touch | null>(null)
  const swallow = useRef(0)
  const chosen = useRef<HTMLElement | null>(null)
  const now = useRef(index)
  const meter = useRef(speedometer())
  const options = () => [...(box.current?.querySelectorAll<HTMLElement>('[data-g]') ?? [])].filter((n) => !n.closest('.twin'))
  const spring = { type: 'spring', bounce: 0.18, duration: calm ? 0 : 0.42 } as const
  const quick = { type: 'spring', bounce: 0, duration: calm ? 0 : 0.26 } as const

  const place = (i: number, how: { velocity?: number } | 'now') => {
    const n = options()[i]
    if (!n) return
    const goal = [n.offsetLeft + n.offsetWidth / 2, n.offsetTop, n.offsetWidth, n.offsetHeight]
    ;[centre, top, width, height].forEach((m, k) => {
      if (how === 'now') m.jump(goal[k])
      else animate(m, goal[k], k ? quick : { ...spring, ...how })
    })
  }
  // Where it can, a lens of real glass takes the place of the one below for as long as it is touched. See glass/lens.
  const glass = useRef<Lens | null>(null)
  const real = useRef(false)
  const spot = (i: number) => {
    const n = options()[i]
    return n ? { centre: n.offsetLeft + n.offsetWidth / 2, width: n.offsetWidth, top: n.offsetTop, height: n.offsetHeight } : null
  }
  useEffect(() => {
    if (!clear || calm || !box.current) return
    const made = openLens(box.current)
    glass.current = made
    return () => {
      glass.current = null
      made?.close()
    }
  }, [clear, calm])
  const light = (i: number) => options().forEach((n, k) => n.toggleAttribute('data-over', k === i))

  // The copy inside the lens has no box of its own to take its width from.
  const spread = () => clear && box.current?.style.setProperty('--row', `${box.current.clientWidth}px`)
  const first = useRef(true)
  useLayoutEffect(() => {
    now.current = index
    spread()
    if (touch.current?.held) return
    if (real.current && !first.current) {
      // The glass is on its way there, or, for a change that came from elsewhere, long gone.
      place(index, box.current?.hasAttribute('data-glass') ? 'now' : {})
      if (box.current?.hasAttribute('data-glass')) glass.current?.drop(spot(index), 0)
    } else place(index, first.current ? 'now' : {})
    first.current = false
    // The options are measured from the page, not from props.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [index])
  useEffect(() => {
    const el = box.current
    if (!el) return
    let size = el.offsetWidth
    const o = new ResizeObserver(() => {
      if (el.offsetWidth === size) return
      size = el.offsetWidth
      spread()
      if (!touch.current) place(now.current, 'now')
    })
    o.observe(el)
    const t = touch
    return () => {
      o.disconnect()
      window.clearTimeout(t.current?.hold)
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The first drawing of the glass takes the graphics chip a moment. It happens unseen while nobody is touching, so the first touch is smooth.
  useEffect(() => {
    const el = box.current
    if (!clear || !el) return
    const timer = window.setTimeout(() => {
      if (touch.current) return
      const [at, seen] = [centre.get(), shown.get()]
      el.toggleAttribute('data-warm', true)
      lift.jump(0.02)
      centre.jump(at + 0.5)
      if (!seen) shown.jump(0.01)
      window.setTimeout(() => {
        el.toggleAttribute('data-warm', false)
        if (touch.current) return
        lift.jump(0)
        if (index < 0) centre.jump(at)
        else place(now.current, 'now')
        shown.jump(seen)
      }, 120)
    }, 1800)
    return () => window.clearTimeout(timer)
    // Once, after the row is in place.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** The option under the finger; along a bar the nearest one, so the finger may stray above or below. */
  const under = (x: number, y: number) => {
    const el = box.current!.getBoundingClientRect()
    if (index < 0 && (y < el.top - 36 || y > el.bottom + 36)) return -1
    let best = -1
    let least = Infinity
    options().forEach((n, i) => {
      if ((n as HTMLButtonElement).disabled) return
      const r = n.getBoundingClientRect()
      const d = Math.abs(x - (r.left + r.right) / 2)
      if (d < least) [best, least] = [i, d]
    })
    return best
  }
  const follow = (x: number) => {
    const el = box.current!
    const at = x - el.getBoundingClientRect().left - el.clientLeft
    const all = options()
    const edge = all.map((n) => n.offsetLeft + n.offsetWidth / 2)
    const [min, max] = [Math.min(...edge), Math.max(...edge)]
    return at < min ? min + rubber(at - min, 40) : at > max ? max + rubber(at - max, 40) : at
  }
  // The lens catches up with the finger once, then stays exactly under it.
  const gap = useMotionValue(0)
  const finger = useRef(0)
  useEffect(
    () =>
      gap.on('change', (g) => {
        if (touch.current?.held) centre.set(finger.current + g)
      }),
    [gap, centre],
  )
  const hold = () => {
    const d = touch.current
    if (!d || d.held) return
    d.held = true
    steady(300)
    finger.current = follow(d.x)
    const goal = spot(d.over)
    real.current = !!goal && !!glass.current?.ready()
    if (real.current && goal) {
      const from = index < 0 ? goal : { centre: centre.get(), width: width.get(), top: top.get(), height: height.get() }
      glass.current!.hold(finger.current, goal, from, index >= 0)
      return
    }
    if (index < 0) {
      place(d.over, 'now')
      animate(shown, 1, { duration: 0.12 })
    }
    centre.stop()
    gap.jump(centre.get() - finger.current)
    animate(gap, 0, quick)
    animate(lift, 1, quick)
    box.current?.toggleAttribute('data-lift', true)
    light(d.over)
  }
  /** The finger has left. `to` is where the lens belongs now. */
  const drop = (to: number, velocity = 0) => {
    window.clearTimeout(touch.current?.hold)
    const held = touch.current?.held
    touch.current = null
    gap.stop()
    steady(560)
    if (real.current && held) {
      glass.current?.drop(index < 0 ? null : spot(to), velocity)
      // Under the glass the plain lens is already there, for when it goes.
      if (index >= 0) place(to, 'now')
      return
    }
    animate(lift, 0, spring)
    if (index < 0) animate(shown, 0, { duration: 0.2 })
    box.current?.toggleAttribute('data-lift', false)
  }

  const Box = as
  return (
    <Box
      ref={box as React.RefObject<HTMLDivElement>}
      className={`glide ${clear ? 'clear ' : ''}${className}`}
      role={role}
      aria-label={label}
      style={style}
      onPointerDown={(e: PointerEvent) => {
        if (!e.isPrimary || e.button !== 0 || e.ctrlKey || e.metaKey) return
        const over = under(e.clientX, e.clientY)
        if (over < 0) return
        meter.current = speedometer()
        meter.current.add(e.clientX)
        // Inside a page that scrolls, a short wait tells a press from the start of a scroll.
        touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, over, held: false, moved: false, hold: window.setTimeout(hold, as === 'nav' || index < 0 ? 0 : 110) }
      }}
      onPointerMove={(e: PointerEvent) => {
        const d = touch.current
        if (!d || e.pointerId !== d.id) return
        if (!d.moved) {
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return
          d.moved = true
          box.current?.setPointerCapture(e.pointerId)
        }
        steady(300)
        d.x = e.clientX
        meter.current.add(e.clientX)
        hold()
        finger.current = follow(e.clientX)
        const over = under(e.clientX, e.clientY)
        if (real.current) glass.current?.move(finger.current, spot(over))
        else centre.set(finger.current + gap.get())
        if (over === d.over) return
        d.over = over
        if (real.current) {
          if (over >= 0) buzz(4)
          return
        }
        light(over)
        if (index < 0) animate(shown, over < 0 ? 0 : 1, { duration: 0.12 })
        const n = options()[over]
        if (!n) return
        buzz(4)
        animate(width, n.offsetWidth, quick)
        animate(height, n.offsetHeight, quick)
        animate(top, n.offsetTop, quick)
      }}
      onPointerUp={(e: PointerEvent) => {
        const d = touch.current
        if (!d || e.pointerId !== d.id) return
        const n = options()[d.over]
        drop(d.over, d.moved ? meter.current.read() : 0)
        const finger = e.pointerType !== 'mouse'
        // The lens is already on its way there.
        if (index >= 0 && !real.current) place(d.over, d.moved ? { velocity: meter.current.read() } : {})
        if (d.moved || finger) swallow.current = performance.now() + 350
        const take = n && (!d.moved || d.over !== index) ? n : null
        // A finger chooses as it leaves, below. Safari takes the lens that appears under it for a hover and would keep the click for a second tap.
        if (finger) {
          chosen.current = take
          // Should the finger have left before this was known, the choice is still made.
          window.setTimeout(() => {
            if (!take || chosen.current !== take) return
            chosen.current = null
            take.click()
          }, 80)
        } else if (d.moved) take?.click()
        window.setTimeout(() => {
          if (touch.current) return
          light(-1)
          // A choice that was not taken returns to the one in force.
          if (index < 0 || now.current === d.over) return
          if (real.current) glass.current?.drop(spot(now.current), 0)
          place(now.current, real.current ? 'now' : {})
        }, 260)
      }}
      onTouchEnd={(e: TouchEvent) => {
        const n = chosen.current
        chosen.current = null
        if (!n) return
        if (e.cancelable) e.preventDefault()
        n.click()
      }}
      onPointerCancel={() => {
        chosen.current = null
        if (!touch.current) return
        drop(index)
        light(-1)
        if (!real.current) place(index, {})
      }}
      onClickCapture={(e: MouseEvent) => {
        if (!e.nativeEvent.isTrusted || performance.now() > swallow.current) return
        e.preventDefault()
        e.stopPropagation()
      }}
      onDragStart={(e: React.DragEvent) => e.preventDefault()}
      onContextMenu={(e: MouseEvent) => touch.current && e.preventDefault()}
    >
      {clear && <motion.div className="opts" style={hole as object}>{children}</motion.div>}
      <motion.span className="lens" aria-hidden style={{ x: left, y: top, width, height, scaleX, scaleY, opacity: shown }}>
        {clear && <motion.div className="twin" inert style={twin}>{children}</motion.div>}
      </motion.span>
      {!clear && children}
    </Box>
  )
}

import { useRef, type PointerEvent } from 'react'

/** What answers for itself and must never count. */
const OWN = 'button:not([data-tap]), a, input'
/** A finger that travels further than this scrolls or turns; one that stays longer is holding the phone. */
const FAR = 12
const LONG = 700
/** Two touches closer than this are one touch of a wide thumb or a palm. */
const TWICE = 30

/**
 * How late the latest touches came, by the page's clock. A busy phone is late now and then; a clock that has drifted from
 * the page's, as on some phones after sleep, is late by the same amount every time. So the smallest delay is the drift.
 */
const delays: number[] = []
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => void (delays.length = 0))

/** When a touch happened, on the page's clock. */
export function when(stamp: number, now = performance.now()) {
  if (delays.push(now - stamp) > 12) delays.shift()
  const drift = Math.min(...delays)
  return drift > 100 || drift < -5 ? stamp + drift : stamp
}

/**
 * Makes a whole screen one button, for people who count without looking.
 *
 * Every finger is followed by itself, so two thumbs may take turns faster than the browser reports clicks. After a dhikr is
 * finished the screen rests: a run of quick taps that goes on past the end is not counted on the next dhikr, which has not
 * been read yet. The first tap after a short pause counts again.
 *
 * Times are those of the touches themselves: a busy phone delivers several at once, and each of them must count.
 */
export function useTapAnywhere(tap: () => void) {
  const fingers = useRef(new Map<number, { x: number; y: number; at: number; seen: number }>())
  const scrolled = useRef(0)
  const counted = useRef(0)
  const rest = useRef({ from: 0, last: 0, on: false })
  /** The last touch by its own clock, the only one that tells two touches delivered together apart. */
  const stamped = useRef(0)

  const resting = (now = performance.now()) => {
    const r = rest.current
    if (!r.on) return false
    const run = now - r.from < 800 || now - r.last < 320
    r.last = now
    if (!run) r.on = false
    return run
  }
  const once = (now: number, stamp = now) => {
    const twice = Math.abs(stamp - stamped.current) < TWICE
    if (twice || resting(now)) return false
    stamped.current = stamp
    counted.current = now
    tap()
    return true
  }

  return {
    /** Called when a dhikr is finished. */
    pause: () => {
      const now = performance.now()
      rest.current = { from: now, last: now, on: true }
    },
    resting,
    /** For the visible button: the keyboard and screen readers click it without a finger. */
    click: () => {
      if (performance.now() - counted.current > 400) once(performance.now())
    },
    area: {
      onScrollCapture: () => void (scrolled.current = performance.now()),
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        // Sheets are drawn elsewhere on the page, yet their events pass through here.
        if (e.button !== 0 || !e.currentTarget.contains(e.target as Element) || (e.target as Element).closest(OWN)) return
        // A touch that stops a moving text only stops it.
        if (when(e.timeStamp) - scrolled.current < 90) return
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp, seen: performance.now() })
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const f = fingers.current.get(e.pointerId)
        if (f && Math.hypot(e.clientX - f.x, e.clientY - f.y) > FAR) fingers.current.delete(e.pointerId)
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        const f = fingers.current.get(e.pointerId)
        fingers.current.delete(e.pointerId)
        // Held for long by both clocks: that of the touch, and that of a page that may have been busy.
        if (!f || Math.min(e.timeStamp - f.at, performance.now() - f.seen) > LONG || Math.hypot(e.clientX - f.x, e.clientY - f.y) > FAR) return
        const box = e.currentTarget
        if (once(when(e.timeStamp), e.timeStamp)) ripple(box, e.clientX, e.clientY)
      },
      onPointerCancel: (e: PointerEvent<HTMLElement>) => void fingers.current.delete(e.pointerId),
      onPointerLeave: (e: PointerEvent<HTMLElement>) => void fingers.current.delete(e.pointerId),
    },
  }
}

/** A ring of light where the finger was, and a small beat of the counter. Both run off the main thread. */
function ripple(box: HTMLElement, x: number, y: number) {
  box.querySelector('[data-tap]')?.animate([{ transform: 'scale(0.95)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const at = box.getBoundingClientRect()
  const dot = document.createElement('i')
  dot.className = 'ripple'
  dot.setAttribute('aria-hidden', 'true')
  dot.style.left = `${x - at.left}px`
  dot.style.top = `${y - at.top}px`
  box.append(dot)
  const run = dot.animate([{ transform: 'scale(0.25)', opacity: 0.7 }, { transform: 'scale(1)', opacity: 0 }], { duration: 480, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' })
  run.onfinish = run.oncancel = () => dot.remove()
}

import { frame, spring, type MotionValue } from 'motion/react'

/** Something on the page that moves with a value, and how it looks at each value. */
export interface Part {
  el: Element | null | undefined
  at(v: number): Keyframe
}
interface How {
  /** Seconds. */
  duration: number
  bounce?: number
  /** Units of the value per second. Without it the movement in force hands over its own. */
  velocity?: number
}
interface Run {
  /** Where the value is now, and how fast. */
  read(): [value: number, velocity: number]
  end(): void
}
const runs = new WeakMap<MotionValue<number>, Run>()
const STEP = 1000 / 60

/**
 * Moves a value to a place on a spring. The path is worked out ahead and handed to the part of the device that puts
 * pictures on the screen, so the movement keeps the full pace of the screen however busy the page is. The value itself
 * arrives at the end, or at once where a finger catches it.
 */
export function carry(value: MotionValue<number>, to: number, { duration, bounce = 0, velocity }: How, parts: Part[], arrived?: () => void) {
  const [from, pace] = caught(value)
  runs.get(value)?.end()
  const start = velocity ?? pace
  const els = parts.filter((p): p is Part & { el: Element } => !!p.el)
  if (duration <= 0 || !els.length || (Math.abs(to - from) < 1e-4 && Math.abs(start) < 1e-3)) {
    value.jump(to)
    arrived?.()
    return
  }
  const path = spring({ keyframes: [from, to], duration: duration * 1000, bounce, velocity: start, restDelta: Math.abs(to - from) / 2000 || 1e-4 })
  const points = [from]
  for (let t = STEP; points.length < 180; t += STEP) {
    const { value: v, done } = path.next(t)
    points.push(done ? to : v)
    if (done) break
  }
  points[points.length - 1] = to
  const span = (points.length - 1) * STEP
  const moves = els.map(({ el, at }) => el.animate(points.map(at), { duration: span, easing: 'linear', fill: 'both' }))
  const begun = performance.now()
  // The page writes its own style first; only then may the movement let go, or the last picture would jump.
  const let_go = () => {
    const free = () => moves.forEach((m) => m.cancel())
    frame.postRender(free)
  }
  let over = false
  const run: Run = {
    read() {
      const t = Math.min(span, Number(moves[0].currentTime ?? performance.now() - begun))
      const [i, part] = [Math.min(points.length - 2, Math.floor(t / STEP)), (t % STEP) / STEP]
      const step = points[i + 1] - points[i]
      return t >= span ? [to, 0] : [points[i] + step * part, (step / STEP) * 1000]
    },
    end() {
      if (over) return
      over = true
      window.clearTimeout(timer)
      runs.delete(value)
      let_go()
    },
  }
  const finish = () => {
    if (over) return
    run.end()
    value.jump(to)
    arrived?.()
  }
  const timer = window.setTimeout(finish, span + 120)
  moves[0].onfinish = finish
  runs.set(value, run)
}
const caught = (value: MotionValue<number>): [number, number] => runs.get(value)?.read() ?? [value.get(), value.getVelocity()]

/** A finger takes hold of a moving value: it stays where it is seen, and the finger leads from there. */
export function halt(value: MotionValue<number>) {
  const run = runs.get(value)
  if (!run) return value.stop()
  const [at] = run.read()
  run.end()
  value.jump(at)
}

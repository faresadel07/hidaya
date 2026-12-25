import { animate, motionValue, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { steady } from '../calm'
import { speedometer } from '../physics'
import { makeTurn, type Turn } from '../turn'

interface Props {
  /** The box the pages lie in. */
  roll: RefObject<HTMLDivElement | null>
  /** Pages side by side: one, or two as in an open book. */
  per: 1 | 2
  spreads: number
  /** The spread the address asks for. */
  target: number
  front: boolean
  ready: boolean
  go: (page: number) => void
  showBars: (on: boolean) => void
  unmark: () => void
}

/** Turns the pages like paper: under the finger, by a throw, or by themselves when the address changes. */
export function useTurning({ roll, per, spreads, target, front, ready, go, showBars, unmark }: Props) {
  const two = per === 2
  const [at, setAt] = useState(target)
  const atRef = useRef(target)
  /** Taps right after a gesture belong to it and are not read as taps. */
  const swallow = useRef(0)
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
    unmark()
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
    unmark()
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
    if (!e.isPrimary || e.button !== 0 || !ready) return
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


  return { at, atRef, sheetOf, swallow, marked, hand: { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp } }
}

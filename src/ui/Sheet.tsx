import { t } from '../lib/i18n'
import { X } from 'lucide-react'
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, usePresence, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { steady } from './calm'
import { carry, halt } from './carry'
import { project, rubber, speedometer } from './physics'
import { pushed } from './pushed'

const open: symbol[] = []

interface Watcher {
  onclose: (() => void) | null
  destroy(): void
}
function watchClose(fn: () => void): Watcher | null {
  const Kind = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher
  if (!Kind) return null
  try {
    const w = new Kind()
    w.onclose = fn
    return w
  } catch {
    return null
  }
}

/** Focus stays inside, Escape closes only the topmost sheet, and focus returns where it was. */
function useModal(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const me = Symbol()
    open.push(me)
    const before = document.activeElement as HTMLElement | null
    // Something inside may have taken the focus already, such as a search field.
    if (!ref.current?.contains(before)) ref.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (open.at(-1) !== me) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        close.current()
      }
      if (e.key !== 'Tab' || !ref.current) return
      const items = [...ref.current.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled)')].filter((n) => n.offsetParent)
      const [first, last] = [items[0], items.at(-1)]
      const at = document.activeElement
      if (e.shiftKey && (at === first || at === ref.current)) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && at === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    // On Android the back gesture closes the sheet instead of leaving the screen.
    const watcher = watchClose(() => close.current())
    return () => {
      open.splice(open.indexOf(me), 1)
      document.removeEventListener('keydown', onKey, true)
      watcher?.destroy()
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [])
  return ref
}

interface Shown {
  title: string
  onClose: () => void
  children: ReactNode
  /** Fills the screen and pushes the app back, for lists to walk through. */
  tall?: boolean
}
const RISE = { duration: 0.46 }

/** Follows the finger from its header, and from its content once that is scrolled to the top. */
function Panel({ title, onClose, children, tall = false }: Shown) {
  const ref = useModal(onClose)
  const scrim = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const id = useId()
  const [present, remove] = usePresence()
  const calm = useReducedMotion()
  const y = useMotionValue(window.innerHeight)
  const height = useRef(window.innerHeight)
  /** The speed the finger left the sheet with. */
  const speed = useRef(0)
  const open = (v: number) => 1 - Math.min(1, Math.max(0, v / height.current))
  const opacity = useTransform(y, open)
  /** Everything that moves with the sheet: itself, the shade behind it, and the app it pushes back. */
  const parts = () => {
    const stage = tall && !calm ? document.querySelector('.stage') : null
    return [
      { el: ref.current, at: (v: number) => ({ transform: `translateY(${v}px)` }) },
      { el: scrim.current, at: (v: number) => ({ opacity: open(v) }) },
      { el: stage, at: (v: number) => ({ transform: `scale(${1 - open(v) * 0.07})` }) },
      { el: stage, at: (v: number) => ({ borderRadius: `${open(v) * 34}px` }) },
    ]
  }
  const grab = useRef<{ from: number; at: number; speed: ReturnType<typeof speedometer> } | null>(null)

  useMotionValueEvent(y, 'change', (v) => {
    if (tall) pushed.set(calm ? 0 : open(v))
  })
  useLayoutEffect(() => {
    steady(520)
    height.current = (ref.current?.offsetHeight ?? window.innerHeight) + 16
    if (present) {
      if (y.get() > height.current) y.jump(height.current)
      carry(y, 0, calm ? { duration: 0 } : RISE, parts())
      return
    }
    let live = true
    carry(y, height.current, { duration: calm ? 0 : 0.36, velocity: Math.max(0, speed.current) }, parts(), () => live && remove?.())
    return () => {
      live = false
    }
    // Runs when the sheet arrives and when it leaves.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [present])
  useEffect(
    () => () => {
      if (tall) pushed.set(0)
    },
    [tall],
  )

  const take = (at: number) => {
    halt(y)
    speed.current = 0
    grab.current = { from: y.get(), at, speed: speedometer() }
  }
  const pull = (at: number) => {
    const g = grab.current
    if (!g) return
    steady(400)
    g.speed.add(at)
    const to = g.from + at - g.at
    y.set(to < 0 ? rubber(to, 120) : to)
  }
  const drop = () => {
    const g = grab.current
    if (!g) return
    grab.current = null
    const thrown = g.speed.read()
    speed.current = thrown
    // Follow the throw: close when it would land past a third of the sheet.
    if (y.get() + project(thrown, 0.995) > height.current / 3 && thrown > -80) onClose()
    else carry(y, 0, { ...RISE, bounce: 0.14, velocity: thrown }, parts())
  }
  const pulls = useRef({ take, pull, drop })
  useEffect(() => {
    pulls.current = { take, pull, drop }
  })
  useEffect(() => {
    const el = body.current
    if (!el) return
    let start: { x: number; y: number; mine: boolean | null } | null = null
    const down = (e: TouchEvent) => {
      const at = e.touches[0]
      start = e.touches.length > 1 || (e.target as Element).closest('input[type=range], .glide, .scroller') ? null : { x: at.clientX, y: at.clientY, mine: null }
    }
    const move = (e: TouchEvent) => {
      if (!start || start.mine === false) return
      const at = e.touches[0]
      const [dx, dy] = [at.clientX - start.x, at.clientY - start.y]
      if (start.mine === null) {
        if (Math.hypot(dx, dy) < 4) return
        start.mine = el.scrollTop <= 0 && dy > Math.abs(dx) && e.cancelable
        if (!start.mine) return
        pulls.current.take(at.clientY)
      }
      e.preventDefault()
      pulls.current.pull(at.clientY)
    }
    const up = (e: TouchEvent) => {
      if (start?.mine) {
        pulls.current.drop()
        // A finger that only trembled meant to tap.
        const at = e.changedTouches[0]
        if (e.type === 'touchend' && Math.hypot(at.clientX - start.x, at.clientY - start.y) < 10) (e.target as Element).closest<HTMLElement>('button, a, [role=radio], [role=switch]')?.click()
      }
      start = null
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => {
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
    }
  }, [])

  return (
    <>
      <motion.div ref={scrim} className="scrim" style={{ opacity, pointerEvents: present ? 'auto' : 'none' }} onClick={onClose} />
      <motion.div ref={ref} className={tall ? 'sheet tall' : 'sheet'} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} style={{ y }}>
        <header
          onPointerDown={(e) => {
            if (!e.isPrimary || (e.target as Element).closest('button')) return
            e.currentTarget.setPointerCapture(e.pointerId)
            take(e.clientY)
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && pull(e.clientY)}
          onPointerUp={drop}
          onPointerCancel={drop}
        >
          <div>
            <h2 id={id}>{title}</h2>
            <button className="close" onClick={onClose} aria-label={t('إغلاق')}>
              <X size={18} strokeWidth={2.4} />
            </button>
          </div>
        </header>
        <div className="body" ref={body}>{children}</div>
      </motion.div>
    </>
  )
}

export function Sheet({ open: shown, ...rest }: Shown & { open: boolean }) {
  return createPortal(<AnimatePresence>{shown && <Panel key="sheet" {...rest} />}</AnimatePresence>, document.getElementById('root')!)
}

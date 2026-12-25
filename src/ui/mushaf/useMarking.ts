import { useEffect, useRef, type RefObject } from 'react'
import { MAX_AYAT } from '../../../shared/ref'
import { placeOf } from '../../lib/quran'
import { buzz } from '../../lib/state'

export interface Selection {
  from: number
  to: number
  /** Where the finger was, for the menu to grow from. */
  x: number
  top: number
  bottom: number
  /** The finger is still choosing, so the menu waits. */
  busy?: boolean
}

interface Props {
  roll: RefObject<HTMLDivElement | null>
  ready: boolean
  sel: Selection | null
  setSel: (s: Selection | null) => void
  /** Set while the finger marks ayat, so that it does not turn the page. */
  marked: RefObject<boolean>
  swallow: RefObject<number>
  /** The sheet in the hand, if there is one. */
  sheetOf: RefObject<unknown>
}

/** Marks ayat on the page: a tap for one, or a held finger that slides over several. */
export function useMarking({ roll, ready, sel, setSel, marked, swallow, sheetOf }: Props) {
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
  }, [ready, roll, marked, swallow, sheetOf])
  return select
}

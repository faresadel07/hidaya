/**
 * A sheet of paper that turns. The sheet is flat up to the fold, winds around a cylinder there, and lies on its back beyond it.
 * Each part is a copy of the page seen through a window, and only transforms change while it moves, so the graphics chip does all the work.
 * Lengths are measured from the spine, which is on the right of the page being turned.
 */
type Matrix = readonly [number, number, number, number, number, number]
const mul = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
]
const css = (m: Matrix) => `matrix(${m.map((v) => v.toFixed(5)).join()})`

/** Windows on the way up the cylinder, where the print still shows, and over its top, where the back does. */
const RISE = 2
const OVER = 7
/** Width of the window of a strip before it is scaled to its part of the cylinder. */
const PANE = 40

export interface Sheet {
  /** The page as it lies: its box inside `host`. */
  left: number
  top: number
  width: number
  height: number
}
export interface Turn {
  /** `edge`: where the free edge of the sheet is, from `width` (lying flat) to `end` (turned away). `tilt` in radians, `grip` the height of the finger. */
  set(edge: number, tilt: number, grip: number): void
  readonly end: number
  remove(): void
}

const el = (name: string, parent: Element) => {
  const n = document.createElement('div')
  n.className = name
  parent.append(n)
  return n
}
function copy(page: Element, into: Element) {
  const n = page.cloneNode(true) as HTMLElement
  n.style.visibility = ''
  into.append(n)
  // A page that scrolls inside itself is copied where it stands.
  const from = [page, ...page.querySelectorAll('.leaf')]
  ;[n, ...n.querySelectorAll('.leaf')].forEach((c, i) => {
    if (from[i].scrollTop) c.scrollTop = from[i].scrollTop
  })
}

/** `back`: what is printed behind the sheet; without it the back is plain paper and the sheet leaves the screen. */
export function makeTurn(host: Element, front: Element, back: Element | null, box: Sheet): Turn {
  const { width: W, height: H } = box
  const radius = Math.min(46, W * 0.1)
  const big = 2 * (W + H)
  const room = el('turning', host)
  room.setAttribute('aria-hidden', 'true')
  room.inert = true

  interface Part {
    pane: HTMLElement
    page: HTMLElement
    width: number
  }
  const part = (kind: string, width: number, print: Element | null, mirrored: boolean): Part => {
    const pane = el(`pane ${kind}`, room)
    pane.style.width = `${width}px`
    pane.style.height = `${big}px`
    const page = el('sheet-of', pane)
    page.style.width = `${W}px`
    page.style.height = `${H}px`
    if (print) {
      const face = el('face', page)
      // The back is printed to be read from behind.
      if (mirrored) face.style.transform = 'scaleX(-1)'
      copy(print, face)
    }
    return { pane, page, width }
  }
  const under = el('under', room)
  under.style.height = `${big}px`
  const flat = part('flat', big, front, false)
  const strips = Array.from({ length: RISE + OVER }, (_, i) => {
    const s = part(i < RISE ? 'rise' : 'over', PANE, i < RISE ? front : back, i >= RISE)
    const angle = (k: number) => (k <= RISE ? (k / RISE) * 0.5 : 0.5 + ((k - RISE) / OVER) * 0.5) * Math.PI
    const [a, b] = [angle(i), angle(i + 1)]
    const shade = el('shade', s.page)
    // Light falls from above: the paper darkens as it stands up and clears as it lies down again.
    shade.style.setProperty('--a', String(1 - Math.abs(Math.cos(a))))
    shade.style.setProperty('--b', String(1 - Math.abs(Math.cos(b))))
    shade.style.width = `${PANE}px`
    shade.style.height = `${big}px`
    return { ...s, a, b, shade }
  })
  const flap = part('flap', big, back, true)
  const gloss = el('gloss', flap.page)
  gloss.style.height = `${big}px`

  /** Shows the stretch of the sheet that starts at `from` and is `span` long at `to`, `size` long. */
  const show = ({ pane, page, width }: Part, map: Matrix, back: Matrix, from: number, span: number, to: number, size: number, shade?: HTMLElement) => {
    const y = -big / 2
    const k = span / width
    pane.style.transform = css(mul(map, [size / width, 0, 0, 1, to, y]))
    page.style.transform = css(mul([1 / k, 0, 0, 1, -from / k, -y], back))
    if (shade) shade.style.transform = css(mul(map, [k, 0, 0, 1, from, y]))
  }

  const end = -W - (back ? 0 : 2 * radius + Math.PI * radius + 60 + H * 0.36)
  return {
    end,
    set(edge, lean, grip) {
      // Lying flat there is nothing to tilt, and the back of a book page ends up straight.
      const gone = Math.min(1, Math.max(0, (W - edge) / (2 * W)))
      const tilt = lean * Math.min(1, (W - edge) / 130) * (back ? Math.min(1, (1 - gone) * 3) : 1)
      const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)]
      const R = back ? Math.max(0.5, radius * Math.min(1, (1 - gone) * 5)) : radius
      // How far the edge has come along the way the paper bends, and the fold that brings it there.
      const far = W * cos
      const goal = far - Math.max(0, W - edge) / cos
      let fold = (goal + far - Math.PI * R) / 2
      if (far - fold < Math.PI * R) {
        let [lo, hi] = [far - Math.PI * R, far]
        for (let i = 0; i < 22; i++) {
          fold = (lo + hi) / 2
          if (fold + R * Math.sin((far - fold) / R) > goal) hi = fold
          else lo = fold
        }
      }
      // From lengths along the bend, measured leftwards, to the screen, and back.
      const map: Matrix = [-cos, -sin, -sin, cos, W, grip]
      const home: Matrix = [-cos, -sin, -sin, cos, W * cos + grip * sin, W * sin - grip * cos]
      show(flat, map, home, fold - big, big, fold - big, big)
      for (const s of strips) {
        // Neighbours overlap by a hair, so nothing shines through between them.
        const from = fold + R * s.a
        const span = R * (s.b - s.a)
        const size = R * (Math.sin(s.b) - Math.sin(s.a))
        const more = 1 + 0.7 / Math.max(0.7, Math.abs(size))
        show(s, map, home, from, span * more, fold + R * Math.sin(s.a), size * more, s.shade)
      }
      const from = fold + Math.PI * R
      show(flap, map, home, from, big, fold, -big)
      gloss.style.transform = css(mul(map, [1, 0, 0, 1, from, -big / 2]))
      const lift = Math.min(1, Math.max(0, far - fold) / (R * 2))
      under.style.transform = css(mul(map, [1, 0, 0, 1, fold + R * Math.sin(Math.min(Math.PI / 2, (far - fold) / R)) - 6, -big / 2]))
      under.style.opacity = String(lift * (back ? Math.min(1, (1 - gone) * 4) : 1))
    },
    remove: () => room.remove(),
  }
}

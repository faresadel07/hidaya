import { ROOM, type Answer, type Place, type Rgba, type Say, type Tone } from './talk'

export interface Lens {
  /** Whether the glass can take the next touch. */
  ready(): boolean
  hold(x: number, place: Place, from: Place, shown: boolean): void
  move(x: number, place: Place | null): void
  drop(place: Place | null, velocity: number): void
  close(): void
}

let worker: Worker | null = null
let broken = false
let last = 0
const hears = new Map<number, (a: Answer) => void>()
/** One worker serves every bar. */
function helper() {
  if (worker || broken) return worker
  if (!('transferControlToOffscreen' in HTMLCanvasElement.prototype) || typeof OffscreenCanvas === 'undefined') return null
  const fail = () => {
    broken = true
    worker?.terminate()
    worker = null
    for (const [id, hear] of hears) hear({ is: 'lost', id })
  }
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Answer>) => hears.get(data.id)?.(data)
    worker.onerror = fail
  } catch {
    fail()
  }
  return worker
}

let dot: CanvasRenderingContext2D | null = null
/** Any colour the page can name, in parts from 0 to 1. */
function parts(colour: string): Rgba {
  dot ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!
  dot.clearRect(0, 0, 1, 1)
  dot.fillStyle = colour
  dot.fillRect(0, 0, 1, 1)
  return [...dot.getImageData(0, 0, 1, 1).data].map((v) => v / 255) as Rgba
}

const picture = (svg: SVGSVGElement, size: DOMRect, sharp: number) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const copy = svg.cloneNode(true) as SVGSVGElement
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('width', String(size.width * sharp))
    copy.setAttribute('height', String(size.height * sharp))
    copy.style.color = '#000'
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`
  })

/** The icons and words of the row, each exactly where the page has it. */
async function trace(bar: HTMLElement, sharp: number) {
  // The bar may be sliding in or be scaled for now; its own measure is what counts.
  const outer = bar.getBoundingClientRect()
  const [width, height] = [bar.offsetWidth, bar.offsetHeight]
  const k = width / outer.width
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width * sharp), height: Math.round(height * sharp) })
  const pen = canvas.getContext('2d')!
  pen.scale(sharp, sharp)
  const at = (r: DOMRect) => new DOMRect((r.x - outer.x) * k, (r.y - outer.y) * k, r.width * k, r.height * k)
  const icons: [SVGSVGElement, DOMRect][] = []
  for (const option of bar.querySelectorAll('.opts [data-g]')) {
    option.querySelectorAll('svg').forEach((s) => icons.push([s, at(s.getBoundingClientRect())]))
    const words = document.createTreeWalker(option, NodeFilter.SHOW_TEXT)
    for (let n = words.nextNode(); n; n = words.nextNode()) {
      const own = n.parentElement!
      if (!n.textContent?.trim() || own.closest('.dot, .sr')) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      const r = at(range.getBoundingClientRect())
      const look = getComputedStyle(own)
      pen.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`
      if (look.letterSpacing !== 'normal' && 'letterSpacing' in pen) pen.letterSpacing = look.letterSpacing
      pen.direction = look.direction as CanvasDirection
      pen.textAlign = 'left'
      const m = pen.measureText(n.textContent)
      const [up, down] = [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent]
      pen.fillText(n.textContent, r.x, r.y + (r.height - up - down) / 2 + up)
    }
  }
  const drawn = await Promise.all(icons.map(([s, r]) => picture(s, r, sharp)))
  drawn.forEach((img, i) => pen.drawImage(img, icons[i][1].x, icons[i][1].y, icons[i][1].width, icons[i][1].height))
  return { row: await createImageBitmap(canvas), width, height }
}

/** Gives a bar its glass. While it is touched the whole row is drawn there; at rest the page shows its own. */
export function openLens(bar: HTMLElement): Lens | null {
  const w = helper()
  if (!w) return null
  const id = ++last
  const sharp = Math.min(3, window.devicePixelRatio || 1)
  const canvas = document.createElement('canvas')
  canvas.className = 'glass-lens'
  canvas.setAttribute('aria-hidden', 'true')
  bar.append(canvas)
  let [open, traced, live, closed] = [false, false, false, false]
  let tracing = 0
  const say = (m: Say, give: Transferable[] = []) => w.postMessage(m, give)

  const draw = async () => {
    const mine = ++tracing
    try {
      await document.fonts.ready
      if (closed || mine !== tracing || !bar.offsetWidth) return
      const made = await trace(bar, sharp)
      if (closed || mine !== tracing) return made.row.close()
      canvas.style.width = `${made.width + ROOM * 2}px`
      canvas.style.height = `${made.height + ROOM * 2}px`
      say({ do: 'row', id, ...made }, [made.row])
      traced = true
    } catch {
      traced = false
    }
  }
  let late = 0
  const rest = () => {
    window.clearTimeout(late)
    live = false
    bar.removeAttribute('data-glass')
  }
  hears.set(id, ({ is }) => {
    if (is === 'open') open = true
    else if (is === 'seen') requestAnimationFrame(() => live && bar.setAttribute('data-glass', ''))
    else if (is === 'still') {
      rest()
      // The page's own row is on the screen again before the glass goes.
      requestAnimationFrame(() => requestAnimationFrame(() => !live && !closed && say({ do: 'clear', id })))
    } else {
      open = false
      rest()
    }
  })
  const surface = canvas.transferControlToOffscreen()
  say({ do: 'open', id, canvas: surface, sharp }, [surface])
  void draw()
  const row = bar.querySelector('.opts')
  let soon = 0
  const again = () => {
    window.clearTimeout(soon)
    soon = window.setTimeout(() => void draw(), 60)
  }
  const watch = new MutationObserver(again)
  if (row) watch.observe(row, { childList: true, characterData: true, subtree: true })
  let size = `${bar.offsetWidth},${bar.offsetHeight}`
  const measure = new ResizeObserver(() => {
    const next = `${bar.offsetWidth},${bar.offsetHeight}`
    if (next !== size) again()
    size = next
  })
  measure.observe(bar)

  const tone = (): Tone => {
    const ink = parts(getComputedStyle(bar.querySelector('.opts [data-g]:not([aria-current])') ?? bar).color)
    const pill = bar.querySelector('.lens')
    return {
      ink,
      tint: parts(getComputedStyle(bar.querySelector('.twin [data-g]') ?? bar).color),
      lit: pill ? parts(getComputedStyle(pill, '::before').backgroundColor) : [0, 0, 0, 0],
      bright: ink[0] + ink[1] + ink[2] < 1.5,
    }
  }
  return {
    ready: () => open && traced,
    hold(x, place, from, shown) {
      window.clearTimeout(late)
      live = true
      say({ do: 'hold', id, x, place, from, tone: tone(), shown })
    },
    move: (x, place) => say({ do: 'move', id, x, place }),
    drop(place, velocity) {
      say({ do: 'drop', id, place, velocity })
      // Whatever becomes of the glass, the page's own row comes back.
      window.clearTimeout(late)
      late = window.setTimeout(rest, 1600)
    },
    close() {
      closed = true
      watch.disconnect()
      measure.disconnect()
      window.clearTimeout(soon)
      window.clearTimeout(late)
      hears.delete(id)
      say({ do: 'close', id })
      canvas.remove()
    },
  }
}

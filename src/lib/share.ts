import { t } from './i18n'
import type { Content } from './content'
import { css, palette, sky } from './sky'

const [W, H] = [1080, 1350]

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > max) {
      lines.push(line)
      line = word
    } else line = next
  }
  return line ? [...lines, line] : lines
}

/** The khatam star lattice behind the text. */
function lattice(ctx: CanvasRenderingContext2D) {
  const s = 180
  ctx.lineWidth = 1.5
  for (let y = 0; y <= H + s; y += s)
    for (let x = 0; x <= W + s; x += s) {
      const fade = Math.min(1, Math.abs(y - H / 2) / (H / 2))
      ctx.strokeStyle = `rgb(255 255 255 / ${0.015 + fade * 0.085})`
      const r = s * 0.27
      ctx.strokeRect(x - r, y - r, r * 2, r * 2)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.PI / 4)
      ctx.strokeRect(-r, -r, r * 2, r * 2)
      ctx.restore()
      ctx.beginPath()
      ctx.moveTo(x + r * Math.SQRT2, y)
      ctx.lineTo(x + s - r * Math.SQRT2, y)
      ctx.moveTo(x, y + r * Math.SQRT2)
      ctx.lineTo(x, y + s - r * Math.SQRT2)
      ctx.stroke()
    }
}

/** Draws the text on the sky as it is right now. The words are never shortened: the type shrinks until all of it fits. */
export async function drawCard(c: Content): Promise<Blob> {
  const family = c.quran ? 'Hafs' : 'Noto Naskh Arabic'
  await Promise.all([document.fonts.load(`40px "${family}"`, c.text), document.fonts.load('600 40px "IBM Plex Sans Arabic"', c.label)])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  const { alt, evening } = sky.get()
  const p = palette(alt, evening)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, css(p.top))
  g.addColorStop(0.62, css(p.mid))
  g.addColorStop(1, css(p.low))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgb(5 10 32 / 0.34)'
  ctx.fillRect(0, 0, W, H)
  lattice(ctx)

  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  const room = H - 420
  let size = 78
  let lines: string[] = []
  for (; size > 16; size -= 2) {
    ctx.font = `${size}px "${family}"`
    lines = wrap(ctx, c.text, W - 190)
    if (lines.length * size * 1.95 <= room) break
  }
  const step = size * 1.95
  const top = 110 + room / 2 - ((lines.length - 1) * step) / 2
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + i * step))

  const ui = '-apple-system, BlinkMacSystemFont, "IBM Plex Sans Arabic", sans-serif'
  ctx.font = `600 36px ${ui}`
  ctx.fillText(c.label, W / 2, H - 236)
  if (c.source) {
    // Who narrated it is never cut either: a longer source is set smaller, up to three lines.
    let small = 28
    let source: string[] = []
    for (; small >= 14; small -= 2) {
      ctx.font = `400 ${small}px ${ui}`
      source = wrap(ctx, c.source, W - 200)
      if (source.length <= (small > 24 ? 2 : 3)) break
    }
    ctx.fillStyle = 'rgb(255 255 255 / 0.9)'
    source.forEach((l, i) => ctx.fillText(l, W / 2, H - 182 + i * small * 1.5))
  }
  ctx.font = `600 28px ${ui}`
  ctx.fillStyle = 'rgb(255 255 255 / 0.8)'
  ctx.fillText(t('هداية'), W / 2, H - 72)
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/png'))
}

/** Opens the system share sheet, or saves the file where there is none. Cancelling does nothing. */
export async function shareFile(blob: Blob, name: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([blob], name, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'saved'
}
export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

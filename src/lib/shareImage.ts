// Generates a professional, story-ready (1080x1920) shareable image: a vivid
// ornate mosque-dome background with the verse/dhikr inside a clean cream card
// framed by ﴿ ﴾ ornaments.

export interface CardData {
  text: string
  source?: string // e.g. "الكهف: ٢٤" or "أذكار الصباح"
  kind: 'ayah' | 'dhikr'
}

const W = 1080
const H = 1920

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const ir = img.width / img.height
  const br = W / H
  let dw: number, dh: number, dx: number, dy: number
  if (ir > br) {
    dh = H
    dw = H * ir
    dx = (W - dw) / 2
    dy = 0
  } else {
    dw = W
    dh = W / ir
    dx = 0
    dy = (H - dh) / 2
  }
  ctx.drawImage(img, dx, dy, dw, dh)
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = w
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

async function ensureFonts() {
  try {
    await Promise.all([
      (document as any).fonts.load('700 80px "Amiri Quran"'),
      (document as any).fonts.load('700 72px "Amiri"'),
      (document as any).fonts.load('700 36px "IBM Plex Sans Arabic"'),
      (document as any).fonts.load('500 30px "IBM Plex Sans Arabic"'),
    ])
    await (document as any).fonts.ready
  } catch {
    /* fall back */
  }
}

export async function makeCardBlob(data: CardData, bgUrl: string): Promise<Blob> {
  await ensureFonts()
  const bg = await loadImage(bgUrl).catch(() => null)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ;(ctx as any).direction = 'rtl'
  ctx.textAlign = 'center'

  // Vivid dome background
  ctx.fillStyle = '#e9e2d4'
  ctx.fillRect(0, 0, W, H)
  if (bg) drawCover(ctx, bg)

  // Gentle vignette for depth + brand legibility
  const vg = ctx.createLinearGradient(0, 0, 0, H)
  vg.addColorStop(0, 'rgba(20,15,10,0.18)')
  vg.addColorStop(0.5, 'rgba(20,15,10,0)')
  vg.addColorStop(1, 'rgba(20,15,10,0.42)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, W, H)

  // Compose the bracketed text
  const isAyah = data.kind === 'ayah'
  const family = isAyah ? '"Amiri Quran", serif' : '"Amiri", serif'
  const bracketed = `﴿ ${data.text} ﴾`

  const cardX = 78
  const cardW = W - cardX * 2
  const pad = 64
  const maxText = cardW - pad * 2

  // Fit the font size
  let fontSize = 82
  let lines: string[] = []
  const gap = 1.7
  for (; fontSize >= 44; fontSize -= 3) {
    ctx.font = `700 ${fontSize}px ${family}`
    lines = wrapLines(ctx, bracketed, maxText)
    if (lines.length * fontSize * gap <= 900) break
  }

  const lineH = fontSize * gap
  const hasSource = !!data.source
  const sourceH = hasSource ? 70 : 0
  const cardH = pad * 2 + lines.length * lineH + sourceH
  const cardY = H * 0.43 - cardH / 2

  // Card with soft shadow
  ctx.save()
  ctx.shadowColor = 'rgba(15,11,7,0.32)'
  ctx.shadowBlur = 70
  ctx.shadowOffsetY = 24
  ctx.fillStyle = 'rgba(250,247,241,0.97)'
  roundRect(ctx, cardX, cardY, cardW, cardH, 48)
  ctx.fill()
  ctx.restore()

  // Thin gold inner keyline
  ctx.strokeStyle = 'rgba(176,138,74,0.4)'
  ctx.lineWidth = 2
  roundRect(ctx, cardX + 16, cardY + 16, cardW - 32, cardH - 32, 36)
  ctx.stroke()

  // Verse text (dark)
  ctx.fillStyle = '#231a0f'
  ctx.font = `700 ${fontSize}px ${family}`
  let y = cardY + pad + fontSize * 0.82
  for (const line of lines) {
    ctx.fillText(line, W / 2, y)
    y += lineH
  }

  // Source
  if (hasSource) {
    ctx.fillStyle = '#9a7430'
    ctx.font = '700 38px "IBM Plex Sans Arabic", sans-serif'
    ctx.fillText(data.source as string, W / 2, y + 4)
  }

  // Subtle brand at the very bottom
  ctx.fillStyle = 'rgba(252,249,243,0.92)'
  ctx.font = '700 40px "IBM Plex Sans Arabic", sans-serif'
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 14
  ctx.fillText('هداية', W / 2, H - 96)
  ctx.shadowBlur = 0

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png')
  })
}

export function downloadBlob(blob: Blob, name = 'hidaya.png') {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

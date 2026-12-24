/** Page fonts of the printed Madinah mushaf (King Fahd Complex), one per page, served by Quran Foundation. */
export type Ink = 'light' | 'sepia' | 'dark'
const CDN = 'https://verses.quran.foundation/fonts/quran/hafs'
const colrv1 = () => CSS.supports('font-tech(color-COLRv1)') && CSS.supports('font-palette: --x')
/** Palettes inside each font: with tajweed colours, then plain. */
const PALETTE: Record<Ink, [colour: number, plain: number]> = { light: [0, 3], dark: [1, 4], sepia: [2, 5] }

export interface PageFont {
  family: string
  palette: string
}
function source(page: number, ink: Ink, tajweed: boolean): { family: string; url: string; palette: string } {
  if (colrv1()) return { family: `qcf${page}`, url: `${CDN}/v4/colrv1/woff2/p${page}.woff2`, palette: `--ink${PALETTE[ink][tajweed ? 0 : 1]}` }
  if (!tajweed) return { family: `qcf${page}-plain`, url: `${CDN}/v2/woff2/p${page}.woff2`, palette: 'normal' }
  const tone = ink === 'dark' ? 'dark' : 'light'
  return { family: `qcf${page}-${tone}`, url: `${CDN}/v4/ot-svg/${tone}/woff2/p${page}.woff2`, palette: 'normal' }
}

const loaded = new Map<string, Promise<void>>()
let sheet: HTMLStyleElement | undefined

/** Resolves when the page can be drawn in its own font, rejects when the font cannot be reached. */
export function pageFont(page: number, ink: Ink, tajweed: boolean): { font: PageFont; ready: Promise<void> } {
  const { family, url, palette } = source(page, ink, tajweed)
  let ready = loaded.get(family)
  if (!ready) {
    if (!sheet) document.head.append((sheet = document.createElement('style')))
    const palettes = palette === 'normal' ? '' : [1, 2, 3, 4, 5].map((n) => `@font-palette-values --ink${n}{font-family:${family};base-palette:${n}}`).join('')
    sheet.append(palettes)
    const face = new FontFace(family, `url(${url})`, { display: 'block' })
    ready = face.load().then((f) => void document.fonts.add(f))
    ready.catch(() => loaded.delete(family))
    loaded.set(family, ready)
  }
  return { font: { family, palette: palette === '--ink0' ? 'normal' : palette }, ready }
}

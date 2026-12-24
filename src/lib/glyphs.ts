/** Page fonts of the printed Madinah mushaf (King Fahd Complex), one per page, served by Quran Foundation. */
export type Ink = 'light' | 'sepia' | 'dark'
const HOME = 'https://verses.quran.foundation/fonts/quran/hafs'
/** The same files, byte for byte, from the public source of Quran.com at one fixed version, for networks that do not reach the first. */
const MIRROR = 'https://cdn.jsdelivr.net/gh/quran/quran.com-frontend-next@4e2473e7fc659554f493234833f2466146a0c5b4/public/fonts/quran/hafs'
/** How long the first source has before the second is asked as well, and how long both have together. */
const PATIENCE = 2500
const LIMIT = 20_000

const tech = (name: string) => CSS.supports(`font-tech(${name})`)
const colrv1 = () => tech('color-COLRv1') && CSS.supports('font-palette: --x')
/** Safari has long drawn SVG letters; before `font-tech` there was no way to ask. */
const svg = () => tech('color-SVG') || (/AppleWebKit/.test(navigator.userAgent) && !/Chrom|Android/.test(navigator.userAgent))

export interface PageFont {
  family: string
  palette: string
  /** The letters of this font are black, and the page turns them light. */
  darkInk: boolean
}
function source(page: number, ink: Ink, tajweed: boolean): PageFont & { path: string } {
  // On black paper the light colours are inverted instead of asking the font for its night colours: a browser that ignored that would leave black on black.
  if (tajweed && colrv1()) return { family: `qcf${page}`, path: `v4/colrv1/woff2/p${page}`, palette: ink === 'sepia' ? '--sepia' : 'normal', darkInk: ink === 'dark' }
  if (tajweed && svg()) {
    const tone = ink === 'dark' ? 'dark' : 'light'
    return { family: `qcf${page}-${tone}`, path: `v4/ot-svg/${tone}/woff2/p${page}`, palette: 'normal', darkInk: false }
  }
  // Plain letters take the colour of the text around them.
  return { family: `qcf${page}-plain`, path: `v2/woff2/p${page}`, palette: 'normal', darkInk: false }
}

/** The first source, and the second as soon as the first fails or takes too long. */
function fetchFace(family: string, path: string): Promise<FontFace> {
  return new Promise<FontFace>((resolve, reject) => {
    let failed = 0
    let asked = false
    const from = (base: string) =>
      new FontFace(family, `url(${base}/${path}.woff2)`, { display: 'block' }).load().then(
        (face) => {
          asked = true
          resolve(face)
        },
        () => {
          if (++failed === 2) reject(new Error('font'))
          else second()
        },
      )
    const second = () => {
      if (asked) return
      asked = true
      void from(MIRROR)
    }
    void from(HOME)
    window.setTimeout(second, PATIENCE)
    window.setTimeout(() => reject(new Error('font')), LIMIT)
  })
}

const loaded = new Map<string, Promise<void>>()
let sheet: HTMLStyleElement | undefined

/** Resolves when the page can be drawn in its own font, rejects when the font cannot be reached. */
export function pageFont(page: number, ink: Ink, tajweed: boolean): { font: PageFont; ready: Promise<void> } {
  const { path, ...font } = source(page, ink, tajweed)
  let ready = loaded.get(font.family)
  if (!ready) {
    if (!sheet) document.head.append((sheet = document.createElement('style')))
    if (!/-/.test(font.family)) sheet.append(`@font-palette-values --sepia{font-family:${font.family};base-palette:2}`)
    ready = fetchFace(font.family, path).then((face) => void document.fonts.add(face))
    ready.catch(() => loaded.delete(font.family))
    loaded.set(font.family, ready)
  }
  return { font, ready }
}

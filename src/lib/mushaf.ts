import { readStore, writeStore } from './storage'

// Page-exact colored Tajweed mushaf data, from the quran.com API.
const API = 'https://api.quran.com/api/v4'

export const TOTAL_PAGES = 604

export interface MushafChapter {
  id: number
  name: string // Arabic
  pages: [number, number]
  versesCount: number
  meccan: boolean
}

export interface PageVerse {
  id: number // global ayah number (1..6236) — used for audio
  key: string // "2:1"
  surah: number
  ayah: number
  tajweed: string // text with <tajweed class=..> tags
}

export interface MushafPage {
  page: number
  verses: PageVerse[]
  surahs: number[] // surah numbers present on this page
  juz: number
}

const arDigits = (s: string | number) =>
  String(s).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
export const toArabicDigits = arDigits

export async function getMushafChapters(): Promise<MushafChapter[]> {
  const cached = readStore<MushafChapter[] | null>('mushaf:chapters', null)
  if (cached && cached.length === 114) return cached
  const res = await fetch(`${API}/chapters?language=ar`)
  if (!res.ok) throw new Error('فشل تحميل بيانات السور')
  const json = await res.json()
  const list: MushafChapter[] = json.chapters.map((c: any) => ({
    id: c.id,
    name: c.name_arabic as string,
    pages: c.pages as [number, number],
    versesCount: c.verses_count,
    meccan: c.revelation_place === 'makkah',
  }))
  writeStore('mushaf:chapters', list)
  return list
}

export async function getMushafPage(page: number): Promise<MushafPage> {
  const cacheKey = `mushaf:page:${page}`
  const cached = readStore<MushafPage | null>(cacheKey, null)
  if (cached) return cached

  const verses: PageVerse[] = []
  let juz = 0
  let p = 1
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const url = `${API}/verses/by_page/${page}?fields=text_uthmani_tajweed,juz_number,chapter_id&per_page=50&page=${p}`
    const res = await fetch(url)
    if (!res.ok) throw new Error('فشل تحميل الصفحة')
    const json = await res.json()
    for (const v of json.verses) {
      const [s, a] = String(v.verse_key).split(':').map(Number)
      verses.push({ id: v.id, key: v.verse_key, surah: s, ayah: a, tajweed: v.text_uthmani_tajweed })
      if (!juz) juz = v.juz_number
    }
    const total = json.pagination?.total_pages ?? 1
    if (p >= total) break
    p += 1
  }

  const surahs = [...new Set(verses.map((v) => v.surah))]
  const result: MushafPage = { page, verses, surahs, juz }
  writeStore(cacheKey, result)
  return result
}

export function getLastPage(): number {
  return readStore<number>('mushaf:lastpage', 1)
}
export function setLastPage(page: number) {
  writeStore('mushaf:lastpage', page)
}

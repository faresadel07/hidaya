import index from '../data/quran-index.json'
import { EN, extra, t } from './i18n'

export interface Surah {
  n: number
  name: string
  ayat: number
  page: number
  makki: boolean
  /** Global id of its first ayah. */
  first: number
}
let running = 1
export const SURAHS: readonly Surah[] = (index.surahs as [string, number, number, number][]).map(([name, ayat, page, makki], i) => {
  const s = { n: i + 1, name, ayat, page, makki: makki === 1, first: running }
  running += ayat
  return s
})
export const PAGES = 604
export const AYAT = 6236
export const JUZ: readonly number[] = index.juz
const FIRST_ON_PAGE: readonly number[] = index.firstOnPage

const lastAtMost = (list: readonly number[], v: number) => {
  let lo = 0
  let hi = list.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (list[mid] <= v) lo = mid
    else hi = mid - 1
  }
  return lo
}
const SURAH_FIRSTS = SURAHS.map((s) => s.first)

/** Global ayah ids run from 1 to 6236. */
export const idOf = (surah: number, ayah: number) => SURAHS[surah - 1].first + ayah - 1
export function placeOf(id: number): { surah: Surah; ayah: number } {
  const surah = SURAHS[lastAtMost(SURAH_FIRSTS, id)]
  return { surah, ayah: id - surah.first + 1 }
}
export const pageOf = (id: number) => lastAtMost(FIRST_ON_PAGE, id) + 1
export const juzOf = (id: number) => lastAtMost(JUZ, id) + 1
export const firstOnPage = (page: number) => FIRST_ON_PAGE[page - 1]
export const isPage = (n: number) => Number.isInteger(n) && n >= 1 && n <= PAGES

/** One line of the printed Madinah mushaf: ayah id and its glyphs, repeated. */
export type Line = `s${number}` | 'b' | (number | string)[]

const cache = new Map<string, Promise<unknown>>()
function load<T>(path: string): Promise<T> {
  let hit = cache.get(path) as Promise<T> | undefined
  if (!hit) {
    // A download that hangs ends in the message with its retry button, not in an endless wait.
    hit = fetch(path, { signal: AbortSignal.timeout(30_000) }).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`)
      return r.json() as Promise<T>
    })
    // A failed download must not be remembered.
    hit.catch(() => cache.delete(path))
    cache.set(path, hit)
  }
  return hit
}
export const loadLayout = () => load<Line[][]>('/data/layout.json')
export const loadText = () => load<string[]>('/data/quran.json')
/** The Rowwad Translation Center's English, only asked for in the English interface. Its footnotes stay on QuranEnc, so their numbers are left out. */
export const loadEnglish = async (surah: number) => (await load<string[][]>('/data/all/english.json'))[surah - 1].map((a) => a.replace(/\[\d+\]/g, ''))
export const loadTafsir = async (surah: number) => (await load<string[][]>('/data/all/tafsir.json'))[surah - 1]

/** When each ayah begins in the recording of its surah, in milliseconds, surah by surah; null where the source has no sound times. From mp3quran.net. */
export const loadTiming = (recording: string) => load<(number[] | null)[]>(`/data/timing/${recording.replace('/', '-')}.json`)

export interface Dhikr {
  id: string
  repeat: number
  text?: string
  ayat?: [surah: number, from: number, to: number]
  when?: string
  fadl?: string
  takhrij: string
  grade: string
  enc?: number
  /** English of the wording, in the English interface. */
  english?: string
}
export interface DhikrSet {
  id: string
  title: string
  hint: string
  items: Dhikr[]
}
export interface Hadith {
  id: number
  title: string
  text: string
  explain: string
  benefits: string[]
  takhrij: string
  grade: string
  /** Set when the words above are the English edition; the Arabic wording is kept beside them. */
  arabic?: string
}
/** The English beside the Arabic is an addition: when it does not come, or not soon, the Arabic is shown without it. */
const extraEnglish = <T,>(file: Promise<T>): Promise<T | null> =>
  Promise.race([file.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 5000))])

/** Remembers what is complete. A list that is missing its English is made again the next time it is asked for. */
const once = <T,>(run: () => Promise<{ list: T; whole: boolean }>) => {
  let kept: Promise<T> | undefined
  return () => {
    kept ??= run().then(({ list, whole }) => {
      if (!whole) kept = undefined
      return list
    })
    kept.catch(() => (kept = undefined))
    return kept
  }
}
async function adhkarSets() {
  const sets = await load<DhikrSet[]>('/data/adhkar.json')
  if (!EN) return { list: sets, whole: true }
  // Adhkar from the Quran take their English from the translation of their surah.
  const numbers = [...new Set(sets.flatMap((s) => s.items.flatMap((d) => (d.ayat ? [d.ayat[0]] : []))))]
  const [english, ...ayat] = await Promise.all([extraEnglish(load<Record<string, string>>('/data/en/adhkar.json')), ...numbers.map((n) => extraEnglish(loadEnglish(n)))])
  const surahs = new Map(numbers.map((n, i) => [n, ayat[i]]))
  const meaning = (d: Dhikr) => (d.ayat ? surahs.get(d.ayat[0])?.slice(d.ayat[1] - 1, d.ayat[2]).join(' ') : undefined)
  const list = sets.map((s) => ({
    ...s,
    title: t(s.title),
    hint: t(s.hint),
    items: s.items.map((d) => ({ ...d, english: english?.[`${s.id}/${d.id}`] ?? meaning(d), when: d.when && t(d.when), fadl: d.fadl && t(d.fadl), takhrij: t(d.takhrij), grade: t(d.grade) })),
  }))
  return { list, whole: !!english && ayat.every(Boolean) }
}
async function hadithList() {
  const { items } = await load<{ items: Hadith[] }>('/data/hadith.json')
  if (!EN) return { list: items, whole: true }
  const file = await extraEnglish(load<{ items: Hadith[] }>('/data/en/hadith.json'))
  const english = new Map(file?.items.map((h) => [h.id, h]))
  // The few that HadeethEnc has not translated yet keep their Arabic, for when a friend sends one.
  return { list: items.map((h) => (english.has(h.id) ? { ...english.get(h.id)!, arabic: h.text } : h)), whole: !!file }
}
export const loadAdhkar = once(adhkarSets)
export const loadHadith = once(hadithList)
export const hadithUrl = (id: number) => `https://hadeethenc.com/${EN ? 'en' : 'ar'}/browse/hadith/${id}`

export const surahName = (s: Surah) => (EN ? extra.surahs[s.n - 1][0] : s.name)
export const surahTitle = (s: Surah) => (EN ? `Surah ${surahName(s)}` : `سورة ${s.name}`)

/** Same folding the search index was built with: no marks, one form per letter. */
export const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\p{M}\u0640\u06DD\u06DE\u06E5\u06E6\u06E9]/gu, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

let folded: Promise<string[]> | undefined
export function loadSearch(): Promise<string[]> {
  folded ??= load<string[]>('/data/search.json').then((list) => list.map(fold))
  folded.catch(() => (folded = undefined))
  return folded
}

/** A few well-known ayat for the daily card, chosen to stand complete on their own. */
export const DAILY_AYAT: readonly [surah: number, from: number, to: number][] = [
  [2, 152, 152], [2, 153, 153], [2, 186, 186], [2, 286, 286], [3, 8, 8], [3, 139, 139], [3, 159, 159], [3, 173, 173],
  [6, 162, 162], [7, 23, 23], [8, 2, 2], [9, 51, 51], [10, 62, 63], [11, 88, 88], [11, 114, 114], [13, 28, 28],
  [14, 7, 7], [14, 40, 41], [15, 97, 99], [16, 97, 97], [16, 128, 128], [17, 80, 80], [18, 10, 10], [20, 25, 28], [21, 87, 88],
  [23, 1, 2], [24, 35, 35], [25, 63, 63], [25, 74, 74], [26, 78, 82], [27, 62, 62], [29, 69, 69], [31, 17, 17], [33, 41, 43],
  [33, 56, 56], [35, 2, 2], [39, 53, 53], [40, 60, 60], [41, 30, 30], [41, 34, 34], [42, 19, 19], [47, 7, 7], [48, 4, 4],
  [49, 13, 13], [50, 16, 16], [52, 48, 48], [55, 60, 60], [57, 4, 4], [57, 16, 16], [59, 10, 10], [59, 22, 24], [64, 11, 11],
  [65, 2, 3], [66, 8, 8], [73, 8, 9], [87, 14, 15], [93, 3, 5], [94, 5, 8], [103, 1, 3], [112, 1, 4],
]

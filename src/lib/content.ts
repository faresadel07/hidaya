import { parseRef, type Ref } from '../../shared/ref'
import { arabicDigits, num } from './format'
import { EN, t } from './i18n'
import { idOf, loadAdhkar, loadEnglish, loadHadith, loadText, pageOf, SURAHS, surahTitle } from './quran'

export interface Content {
  kind: Ref['kind']
  /** What it is: «سورة البقرة ٢٥٥», «حديث شريف». */
  label: string
  text: string
  /** Meaning in English, in the English interface. */
  english?: string
  /** Quran is always set in the mushaf typeface. */
  quran: boolean
  /** Who narrated it, for hadith and dhikr. */
  source?: string
  /** Where to open it inside the app. */
  to: string
  ayah?: number
}
/** Consecutive ayat in Uthmani script. More than one are separated by their number medallions. */
export async function ayat(surah: number, from: number, to: number): Promise<string> {
  // The rub al-hizb sign divides the printed mushaf; it is not part of the ayah.
  const text = (await loadText()).slice(idOf(surah, 1) - 1).slice(0, to).map((a) => a.replace(/^\u06DE\s*/, ''))
  if (from === to) return text[from - 1]
  return text
    .slice(from - 1)
    .map((text, i) => `${text} ${arabicDigits(from + i)}`)
    .join(' ')
}
const range = (a: number, b: number) => (a === b ? num(a) : t('{0} إلى {1}', num(a), num(b)))
export const ayahLabel = (surah: number, from: number, to: number) => `${surahTitle(SURAHS[surah - 1])} ${range(from, to)}`

/** Turns a reference into the verified text that ships with the app. */
export async function resolve(raw: string): Promise<Content> {
  const ref = parseRef(raw)
  if (!ref) throw new Error('bad ref')
  if (ref.kind === 'ayah') {
    const a = idOf(ref.surah, ref.from)
    const english = EN ? (await loadEnglish(ref.surah).catch(() => null))?.slice(ref.from - 1, ref.to).join(' ') : undefined
    return { kind: 'ayah', label: ayahLabel(ref.surah, ref.from, ref.to), text: await ayat(ref.surah, ref.from, ref.to), quran: true, english, to: `/mushaf/${pageOf(a)}`, ayah: a }
  }
  if (ref.kind === 'hadith') {
    const h = (await loadHadith()).find((x) => x.id === ref.id)
    if (!h) throw new Error('missing hadith')
    return { kind: 'hadith', label: t('حديث شريف'), text: h.arabic ?? h.text, english: h.arabic ? h.text : undefined, quran: false, source: t('{0}، {1}', h.takhrij, h.grade), to: `/hadith/${h.id}` }
  }
  const set = (await loadAdhkar()).find((s) => s.id === ref.set)
  if (!set) throw new Error('missing set')
  if (ref.kind === 'set') return { kind: 'set', label: set.title, text: '', quran: false, to: `/adhkar/${set.id}` }
  const i = set.items.findIndex((x) => x.id === ref.id)
  const d = set.items[i]
  if (!d) throw new Error('missing dhikr')
  const text = d.ayat ? await ayat(...d.ayat) : (d.text ?? '')
  return { kind: 'dhikr', label: d.when ?? set.title, text, english: d.english, quran: !!d.ayat, source: t('{0}، {1}', d.takhrij, d.grade), to: `/adhkar/${set.id}?at=${i + 1}` }
}
export const plain = (c: Content) => [c.quran ? `﴿${c.text}﴾` : c.text, c.source ? t('[{0}، {1}]', c.label, c.source) : `[${c.label}]`].filter(Boolean).join('\n')

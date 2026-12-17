import { readStore, writeStore } from './storage'

const API = 'https://api.alquran.cloud/v1'
const AUDIO_CDN = 'https://cdn.islamic.network/quran/audio'
const AUDIO_BITRATE = 128

const arDigits = (s: string | number) =>
  String(s).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

export interface SurahMeta {
  number: number
  name: string // Arabic
  englishName: string
  englishNameTranslation: string
  numberOfAyahs: number
  revelationType: 'Meccan' | 'Medinan'
}

export interface Ayah {
  number: number // global 1..6236
  numberInSurah: number
  text: string
  page: number
  juz: number
}

export interface SurahDetail extends SurahMeta {
  ayahs: Ayah[]
}

export interface Reciter {
  id: string // unique key
  name: string // Arabic
  style: 'مرتل' | 'مجوّد'
  source: 'islamic' | 'everyayah'
  edition?: string // alquran.cloud edition (source 'islamic')
  path?: string // everyayah folder (source 'everyayah')
}

// Curated, verified against alquran.cloud + everyayah.com.
export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'مشاري العفاسي', style: 'مرتل', source: 'islamic', edition: 'ar.alafasy' },
  { id: 'minshawi-mujawwad', name: 'محمد صديق المنشاوي', style: 'مجوّد', source: 'everyayah', path: 'Minshawy_Mujawwad_192kbps' },
  { id: 'minshawi-murattal', name: 'محمد صديق المنشاوي', style: 'مرتل', source: 'everyayah', path: 'Minshawy_Murattal_128kbps' },
  { id: 'husarymujawwad', name: 'محمود الحصري', style: 'مجوّد', source: 'islamic', edition: 'ar.husarymujawwad' },
  { id: 'husary', name: 'محمود الحصري', style: 'مرتل', source: 'islamic', edition: 'ar.husary' },
  { id: 'abdulsamad', name: 'عبد الباسط عبد الصمد', style: 'مجوّد', source: 'islamic', edition: 'ar.abdulsamad' },
  { id: 'mahermuaiqly', name: 'ماهر المعيقلي', style: 'مرتل', source: 'islamic', edition: 'ar.mahermuaiqly' },
  { id: 'abdurrahmaansudais', name: 'عبد الرحمن السديس', style: 'مرتل', source: 'islamic', edition: 'ar.abdurrahmaansudais' },
  { id: 'shaatree', name: 'أبو بكر الشاطري', style: 'مرتل', source: 'islamic', edition: 'ar.shaatree' },
  { id: 'ahmedajamy', name: 'أحمد العجمي', style: 'مرتل', source: 'islamic', edition: 'ar.ahmedajamy' },
]

export const DEFAULT_RECITER = 'alafasy'

export function getReciter(): string {
  const id = readStore('quran:reciter', DEFAULT_RECITER)
  // migrate old stored alquran edition ids (e.g. "ar.alafasy")
  return RECITERS.some((r) => r.id === id) ? id : DEFAULT_RECITER
}
export function setReciter(id: string) {
  writeStore('quran:reciter', id)
}
export function reciterById(id: string): Reciter {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0]
}

// ayah counts per surah (1..114) to derive surah:ayah from a global number
const AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89,
  59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30,
  52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15,
  21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
]

export function globalToSurahAyah(global: number): { surah: number; ayah: number } {
  let g = global
  for (let s = 0; s < 114; s++) {
    if (g <= AYAH_COUNTS[s]) return { surah: s + 1, ayah: g }
    g -= AYAH_COUNTS[s]
  }
  return { surah: 114, ayah: 6 }
}

/** Audio URL for a global ayah number using the chosen reciter (islamic CDN or everyayah). */
export function ayahAudioUrl(globalAyahNumber: number, reciterId: string): string {
  const r = reciterById(reciterId)
  if (r.source === 'everyayah') {
    const { surah, ayah } = globalToSurahAyah(globalAyahNumber)
    const s = String(surah).padStart(3, '0')
    const a = String(ayah).padStart(3, '0')
    return `https://everyayah.com/data/${r.path}/${s}${a}.mp3`
  }
  return `${AUDIO_CDN}/${AUDIO_BITRATE}/${r.edition}/${globalAyahNumber}.mp3`
}

/** List of all 114 surahs. Cached after first fetch (offline-friendly). */
export async function getSurahList(): Promise<SurahMeta[]> {
  const cached = readStore<SurahMeta[] | null>('quran:surahs', null)
  if (cached && cached.length === 114) return cached
  const res = await fetch(`${API}/surah`)
  if (!res.ok) throw new Error('فشل تحميل قائمة السور')
  const json = await res.json()
  const list: SurahMeta[] = json.data
  writeStore('quran:surahs', list)
  return list
}

/** Full surah text (Uthmani). Cached per surah. */
export async function getSurah(n: number): Promise<SurahDetail> {
  const cached = readStore<SurahDetail | null>(`quran:surah:${n}`, null)
  if (cached) return cached
  const res = await fetch(`${API}/surah/${n}/quran-uthmani`)
  if (!res.ok) throw new Error('فشل تحميل السورة')
  const json = await res.json()
  const detail: SurahDetail = json.data
  writeStore(`quran:surah:${n}`, detail)
  return detail
}

export interface LastRead {
  surah: number
  surahName: string
  ayah: number
}

export function getLastRead(): LastRead | null {
  return readStore<LastRead | null>('quran:lastread', null)
}
export function setLastRead(v: LastRead) {
  writeStore('quran:lastread', v)
}

export const toArabicDigits = arDigits

/** Surahs that do NOT show a separate Basmala header (Al-Fatiha includes it; At-Tawbah omits it). */
export function showsBasmala(surahNumber: number): boolean {
  return surahNumber !== 1 && surahNumber !== 9
}

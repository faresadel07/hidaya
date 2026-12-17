import type { Coords } from './location'
import { readStore, writeStore } from './storage'

const BASE = 'https://api.aladhan.com/v1'

export interface PrayerTime {
  key: string
  name: string
  time: string // "HH:MM" 24h
}

export interface HijriDate {
  day: string
  monthAr: string
  monthNumber: number
  year: string
  weekdayAr: string
  text: string // "٢٢ ذو القعدة ١٤٤٥ هـ"
}

export interface TimingsResult {
  prayers: PrayerTime[]
  hijri: HijriDate
  gregorianReadable: string
}

// Calculation methods (Aladhan codes). Jordan default.
export const METHODS: { id: number; label: string }[] = [
  { id: 3, label: 'رابطة العالم الإسلامي' },
  { id: 4, label: 'أم القرى (مكة)' },
  { id: 5, label: 'الهيئة المصرية' },
  { id: 2, label: 'أمريكا الشمالية (ISNA)' },
  { id: 1, label: 'كراتشي' },
  { id: 8, label: 'الخليج' },
  { id: 16, label: 'دبي' },
]

export const DEFAULT_METHOD = 3

const PRAYER_LABELS: { key: string; name: string }[] = [
  { key: 'Fajr', name: 'الفجر' },
  { key: 'Sunrise', name: 'الشروق' },
  { key: 'Dhuhr', name: 'الظهر' },
  { key: 'Asr', name: 'العصر' },
  { key: 'Maghrib', name: 'المغرب' },
  { key: 'Isha', name: 'العشاء' },
]

const arDigits = (s: string | number) =>
  String(s).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

const cleanTime = (t: string) => (t || '').trim().split(' ')[0] // strip "(EET)" etc.

function todayDMY(): string {
  const d = new Date()
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}-${mm}-${d.getFullYear()}`
}

function parseTimings(data: any): TimingsResult {
  const t = data.timings ?? {}
  const prayers = PRAYER_LABELS.map((p) => ({
    key: p.key.toLowerCase(),
    name: p.name,
    time: cleanTime(t[p.key]),
  }))
  const h = data.date?.hijri ?? {}
  const hijri: HijriDate = {
    day: arDigits(h.day ?? ''),
    monthAr: h.month?.ar ?? '',
    monthNumber: Number(h.month?.number ?? 0),
    year: arDigits(h.year ?? ''),
    weekdayAr: h.weekday?.ar ?? '',
    text: `${arDigits(h.day ?? '')} ${h.month?.ar ?? ''} ${arDigits(h.year ?? '')} هـ`,
  }
  return {
    prayers,
    hijri,
    gregorianReadable: data.date?.readable ?? '',
  }
}

/** Today's prayer times for a location. Cached per day+coords+method, offline-friendly. */
export async function getTimings(
  coords: Coords,
  method = DEFAULT_METHOD,
): Promise<TimingsResult> {
  const dmy = todayDMY()
  const cacheKey = `timings:${dmy}:${coords.lat.toFixed(3)}:${coords.lng.toFixed(3)}:${method}`
  const cached = readStore<TimingsResult | null>(cacheKey, null)
  if (cached) return cached

  const url = `${BASE}/timings/${dmy}?latitude=${coords.lat}&longitude=${coords.lng}&method=${method}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('فشل جلب أوقات الصلاة')
  const json = await res.json()
  const result = parseTimings(json.data)
  writeStore(cacheKey, result)
  return result
}

export interface QiblaResult {
  direction: number // degrees from true north
}

/** Qibla direction (degrees from north) for a location. Cached per coords. */
export async function getQibla(coords: Coords): Promise<QiblaResult> {
  const cacheKey = `qibla:${coords.lat.toFixed(3)}:${coords.lng.toFixed(3)}`
  const cached = readStore<QiblaResult | null>(cacheKey, null)
  if (cached) return cached
  const url = `${BASE}/qibla/${coords.lat}/${coords.lng}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('فشل تحديد اتجاه القبلة')
  const json = await res.json()
  const result: QiblaResult = { direction: Number(json.data?.direction ?? 0) }
  writeStore(cacheKey, result)
  return result
}

export interface HijriDay {
  gDay: number
  hDay: string
  hMonthNumber: number
  isToday: boolean
}

/** Hijri month grid for the gregorian month containing `date`. */
export async function getHijriMonth(
  year: number,
  month: number, // 1-12 gregorian
): Promise<{ days: HijriDay[]; firstWeekday: number; hijriLabel: string }> {
  const cacheKey = `hcal:${year}-${month}`
  const cached = readStore<{ days: HijriDay[]; firstWeekday: number; hijriLabel: string } | null>(
    cacheKey,
    null,
  )
  if (cached) return cached

  const url = `${BASE}/gToHCalendar/${month}/${year}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('فشل جلب التقويم')
  const json = await res.json()
  const arr: any[] = json.data ?? []
  const now = new Date()
  const todayG = now.getFullYear() === year && now.getMonth() + 1 === month ? now.getDate() : -1

  const days: HijriDay[] = arr.map((d) => ({
    gDay: Number(d.gregorian.day),
    hDay: arDigits(d.hijri.day),
    hMonthNumber: Number(d.hijri.month.number),
    isToday: Number(d.gregorian.day) === todayG,
  }))

  // weekday of the 1st (0=Sunday). Aladhan gives gregorian weekday name; derive via Date.
  const first = new Date(year, month - 1, 1).getDay()

  // Label uses the dominant hijri month of this gregorian month
  const mid = arr[Math.floor(arr.length / 2)]?.hijri
  const hYear = arDigits(mid?.year ?? '')
  const hijriLabel = `${mid?.month?.ar ?? ''} ${hYear} هـ`

  const result = { days, firstWeekday: first, hijriLabel }
  writeStore(cacheKey, result)
  return result
}

export const toArabicDigits = arDigits

/** "HH:MM" -> "٤:٣٢ ص/م" (12h Arabic). */
export function formatPrayerTime(time: string): { time: string; period: string } {
  const [hStr, mStr] = (time || '00:00').split(':')
  const h = Number(hStr)
  const m = mStr ?? '00'
  const period = h < 12 ? 'ص' : 'م'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return { time: arDigits(`${h12}:${m}`), period }
}

const toMinutes = (t: string) => {
  const [h, m] = (t || '0:0').split(':').map(Number)
  return h * 60 + m
}

export function nextPrayerIndex(prayers: PrayerTime[]): number {
  const now = new Date()
  const mins = now.getHours() * 60 + now.getMinutes()
  const idx = prayers.findIndex((p) => toMinutes(p.time) > mins)
  return idx === -1 ? 0 : idx
}

/** Time until the next prayer, as a friendly Arabic string. */
export function timeToNext(prayers: PrayerTime[]): { name: string; label: string } {
  if (!prayers.length) return { name: '', label: '' }
  const now = new Date()
  const mins = now.getHours() * 60 + now.getMinutes()
  let idx = prayers.findIndex((p) => toMinutes(p.time) > mins)
  let diff: number
  if (idx === -1) {
    idx = 0
    diff = 24 * 60 - mins + toMinutes(prayers[0].time)
  } else {
    diff = toMinutes(prayers[idx].time) - mins
  }
  const h = Math.floor(diff / 60)
  const m = diff % 60
  const parts: string[] = []
  if (h > 0) parts.push(`${arDigits(h)} س`)
  parts.push(`${arDigits(m)} د`)
  return { name: prayers[idx].name, label: parts.join(' ') }
}

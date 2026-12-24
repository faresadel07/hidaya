import { num } from './format'
import { t } from './i18n'

export const HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'] as const
export interface Hijri {
  day: number
  month: number
  year: number
}
const DAY = 86_400_000

const formatters = new Map<string, Intl.DateTimeFormat>()
/** Umm al-Qura calendar. `shift` is the user's correction for the local moon sighting. */
export function hijri(at: Date, tz: string, shift = 0): Hijri {
  let f = formatters.get(tz)
  if (!f) formatters.set(tz, (f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: tz, day: 'numeric', month: 'numeric', year: 'numeric' })))
  const parts = f.formatToParts(new Date(at.getTime() + shift * DAY))
  const get = (t: string) => Number.parseInt(parts.find((p) => p.type === t)?.value ?? '', 10)
  return { day: get('day'), month: get('month'), year: get('year') }
}
export const hijriText = (h: Hijri) => `${num(h.day)} ${t(HIJRI_MONTHS[h.month - 1])} ${num(h.year)}`

export interface Occasion {
  month: number
  day: number
  name: string
}
/** Fixed by the Sunnah only: no dates whose celebration has no authentic basis. */
export const OCCASIONS: readonly Occasion[] = [
  { month: 1, day: 9, name: 'تاسوعاء' },
  { month: 1, day: 10, name: 'عاشوراء' },
  { month: 9, day: 1, name: 'أول رمضان' },
  { month: 9, day: 21, name: 'أول العشر الأواخر' },
  { month: 10, day: 1, name: 'عيد الفطر' },
  { month: 12, day: 1, name: 'أول عشر ذي الحجة' },
  { month: 12, day: 9, name: 'يوم عرفة' },
  { month: 12, day: 10, name: 'عيد الأضحى' },
]
export const isWhiteDay = (h: Hijri) => h.day >= 13 && h.day <= 15 && !(h.month === 12 && h.day === 13) && h.month !== 9

export interface CalendarDay {
  /** Noon UTC of the civil date, safe to format with the UTC zone. */
  date: Date
  hijri: Hijri
}
const noon = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12))

/** All days of the hijri month that contains `inside` (a UTC-noon date). */
export function hijriMonth(inside: Date, shift = 0): CalendarDay[] {
  let start = noon(inside)
  const target = hijri(start, 'UTC', shift)
  start = new Date(start.getTime() - (target.day - 1) * DAY)
  const out: CalendarDay[] = []
  for (let i = 0; i < 30; i++) {
    const date = new Date(start.getTime() + i * DAY)
    const h = hijri(date, 'UTC', shift)
    if (h.month !== target.month) break
    out.push({ date, hijri: h })
  }
  return out
}
/** The civil date in a zone, as UTC noon. */
export function civilNoon(at: Date, tz: string): Date {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(at).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12))
}
export function nextOccasions(from: Date, shift: number, howMany: number): { name: string; date: Date; inDays: number }[] {
  const out: { name: string; date: Date; inDays: number }[] = []
  for (let i = 0; i < 400 && out.length < howMany; i++) {
    const date = new Date(from.getTime() + i * DAY)
    const h = hijri(date, 'UTC', shift)
    const hit = OCCASIONS.find((o) => o.month === h.month && o.day === h.day)
    if (hit) out.push({ name: hit.name, date, inDays: i })
  }
  return out
}

import { EN, t } from './i18n'

/** Always Arabic-Indic, for the numbers between ayat. */
export const arabicDigits = (n: number | string): string => String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)))
/** Digits of the interface: Arabic-Indic in Arabic, plain in English. */
export const num = (n: number | string): string => (EN ? String(n) : arabicDigits(n))

/** Arabic counting: 1, 2, 3 to 10, and 11 or more each take their own form. English has two, kept in its dictionary under the first. */
export function count(n: number, one: string, two: string, few: string, many: string): string {
  if (EN) {
    const [single, plural] = t(one).split('|')
    return `${n} ${n === 1 ? single : plural}`
  }
  if (n === 1) return one
  if (n === 2) return two
  const r = n % 100
  return `${num(n)} ${r >= 3 && r <= 10 ? few : many}`
}
export const days = (n: number) => (n === 0 ? num(0) : count(n, 'يوم واحد', 'يومان', 'أيام', 'يوما'))

export function clock(at: Date, tz: string): { time: string; half: string } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(at)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return { time: num(`${get('hour')}:${get('minute')}`), half: get('dayPeriod') === 'AM' ? t('ص') : t('م') }
}
export const clockText = (at: Date, tz: string) => {
  const { time, half } = clock(at, tz)
  return `${time} ${half}`
}

/** 2:05:09 or 14:09, never negative. */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const [h, m, x] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  const p = (v: number) => String(v).padStart(2, '0')
  return num(h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`)
}
export function remaining(ms: number): string {
  const m = Math.max(0, Math.ceil(ms / 60_000))
  const h = Math.floor(m / 60)
  const minutes = count(m % 60, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')
  if (!h) return m === 0 ? t('الآن') : minutes
  const hours = count(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')
  if (EN) return m % 60 ? `${hours} ${minutes}` : hours
  return m % 60 ? `${hours} و${/^\d|^[٠-٩]/.test(minutes) ? ' ' : ''}${minutes}` : hours
}

export const weekday = (at: Date, tz: string) => new Intl.DateTimeFormat(EN ? 'en' : 'ar', { weekday: 'long', timeZone: tz }).format(at)

/** 24/12 */
export function shortDate(at: Date, tz: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', timeZone: tz }).formatToParts(at)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return num(`${get('day')}/${get('month')}`)
}
/** «الآن», «قبل ٥ دقائق», a time for today, then a date. */
export function ago(at: Date, tz: string, now = new Date()): string {
  const m = Math.floor((now.getTime() - at.getTime()) / 60_000)
  if (m < 1) return t('الآن')
  if (m < 60) return t('قبل {0}', count(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'))
  const same = shortDate(at, tz) === shortDate(now, tz) && m < 24 * 60
  return same ? clockText(at, tz) : shortDate(at, tz)
}

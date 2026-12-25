import { CalculationMethod, CalculationParameters, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from 'adhan'
import { civilNoon, hijri } from './hijri'
import { t } from './i18n'

export type PrayerKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export const PRAYER_NAMES: Record<PrayerKey, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
}
export const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
/** The five obligatory prayers. Sunrise is a time, not a prayer. */
export const FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

export interface Place {
  name: string
  country: string
  lat: number
  lng: number
  tz: string
  /** Magnetic declination in degrees east, or null when unknown. */
  decl: number | null
}

const jordan = () => {
  const p = new CalculationParameters('Other', 18, 18)
  p.methodAdjustments.maghrib = 5
  return p
}
export const METHODS = {
  jordan: { name: 'وزارة الأوقاف الأردنية', make: jordan },
  mwl: { name: 'رابطة العالم الإسلامي', make: CalculationMethod.MuslimWorldLeague },
  makkah: { name: 'أم القرى، مكة المكرمة', make: CalculationMethod.UmmAlQura },
  egypt: { name: 'الهيئة المصرية العامة للمساحة', make: CalculationMethod.Egyptian },
  karachi: { name: 'جامعة العلوم الإسلامية، كراتشي', make: CalculationMethod.Karachi },
  dubai: { name: 'دبي', make: CalculationMethod.Dubai },
  kuwait: { name: 'الكويت', make: CalculationMethod.Kuwait },
  qatar: { name: 'قطر', make: CalculationMethod.Qatar },
  turkey: { name: 'رئاسة الشؤون الدينية التركية', make: CalculationMethod.Turkey },
  singapore: { name: 'سنغافورة وماليزيا', make: CalculationMethod.Singapore },
  isna: { name: 'أمريكا الشمالية', make: CalculationMethod.NorthAmerica },
} satisfies Record<string, { name: string; make: () => CalculationParameters }>
export type MethodKey = keyof typeof METHODS
export const isMethod = (v: unknown): v is MethodKey => typeof v === 'string' && Object.hasOwn(METHODS, v)

const BY_COUNTRY: Record<string, MethodKey> = {
  JO: 'jordan', SA: 'makkah', YE: 'makkah', EG: 'egypt', SD: 'egypt', LY: 'egypt', SY: 'egypt', LB: 'egypt', PS: 'egypt',
  AE: 'dubai', OM: 'dubai', KW: 'kuwait', QA: 'qatar', BH: 'qatar', TR: 'turkey', PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi',
  SG: 'singapore', MY: 'singapore', ID: 'singapore', US: 'isna', CA: 'isna',
}
export const defaultMethod = (country: string): MethodKey => BY_COUNTRY[country] ?? 'mwl'

export type Tune = Partial<Record<PrayerKey, number>>
export const MAX_TUNE = 30
export interface PrayerOptions {
  /** null follows the country of the chosen city. */
  method: MethodKey | null
  hanafi: boolean
  /** Minutes added to the calculated times, to agree with the mosque nearby. */
  tune?: Tune
}
export type DayTimes = Record<PrayerKey, Date>

/** Times for the civil date of `day` (UTC noon) at a place. */
export function timesOn(day: Date, place: Place, options: PrayerOptions): DayTimes {
  const method = options.method ?? defaultMethod(place.country)
  const params = METHODS[method].make()
  params.madhab = options.hanafi ? Madhab.Hanafi : Madhab.Shafi
  const at = new Coordinates(place.lat, place.lng)
  params.highLatitudeRule = HighLatitudeRule.recommended(at)
  if (method === 'makkah' && hijri(day, 'UTC').month === 9) params.ishaInterval = 120
  // adhan reads the local calendar fields of the date it is given.
  const times = new PrayerTimes(at, new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()), params)
  const tuned = (key: PrayerKey) => new Date(times[key].getTime() + (options.tune?.[key] ?? 0) * 60_000)
  return { fajr: tuned('fajr'), sunrise: tuned('sunrise'), dhuhr: tuned('dhuhr'), asr: tuned('asr'), maghrib: tuned('maghrib'), isha: tuned('isha') }
}

export interface PrayerState {
  today: DayTimes
  next: { key: (typeof FIVE)[number]; at: Date }
  /** The prayer whose time it is now, or null between sunrise and dhuhr. */
  current: (typeof FIVE)[number] | null
  /** Start of the stretch that ends at `next`. */
  since: Date
}
const DAY = 86_400_000
export function prayerState(now: Date, place: Place, options: PrayerOptions): PrayerState {
  const noon = civilNoon(now, place.tz)
  const [before, today, after] = [-1, 0, 1].map((d) => timesOn(new Date(noon.getTime() + d * DAY), place, options))
  const next = FIVE.map((key) => ({ key, at: today[key] })).find((p) => p.at > now) ?? { key: 'fajr' as const, at: after.fajr }
  const passed = FIVE.filter((k) => today[k] <= now)
  const last = passed.at(-1)
  const since = last ? today[last] : before.isha
  const current = last === undefined ? 'isha' : last === 'fajr' && now >= today.sunrise ? null : last
  return { today, next, current, since }
}

export const qiblaBearing = (p: Pick<Place, 'lat' | 'lng'>) => Qibla(new Coordinates(p.lat, p.lng))

const rad = Math.PI / 180
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** A month of prayers as an iPhone, Google or Outlook calendar file with alerts, for reminders that work with the app closed. */
export function prayerCalendar(from: Date, howMany: number, place: Place, options: PrayerOptions): string {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hidaya//Prayer//AR', `X-WR-CALNAME:${t('مواقيت الصلاة')}`]
  for (let i = 0; i < howMany; i++) {
    const day = new Date(from.getTime() + i * DAY)
    const times = timesOn(day, place, options)
    for (const key of FIVE) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${key}-${day.toISOString().slice(0, 10)}@hidaya`,
        `DTSTAMP:${stamp(from)}`,
        `DTSTART:${stamp(times[key])}`,
        'DURATION:PT15M',
        `SUMMARY:${t('صلاة {0}', t(PRAYER_NAMES[key]))}`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${t('حان وقت صلاة {0}', t(PRAYER_NAMES[key]))}`,
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT',
      )
    }
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

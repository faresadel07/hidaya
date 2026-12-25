import { isTimeZone } from '../../shared/streak'
import { CITIES } from '../data/cities'
import { distanceKm, isMethod, type Place, type PrayerOptions } from './prayer'
import { isPage } from './quran'
import { createSaved, isRecord } from './store'

export type Paper = 'auto' | 'light' | 'sepia' | 'dark'
/** auto follows the sun; light, night and comfort hold one look all day. */
export type Mode = 'auto' | 'light' | 'night' | 'comfort'
export type Lang = 'ar' | 'en'
const MODES: readonly unknown[] = ['auto', 'light', 'night', 'comfort']
const isShare = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1
export interface Settings extends PrayerOptions {
  place: Place
  /** False until the user picks a city, so Amman is never presented as a fact. */
  placeChosen: boolean
  hijriShift: number
  paper: Paper
  tajweed: boolean
  reciter: string
  dhikrSize: number
  haptics: boolean
  livingSky: boolean
  mode: Mode
  /** From isha to fajr the automatic mode turns warm and calm. */
  comfortAtNight: boolean
  /** Strength of the warm filter in the comfort mode, 0 to 1. */
  warmth: number
  /** Dims the app below the least brightness of the phone, 0 to 1. */
  dim: number
  lang: Lang
  /** The sky on the first screen has been moved once, so its hint can go. */
  skyTried: boolean
  /** Marks settings saved since the light look became the first one. */
  edition: number
}
const isPlace = (v: unknown): v is Place =>
  isRecord(v) && typeof v.name === 'string' && typeof v.country === 'string' && Number.isFinite(v.lat) && Number.isFinite(v.lng) && isTimeZone(v.tz)

export const placeFrom = (c: (typeof CITIES)[number]): Place => ({ name: c[0], country: c[1], lat: c[2], lng: c[3], tz: c[4], decl: c[5] })

export const settings = createSaved<Settings>(
  'settings',
  {
    place: placeFrom(CITIES[0]),
    placeChosen: false,
    method: null,
    hanafi: false,
    hijriShift: 0,
    paper: 'auto',
    tajweed: true,
    reciter: 'Alafasy_128kbps',
    dhikrSize: 26,
    haptics: true,
    livingSky: true,
    mode: 'light',
    comfortAtNight: false,
    warmth: 0.45,
    dim: 0,
    lang: 'ar',
    skyTried: false,
    edition: 2,
  },
  (v): v is Settings =>
    isRecord(v) &&
    isPlace(v.place) &&
    typeof v.placeChosen === 'boolean' &&
    (v.method === null || isMethod(v.method)) &&
    typeof v.hanafi === 'boolean' &&
    [-2, -1, 0, 1, 2].includes(v.hijriShift as number) &&
    ['auto', 'light', 'sepia', 'dark'].includes(v.paper as string) &&
    typeof v.tajweed === 'boolean' &&
    typeof v.reciter === 'string' &&
    typeof v.dhikrSize === 'number' &&
    v.dhikrSize >= 18 &&
    v.dhikrSize <= 40 &&
    typeof v.haptics === 'boolean' &&
    typeof v.livingSky === 'boolean' &&
    MODES.includes(v.mode) &&
    typeof v.comfortAtNight === 'boolean' &&
    typeof v.skyTried === 'boolean' &&
    typeof v.edition === 'number' &&
    isShare(v.warmth) &&
    isShare(v.dim) &&
    (v.lang === 'ar' || v.lang === 'en'),
)
export const change = (patch: Partial<Settings>) => settings.set((s) => ({ ...s, ...patch }))

/**
 * The look used to start as automatic, and any other change saved it unseen. Such settings move to the light look
 * once. Whoever asked for the warm night had chosen the automatic look, so it stays.
 */
export function startLight() {
  try {
    const old: unknown = JSON.parse(localStorage.getItem('hidaya2:settings') ?? 'null')
    if (!isRecord(old) || 'edition' in old) return
    settings.set((s) => ({ ...s, mode: s.mode === 'auto' && !s.comfortAtNight ? 'light' : s.mode }))
  } catch {
    /* Storage is blocked or damaged: the defaults are in force. */
  }
}

/**
 * Finds the device once, on request, and names it from the bundled city list.
 * The position never leaves the phone.
 */
export function locate(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('unsupported'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const lat = Math.round(coords.latitude * 100) / 100
        const lng = Math.round(coords.longitude * 100) / 100
        const near = CITIES.map((c) => ({ c, km: distanceKm(lat, lng, c[2], c[3]) })).reduce((a, b) => (b.km < a.km ? b : a))
        const place = placeFrom(near.c)
        if (near.km <= 25) return resolve(place)
        const close = near.km < 250
        resolve({
          name: close ? `قرب ${place.name}` : 'موقعي الحالي',
          country: close ? place.country : '',
          lat,
          lng,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
          decl: close ? place.decl : null,
        })
      },
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? 'denied' : 'failed')),
      { timeout: 12_000, maximumAge: 600_000 },
    )
  })
}

export interface Bookmark {
  id: number
  at: number
}
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 6236

export const reading = createSaved<{ page: number; at: number }>('reading', { page: 1, at: 0 }, (v): v is { page: number; at: number } => isRecord(v) && isPage(v.page as number) && typeof v.at === 'number')

export const bookmarks = createSaved<Bookmark[]>('bookmarks', [], (v): v is Bookmark[] => Array.isArray(v) && v.every((b) => isRecord(b) && isId(b.id) && typeof b.at === 'number'))
export const toggleBookmark = (id: number) =>
  bookmarks.set((list) => (list.some((b) => b.id === id) ? list.filter((b) => b.id !== id) : [{ id, at: Date.now() }, ...list]))

/** Saved dhikr and hadith, as shared references. */
export const favourites = createSaved<string[]>('favourites', [], (v): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string'))
export const toggleFavourite = (ref: string) => favourites.set((l) => (l.includes(ref) ? l.filter((r) => r !== ref) : [ref, ...l]))

export interface Khatma {
  days: number
  /** yyyy-mm-dd */
  start: string
  from: number
}
export const khatma = createSaved<Khatma | null>(
  'khatma',
  null,
  (v): v is Khatma | null => v === null || (isRecord(v) && Number.isInteger(v.days) && (v.days as number) > 0 && isPage(v.from as number) && typeof v.start === 'string'),
)

/** Counts left per dhikr, for one day only: a new day starts fresh. */
export interface DayProgress {
  day: string
  counts: Record<string, number>
}
export const progress = createSaved<DayProgress>('progress', { day: '', counts: {} }, (v): v is DayProgress => isRecord(v) && typeof v.day === 'string' && isRecord(v.counts))
export const doneCount = (p: DayProgress, day: string, set: string, id: string) => (p.day === day ? (p.counts[`${set}/${id}`] ?? 0) : 0)
export const setCount = (day: string, set: string, id: string, n: number) =>
  progress.set((p) => ({ day, counts: { ...(p.day === day ? p.counts : {}), [`${set}/${id}`]: n } }))

export const STONES = ['amber', 'olive', 'turquoise', 'agate'] as const
export interface TasbihState {
  stone: (typeof STONES)[number]
  phrase: number
  target: number
  count: number
  total: number
}
export const tasbih = createSaved<TasbihState>(
  'tasbih',
  { stone: 'amber', phrase: 0, target: 33, count: 0, total: 0 },
  (v): v is TasbihState => isRecord(v) && (STONES as readonly unknown[]).includes(v.stone) && [v.phrase, v.target, v.count, v.total].every((n) => Number.isInteger(n) && (n as number) >= 0),
)

/** The first version filled storage with cached pages and timings. They are no longer read. */
export function dropOldStorage() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('hidaya:') || key.startsWith('hidaya-')) localStorage.removeItem(key)
  } catch {
    /* Storage is blocked: nothing to clean. */
  }
}
export function buzz(pattern: number | number[] = 8) {
  if (settings.get().haptics && 'vibrate' in navigator) navigator.vibrate(pattern)
}

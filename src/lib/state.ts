import { isTimeZone } from '../../shared/streak'
import { CITIES } from '../data/cities'
import { distanceKm, isMethod, KEYS, MAX_TUNE, type Place, type PrayerOptions, type Tune } from './prayer'
import { isPage } from './quran'
import { createSaved, isRecord, type Store } from './store'

export type Paper = 'auto' | 'light' | 'sepia' | 'dark'
/** auto follows the sun; light, night and comfort hold one look all day. */
export type Mode = 'auto' | 'light' | 'night' | 'comfort'
export type Lang = 'ar' | 'en'
const MODES: readonly unknown[] = ['auto', 'light', 'night', 'comfort']
const isShare = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1
/** How many times each ayah is heard, and how fast, for memorising. */
export const EACH = [1, 2, 3, 5, 10] as const
export const RATES = [0.75, 1, 1.25, 1.5] as const
export interface Settings extends PrayerOptions {
  place: Place
  /** False until the user picks a city, so Amman is never presented as a fact. */
  placeChosen: boolean
  tune: Tune
  hijriShift: number
  paper: Paper
  tajweed: boolean
  /** The installed app brings every page of the mushaf to the phone by itself, until told not to. */
  keepPages: boolean
  reciter: string
  each: (typeof EACH)[number]
  rate: (typeof RATES)[number]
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
  /** A dhikr has been counted once, so the hint about tapping anywhere can go. */
  tapTried: boolean
  /** Marks settings saved since the light look became the first one. */
  edition: number
}
const isPlace = (v: unknown): v is Place =>
  isRecord(v) &&
  typeof v.name === 'string' &&
  typeof v.country === 'string' &&
  Number.isFinite(v.lat) &&
  Math.abs(v.lat as number) <= 90 &&
  Number.isFinite(v.lng) &&
  Math.abs(v.lng as number) <= 180 &&
  isTimeZone(v.tz) &&
  (v.decl === null || Number.isFinite(v.decl))
const isTune = (v: unknown) => isRecord(v) && Object.entries(v).every(([k, n]) => (KEYS as readonly string[]).includes(k) && Number.isInteger(n) && Math.abs(n as number) <= MAX_TUNE)
const isYesNo = (v: unknown) => typeof v === 'boolean'

export const placeFrom = (c: (typeof CITIES)[number]): Place => ({ name: c[0], country: c[1], lat: c[2], lng: c[3], tz: c[4], decl: c[5] })

const FIRST: Settings = {
  place: placeFrom(CITIES[0]),
  placeChosen: false,
  method: null,
  hanafi: false,
  tune: {},
  hijriShift: 0,
  paper: 'auto',
  tajweed: true,
  keepPages: true,
  reciter: 'Alafasy_128kbps',
  each: 1,
  rate: 1,
  dhikrSize: 26,
  haptics: true,
  livingSky: true,
  mode: 'light',
  comfortAtNight: false,
  warmth: 0.45,
  dim: 0,
  lang: 'ar',
  skyTried: false,
  tapTried: false,
  edition: 2,
}
const SOUND: Record<keyof Settings, (v: unknown) => boolean> = {
  place: isPlace,
  placeChosen: isYesNo,
  method: (v) => v === null || isMethod(v),
  hanafi: isYesNo,
  tune: isTune,
  hijriShift: (v) => [-2, -1, 0, 1, 2].includes(v as number),
  paper: (v) => ['auto', 'light', 'sepia', 'dark'].includes(v as string),
  tajweed: isYesNo,
  keepPages: isYesNo,
  reciter: (v) => typeof v === 'string',
  each: (v) => (EACH as readonly unknown[]).includes(v),
  rate: (v) => (RATES as readonly unknown[]).includes(v),
  dhikrSize: (v) => typeof v === 'number' && v >= 18 && v <= 40,
  haptics: isYesNo,
  livingSky: isYesNo,
  mode: (v) => MODES.includes(v),
  comfortAtNight: isYesNo,
  warmth: isShare,
  dim: isShare,
  lang: (v) => v === 'ar' || v === 'en',
  skyTried: isYesNo,
  tapTried: isYesNo,
  edition: (v) => typeof v === 'number',
}
const FIELDS = Object.keys(FIRST) as (keyof Settings)[]
/** Each setting is judged by itself: a damaged one returns to its default and the others stay. */
export const settings = createSaved<Settings>(
  'settings',
  FIRST,
  (v): v is Settings => isRecord(v) && FIELDS.every((k) => SOUND[k](v[k])),
  (v) => (isRecord(v) ? Object.fromEntries(FIELDS.map((k) => [k, SOUND[k](v[k]) ? v[k] : FIRST[k]])) : v),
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

const isBookmark = (b: unknown) => isRecord(b) && isId(b.id) && typeof b.at === 'number'
/** Drops the damaged entries of a list and leaves the others. */
const keep = (sound: (x: unknown) => boolean) => (v: unknown) => (Array.isArray(v) ? v.filter(sound) : v)
export const bookmarks = createSaved<Bookmark[]>('bookmarks', [], (v): v is Bookmark[] => Array.isArray(v) && v.every(isBookmark), keep(isBookmark))
export const toggleBookmark = (id: number) =>
  bookmarks.set((list) => (list.some((b) => b.id === id) ? list.filter((b) => b.id !== id) : [{ id, at: Date.now() }, ...list]))

/** Saved dhikr and hadith, as shared references. */
export const favourites = createSaved<string[]>('favourites', [], (v): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string'), keep((x) => typeof x === 'string'))
export const toggleFavourite = (ref: string) => favourites.set((l) => (l.includes(ref) ? l.filter((r) => r !== ref) : [ref, ...l]))
/** Takes one thing out of a saved list. What comes back puts it where it was. */
export function takeOut<T>(list: Store<T[]>, is: (x: T) => boolean) {
  const at = list.get().findIndex(is)
  const item = list.get()[at]
  if (at < 0) return () => {}
  list.set((l) => l.filter((x) => !is(x)))
  return () => list.set((l) => (l.some(is) ? l : [...l.slice(0, at), item, ...l.slice(at)]))
}

export interface Khatma {
  days: number
  /** yyyy-mm-dd */
  start: string
  from: number
}
export const khatma = createSaved<Khatma | null>(
  'khatma',
  null,
  (v): v is Khatma | null => v === null || (isRecord(v) && Number.isInteger(v.days) && (v.days as number) > 0 && (v.days as number) <= 3650 && isPage(v.from as number) && typeof v.start === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.start)),
)

/** Counts left per dhikr, for one day only: a new day starts fresh. */
export interface DayProgress {
  day: string
  counts: Record<string, number>
}
export const progress = createSaved<DayProgress>('progress', { day: '', counts: {} }, (v): v is DayProgress => isRecord(v) && typeof v.day === 'string' && isRecord(v.counts) && Object.values(v.counts).every((n) => Number.isInteger(n) && (n as number) >= 0))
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

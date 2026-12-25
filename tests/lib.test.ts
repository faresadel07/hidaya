import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { ADHKAR_IDS, HADITH_IDS, SURAH_AYAT } from '../shared/ids'
import { formatRef, parseRef } from '../shared/ref'
import { addDays, pairStreak, soloStreak } from '../shared/streak'
import { CITIES } from '../src/data/cities'
import { ago, count, countdown, days, num, remaining } from '../src/lib/format'
import { civilNoon, hijri, hijriMonth, isWhiteDay, nextOccasions } from '../src/lib/hijri'
import { defaultMethod, FIVE, isMethod, KEYS, METHODS, prayerCalendar, prayerState, qiblaBearing, timesOn, type MethodKey, type Place } from '../src/lib/prayer'
import { AYAT, DAILY_AYAT, firstOnPage, fold, idOf, juzOf, PAGES, pageOf, placeOf, SURAHS, type DhikrSet, type Line } from '../src/lib/quran'
import { moonPhase, sunAltitude } from '../src/lib/sun'

const data = <T>(p: string) => JSON.parse(readFileSync(`static/data/${p}`, 'utf8')) as T
const city = (name: string): Place => {
  const [n, country, lat, lng, tz, decl] = CITIES.find((c) => c[0] === name)!
  return { name: n, country, lat, lng, tz, decl }
}
const amman = city('عمّان')
const auto = { method: null, hanafi: false }

interface Fixture { method: string; lat: number; lng: number; tz: string; date: string; hijri: string; times: Record<string, string> }
const fixtures = JSON.parse(readFileSync('tests/fixtures/aladhan.json', 'utf8')) as Fixture[]

test.each(fixtures)('$method $lat $date matches Aladhan', (f) => {
  if (!isMethod(f.method)) throw new Error(f.method)
  const [d, m, y] = f.date.split('-').map(Number)
  const t = timesOn(new Date(Date.UTC(y, m - 1, d, 12)), { name: '', country: '', lat: f.lat, lng: f.lng, tz: f.tz, decl: null }, { method: f.method, hanafi: false })
  for (const k of KEYS) {
    // Above 48 degrees north, twilight rules differ by convention (seventh of the night here, middle of the night there).
    if (f.lat > 48 && (k === 'fajr' || k === 'isha')) continue
    const off = Math.abs(t[k].getTime() - new Date(f.times[k]).getTime()) / 60_000
    expect(off, `${k}: ${t[k].toISOString()} vs ${f.times[k]}`).toBeLessThanOrEqual(f.tz === 'Asia/Amman' ? 1 : 2)
  }
})

test('next prayer: never sunrise, and after isha it is tomorrow', () => {
  const at = (s: string) => prayerState(new Date(s), amman, auto)
  expect(at('2026-12-24T03:30:00Z').next.key).toBe('dhuhr')
  expect(at('2026-12-24T03:30:00Z').current).toBe('fajr')
  expect(at('2026-12-24T06:00:00Z')).toMatchObject({ current: null, next: { key: 'dhuhr' } })
  const night = at('2026-12-24T19:00:00Z')
  expect(night.next.key).toBe('fajr')
  expect(night.next.at.toISOString().slice(0, 10)).toBe('2026-12-25')
  expect(at('2026-12-24T00:30:00Z').since < new Date('2026-12-24T00:30:00Z')).toBe(true)
})

test('times keep their order in every city, all year', () => {
  for (const row of CITIES) {
    const p = city(row[0])
    for (let i = 0; i < 366; i += 30) {
      const t = timesOn(new Date(Date.UTC(2027, 0, 1 + i, 12)), p, auto)
      for (const [j, k] of KEYS.entries()) {
        expect(Number.isNaN(t[k].getTime())).toBe(false)
        if (j) expect(t[k] > t[KEYS[j - 1]], `${p.name} ${i} ${k}`).toBe(true)
      }
    }
  }
})

test('qibla, sun and moon', () => {
  expect(qiblaBearing(amman)).toBeCloseTo(160.7, 0)
  expect(qiblaBearing(city('لندن'))).toBeCloseTo(119, 0)
  const t = timesOn(new Date('2026-12-24T12:00:00Z'), amman, auto)
  expect(Math.abs(sunAltitude(t.sunrise, amman.lat, amman.lng) + 0.83)).toBeLessThan(0.6)
  expect(sunAltitude(t.fajr, amman.lat, amman.lng)).toBeCloseTo(-18, 0)
  expect(sunAltitude(t.dhuhr, amman.lat, amman.lng)).toBeCloseTo(90 - 31.955 - 23.4, 0)
  expect(moonPhase(new Date('2026-12-24T01:28:00Z'))).toBeCloseTo(0.5, 1)
})

test('asr starts when a shadow equals its object plus its noon shadow', () => {
  for (const f of fixtures) {
    const [d, m, y] = f.date.split('-').map(Number)
    const t = timesOn(new Date(Date.UTC(y, m - 1, d, 12)), { name: '', country: '', lat: f.lat, lng: f.lng, tz: f.tz, decl: null }, { method: 'mwl', hanafi: false })
    const noonHeight = sunAltitude(t.dhuhr, f.lat, f.lng)
    const expected = Math.atan(1 / (1 + Math.tan(((90 - noonHeight) * Math.PI) / 180))) * (180 / Math.PI)
    // The sun drops about a degree every five minutes, so this is within two minutes.
    expect(Math.abs(sunAltitude(t.asr, f.lat, f.lng) - expected), `${f.lat} ${f.date}`).toBeLessThan(0.35)
  }
})

test('hijri dates agree with Aladhan and months are whole', () => {
  for (const f of fixtures.filter((x) => x.tz === 'Asia/Amman')) {
    const [d, m, y] = f.date.split('-').map(Number)
    const h = hijri(new Date(Date.UTC(y, m - 1, d, 12)), 'UTC')
    expect(`${String(h.day).padStart(2, '0')}-${String(h.month).padStart(2, '0')}-${h.year}`).toBe(f.hijri)
  }
  const month = hijriMonth(new Date('2026-12-24T12:00:00Z'))
  expect(month[0].hijri.day).toBe(1)
  expect([29, 30]).toContain(month.length)
  expect(civilNoon(new Date('2026-12-24T22:30:00Z'), 'Asia/Amman').toISOString()).toBe('2026-12-25T12:00:00.000Z')
  expect(nextOccasions(new Date('2026-12-24T12:00:00Z'), 0, 1)[0].name).toBe('أول رمضان')
  expect(isWhiteDay({ day: 13, month: 12, year: 1448 })).toBe(false)
})

test('Arabic wording', () => {
  expect(num('12:05')).toBe('١٢:٠٥')
  expect([0, 1, 2, 3, 10, 11, 100, 103].map(days)).toEqual(['٠', 'يوم واحد', 'يومان', '٣ أيام', '١٠ أيام', '١١ يوما', '١٠٠ يوما', '١٠٣ أيام'])
  expect(countdown(3_909_000)).toBe('١:٠٥:٠٩')
  expect(countdown(-5)).toBe('٠٠:٠٠')
  expect(remaining(65 * 60_000)).toBe('ساعة و ٥ دقائق')
  expect(remaining(61 * 60_000)).toBe('ساعة ودقيقة')
  expect(count(12, 'آية', 'آيتان', 'آيات', 'آية')).toBe('١٢ آية')
  const now = new Date('2026-12-24T10:00:00Z')
  expect(ago(new Date('2026-12-24T09:55:00Z'), 'Asia/Amman', now)).toBe('قبل ٥ دقائق')
  expect(ago(new Date('2026-12-23T09:55:00Z'), 'Asia/Amman', now)).toBe('٢٣/١٢')
})

test('ayah numbering', () => {
  expect(SURAHS).toHaveLength(114)
  expect(SURAHS.map((s) => s.ayat)).toEqual(SURAH_AYAT)
  expect(idOf(2, 255)).toBe(262)
  expect(placeOf(262)).toMatchObject({ ayah: 255, surah: { n: 2 } })
  expect(placeOf(AYAT)).toMatchObject({ ayah: 6, surah: { n: 114 } })
  expect(pageOf(262)).toBe(42)
  expect(juzOf(idOf(2, 142))).toBe(2)
  for (let p = 1; p <= PAGES; p++) expect(pageOf(firstOnPage(p))).toBe(p)
  for (const [s, a, b] of DAILY_AYAT) expect(parseRef(`q:${s}:${a}-${b}`)).not.toBeNull()
})

test('printed layout contains every ayah once, in order', () => {
  const pages = data<Line[][]>('layout.json')
  const seen: number[] = []
  for (const [i, page] of pages.entries())
    for (const line of page)
      if (Array.isArray(line))
        for (let k = 0; k < line.length; k += 2) {
          const id = line[k] as number
          if (seen.at(-1) !== id) {
            seen.push(id)
            expect(pageOf(id)).toBe(i + 1)
          }
        }
  expect(seen).toEqual(Array.from({ length: AYAT }, (_, i) => i + 1))
})

test('search folding matches the index', () => {
  const index = data<string[]>('search.json').map(fold)
  const text = data<string[]>('quran.json')
  expect(index).toHaveLength(AYAT)
  expect(text).toHaveLength(AYAT)
  expect(index[261]).toContain(fold('اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ'))
  expect(index.every(Boolean)).toBe(true)
})

test('references round-trip and cover all shipped content', () => {
  const sets = data<DhikrSet[]>('adhkar.json')
  expect(Object.fromEntries(sets.map((s) => [s.id, s.items.map((i) => i.id)]))).toEqual(ADHKAR_IDS)
  const refs = ['q:2:255-257', ...HADITH_IDS.map((h) => `h:${h}`), ...sets.flatMap((s) => [`s:${s.id}`, ...s.items.map((i) => `d:${s.id}/${i.id}`)])]
  for (const r of refs) expect(formatRef(parseRef(r)!)).toBe(r)
  for (const s of sets)
    for (const i of s.items) {
      expect(i.takhrij && i.grade && i.repeat > 0 && (i.text || i.ayat), i.id).toBeTruthy()
      if (i.ayat) expect(i.ayat[2]).toBeLessThanOrEqual(SURAH_AYAT[i.ayat[0] - 1])
    }
})

test('streak arithmetic', () => {
  expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  const s = (...d: string[]) => new Set(d)
  expect(pairStreak(s('2026-12-31', '2027-01-01'), s('2026-12-31'), '2027-01-01')).toEqual({ count: 1, mine: true, theirs: false, atRisk: true })
  expect(pairStreak(s('2027-01-01'), s('2027-01-01'), '2027-01-01').count).toBe(1)
  expect(soloStreak(s('2026-12-30', '2026-12-31'), '2027-01-01')).toBe(2)
})

test('calendar file', () => {
  const ics = prayerCalendar(new Date('2026-12-24T12:00:00Z'), 30, amman, auto)
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(150)
  expect(ics).toContain('DTSTART:20261224T030600Z')
  expect(FIVE).not.toContain('sunrise')
  for (const c of CITIES) expect(Object.keys(METHODS)).toContain(defaultMethod(c[1]) satisfies MethodKey)
})

test('minutes added by hand move only their own prayer, everywhere', () => {
  const day = new Date('2026-12-24T12:00:00Z')
  const plain = timesOn(day, amman, auto)
  const tuned = timesOn(day, amman, { ...auto, tune: { fajr: 3, isha: -2 } })
  const moved = (k: (typeof KEYS)[number]) => (tuned[k].getTime() - plain[k].getTime()) / 60_000
  expect(KEYS.map(moved)).toEqual([3, 0, 0, 0, 0, -2])
  expect(prayerState(new Date(plain.fajr.getTime() + 60_000), amman, { ...auto, tune: { fajr: 3 } }).next.key).toBe('fajr')
})

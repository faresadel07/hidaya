import { existsSync, readFileSync } from 'node:fs'
import { beforeEach, expect, test, vi } from 'vitest'

/** A browser reduced to what the stores need. */
const kept = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) })
vi.stubGlobal('window', { addEventListener: () => {} })
vi.stubGlobal('document', { addEventListener: () => {} })

const fresh = async () => {
  vi.resetModules()
  return { ...(await import('../src/lib/state')), ...(await import('../src/lib/backup')) }
}
beforeEach(() => kept.clear())

test('one damaged setting does not cost the others', async () => {
  kept.set('hidaya2:settings', JSON.stringify({ hanafi: true, dhikrSize: 900, tune: { fajr: 2, dhuhr: 'x' }, reciter: 'Husary_128kbps', place: { name: 'x', lat: 999 }, strange: 1 }))
  const { settings } = await fresh()
  const s = settings.get()
  expect(s).toMatchObject({ hanafi: true, dhikrSize: 26, tune: {}, reciter: 'Husary_128kbps', mode: 'light' })
  expect(s.place.country).toBe('JO')
  expect(s).not.toHaveProperty('strange')
})

test('settings of earlier versions keep every choice', async () => {
  const old = { place: { name: 'إربد', country: 'JO', lat: 32.55, lng: 35.85, tz: 'Asia/Amman', decl: 5 }, placeChosen: true, method: 'mwl', hanafi: true, hijriShift: -1, paper: 'sepia', tajweed: false, reciter: 'Alafasy_128kbps', dhikrSize: 30, haptics: false, livingSky: false, mode: 'night', comfortAtNight: true, warmth: 0.3, dim: 0.1, lang: 'en', skyTried: true, tapTried: true, edition: 2 }
  kept.set('hidaya2:settings', JSON.stringify(old))
  const { settings } = await fresh()
  expect(settings.get()).toEqual({ ...old, tune: {}, keepPages: true, each: 1, rate: 1 })
})

test('a damaged bookmark leaves the others', async () => {
  kept.set('hidaya2:bookmarks', JSON.stringify([{ id: 5, at: 1 }, { id: 9999, at: 1 }, null, { id: 7, at: 2 }]))
  const { bookmarks } = await fresh()
  expect(bookmarks.get().map((b) => b.id)).toEqual([5, 7])
})

test('a backup returns on a new phone, joined to what is saved there', async () => {
  const one = await fresh()
  one.change({ hanafi: true, tune: { asr: 4 } })
  one.toggleBookmark(255)
  one.toggleFavourite('q:2:255-255')
  one.reading.set({ page: 42, at: 5 })
  const file = one.packBackup()
  expect(file).not.toMatch(/account|token/)

  kept.clear()
  const two = await fresh()
  two.toggleBookmark(1)
  const read = two.readBackup(file)!
  two.restoreBackup(read)
  expect(two.settings.get()).toMatchObject({ hanafi: true, tune: { asr: 4 } })
  expect(two.bookmarks.get().map((b) => b.id).sort()).toEqual([1, 255])
  expect(two.favourites.get()).toEqual(['q:2:255-255'])
  expect(two.reading.get().page).toBe(42)
})

test('files that are not a backup, or were altered, are refused', async () => {
  const { readBackup } = await fresh()
  for (const bad of ['', 'x', '[]', '{}', '{"app":"other","version":1,"data":{}}', '{"app":"hidaya","version":1,"data":{"reading":{"page":9000,"at":1}}}']) expect(readBackup(bad)).toBeNull()
  const some = readBackup('{"app":"hidaya","version":1,"data":{"reading":{"page":9000,"at":1},"favourites":["q:2:255-255","<img>"]}}')
  expect(some?.data).toEqual({ favourites: ['q:2:255-255'] })
})

test('every reciter with whole surahs has the times of all 6236 ayat, in order', async () => {
  const { RECITERS } = await import('../src/lib/reciters')
  const { SURAHS } = await import('../src/lib/quran')
  for (const r of RECITERS) {
    if (!r.whole) continue
    const all = JSON.parse(readFileSync(`static/data/timing/${r.whole.replace('/', '-')}.json`, 'utf8')) as (number[] | null)[]
    expect(all.length, r.id).toBe(114)
    expect(all.filter((m) => !m).length, r.id).toBeLessThan(2)
    all.forEach((marks, i) => {
      if (!marks) return
      expect(marks.length, `${r.id} ${i + 1}`).toBe(SURAHS[i].ayat)
      expect(marks.every((m, k) => Number.isInteger(m) && m >= 0 && (k === 0 || m > marks[k - 1])), `${r.id} ${i + 1}`).toBe(true)
    })
  }
})

test('every surah has its cover for the lock screen', () => {
  for (let n = 1; n <= 114; n++) expect(existsSync(`static/art/${String(n).padStart(3, '0')}.jpg`)).toBe(true)
})

test('a saved thing is taken out, and undo puts it back in its place once', async () => {
  const { bookmarks, favourites, takeOut } = await fresh()
  favourites.set(['a', 'b', 'c'])
  const undo = takeOut(favourites, (x) => x === 'b')
  expect(favourites.get()).toEqual(['a', 'c'])
  undo()
  undo()
  expect(favourites.get()).toEqual(['a', 'b', 'c'])
  takeOut(favourites, (x) => x === 'nothing')()
  expect(favourites.get()).toEqual(['a', 'b', 'c'])
  bookmarks.set([{ id: 9, at: 2 }, { id: 5, at: 1 }])
  const back = takeOut(bookmarks, (b) => b.id === 9)
  bookmarks.set([])
  back()
  expect(bookmarks.get()).toEqual([{ id: 9, at: 2 }])
})

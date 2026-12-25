import { fontFile } from './glyphs'
import { EN } from './i18n'
import { PAGES, SURAHS } from './quran'
import { keepStorage } from './backup'
import { settings } from './state'
import { createStore } from './store'

/** The caches the service worker answers from; see vite.config.ts. */
const FONTS = 'mushaf-fonts'
const CONTENT = 'content'
const AT_ONCE = 4

export interface Offline {
  /** `net` and `full` are the two ways a download stops short: no connection, or no space. */
  state: 'unknown' | 'idle' | 'busy' | 'done' | 'net' | 'full'
  done: number
  total: number
}
export const offline = createStore<Offline>({ state: 'unknown', done: 0, total: 1 })
export const canKeepOffline = () => 'caches' in window && 'serviceWorker' in navigator

interface Item {
  cache: string
  url: string
  /** Where the same file can be had when the first place does not answer. */
  spare?: string
}
/** Every page in the letters now in use, the tafsir and the search, and the translation in the English interface. */
function wanted(): Item[] {
  const { tajweed } = settings.get()
  const data = [...SURAHS.map((s) => `/data/tafsir/${s.n}.json`), '/data/search.json']
  if (EN) data.push(...SURAHS.map((s) => `/data/en/quran/${s.n}.json`), '/data/en/adhkar.json', '/data/en/hadith.json')
  return [
    ...data.map((path) => ({ cache: CONTENT, url: new URL(path, location.origin).href })),
    ...Array.from({ length: PAGES }, (_, i) => ({ cache: FONTS, ...fontFile(i + 1, tajweed) })),
  ]
}
async function missing(items: Item[]): Promise<Item[]> {
  const have = new Set<string>()
  for (const name of [FONTS, CONTENT]) for (const r of await (await caches.open(name)).keys()) have.add(r.url)
  return items.filter((i) => !have.has(i.url))
}

/** Counts what is already on the phone. */
export async function countOffline() {
  if (!canKeepOffline() || offline.get().state === 'busy') return
  try {
    const items = wanted()
    const left = (await missing(items)).length
    if (offline.get().state === 'busy') return
    offline.set({ state: left ? 'idle' : 'done', done: items.length - left, total: items.length })
  } catch {
    offline.set({ state: 'idle', done: 0, total: 1 })
  }
}

let run: AbortController | null = null

async function bring({ cache, url, spare }: Item, stop: AbortSignal) {
  const box = await caches.open(cache)
  for (const from of [url, spare ?? url]) {
    const c = new AbortController()
    const end = () => c.abort()
    const slow = window.setTimeout(end, 30_000)
    stop.addEventListener('abort', end)
    try {
      // `no-store` also tells the service worker to stay out of it, so nothing is kept twice.
      const r = await fetch(from, { cache: 'no-store', signal: c.signal })
      // A file kept under the address of the first place is found there whichever place it came from.
      if (r.ok) return await box.put(url, r)
    } catch (e) {
      if (stop.aborted || (e as DOMException).name === 'QuotaExceededError') throw e
    } finally {
      window.clearTimeout(slow)
      stop.removeEventListener('abort', end)
    }
  }
  throw new Error('net')
}

/** Downloads what is missing. Stopping, or losing the connection, keeps what has arrived, and the next run goes on from there. */
export async function startOffline() {
  if (run) return
  const me = (run = new AbortController())
  void keepStorage()
  try {
    const items = wanted()
    offline.set({ ...offline.get(), state: 'busy', total: items.length })
    const left = await missing(items)
    let done = items.length - left.length
    offline.set({ state: 'busy', done, total: items.length })
    const next = async () => {
      for (let i = left.shift(); i && !me.signal.aborted; i = left.shift()) {
        await bring(i, me.signal)
        done++
        if (run === me) offline.set({ state: 'busy', done, total: items.length })
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, next))
    if (run === me) offline.set({ state: 'done', done, total: items.length })
  } catch (e) {
    if (run === me) offline.set((s) => ({ ...s, state: (e as DOMException).name === 'QuotaExceededError' ? 'full' : 'net' }))
    me.abort()
  } finally {
    if (run === me) run = null
  }
}
export function stopOffline() {
  const me = run
  run = null
  me?.abort()
  offline.set((s) => ({ ...s, state: 'idle' }))
}
/** Frees the space of the pages. Pages opened later are kept again one by one, as always. */
export async function dropOffline() {
  stopOffline()
  await caches.delete(FONTS)
  await countOffline()
}

// A download cut by leaving the app or by a lost connection goes on by itself.
const resume = () => {
  if (offline.get().state === 'net' && !document.hidden) void startOffline()
}
window.addEventListener('online', resume)
document.addEventListener('visibilitychange', resume)
// Letters with and without tajweed colours are different files.
let letters = settings.get().tajweed
settings.subscribe(() => {
  const { tajweed } = settings.get()
  if (tajweed === letters) return
  letters = tajweed
  if (run) stopOffline()
  if (offline.get().state !== 'unknown') void countOffline()
})

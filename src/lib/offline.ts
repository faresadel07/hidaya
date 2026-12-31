import { audio } from './audio'
import { keepStorage } from './backup'
import { fontFile } from './glyphs'
import { PAGES } from './quran'
import { reading, settings } from './state'
import { createStore } from './store'

/**
 * The printed pages of the mushaf, one font each. Everything else the app shows comes with the app itself; see vite.config.ts.
 * The service worker answers from this cache.
 */
const FONTS = 'mushaf-fonts'
const AT_ONCE = 3
/** So many files in a row that do not come mean that the connection is gone. */
const GIVE_UP = 5

export interface Offline {
  /** `net` and `full` are the two ways a download stops short: no connection, or no space. */
  state: 'unknown' | 'idle' | 'busy' | 'done' | 'net' | 'full'
  done: number
  total: number
}
export const offline = createStore<Offline>({ state: 'unknown', done: 0, total: 1 })
export const canKeepOffline = () => 'caches' in window && 'serviceWorker' in navigator

interface Item {
  url: string
  /** Where the same file can be had when the first place does not answer. */
  spare: string
}
/** Every page in the letters now in use, the nearest to the page being read first. */
function wanted(): Item[] {
  const { tajweed } = settings.get()
  const { page } = reading.get()
  return Array.from({ length: PAGES }, (_, i) => i + 1)
    .sort((a, b) => Math.abs(a - page) - Math.abs(b - page))
    .map((n) => fontFile(n, tajweed))
}
async function missing(items: Item[]): Promise<Item[]> {
  const have = new Set((await (await caches.open(FONTS)).keys()).map((r) => r.url))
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
let again = 0
let pause = 0
/** The first place did not answer last time, so the second is asked first. */
let spareFirst = false

async function bring({ url, spare }: Item, stop: AbortSignal) {
  const box = await caches.open(FONTS)
  for (const from of spareFirst ? [spare, url] : [url, spare]) {
    const c = new AbortController()
    const end = () => c.abort()
    const slow = window.setTimeout(end, 30_000)
    stop.addEventListener('abort', end)
    try {
      // `no-store` also tells the service worker to stay out of it, so nothing is kept twice.
      const r = await fetch(from, { cache: 'no-store', signal: c.signal })
      // A file kept under the address of the first place is found there whichever place it came from.
      if (r.ok) {
        await box.put(url, r)
        spareFirst = from === spare
        return
      }
    } catch (e) {
      if (stop.aborted || (e as DOMException).name === 'QuotaExceededError') throw e
    } finally {
      window.clearTimeout(slow)
      stop.removeEventListener('abort', end)
    }
  }
  throw new Error('net')
}
/** A recitation that is on its way has the connection to itself. */
const giveWay = async () => {
  while (audio.get().loading) await new Promise((r) => window.setTimeout(r, 500))
}

/** Downloads what is missing. Stopping, or losing the connection, keeps what has arrived, and the next run goes on from there. */
export async function startOffline() {
  if (run) return
  window.clearTimeout(again)
  const me = (run = new AbortController())
  void keepStorage()
  try {
    const items = wanted()
    const left = await missing(items)
    if (run !== me) return
    let done = items.length - left.length
    let failed = 0
    if (left.length) offline.set({ state: 'busy', done, total: items.length })
    const next = async () => {
      for (let i = left.shift(); i && !me.signal.aborted; i = left.shift()) {
        await giveWay()
        if (me.signal.aborted) return
        try {
          await bring(i, me.signal)
        } catch (e) {
          if (me.signal.aborted || (e as DOMException).name === 'QuotaExceededError' || ++failed >= GIVE_UP) throw e
          left.push(i)
          continue
        }
        failed = pause = 0
        done++
        if (run === me) offline.set({ state: 'busy', done, total: items.length })
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, next))
    if (run === me) offline.set({ state: 'done', done, total: items.length })
  } catch (e) {
    if (run === me) {
      const full = (e as DOMException).name === 'QuotaExceededError'
      offline.set((s) => ({ ...s, state: full ? 'full' : 'net' }))
      // Asked again by itself, less and less often while nothing comes.
      if (!full) again = window.setTimeout(resume, (pause = Math.min(300_000, pause * 2 || 20_000)))
    }
    me.abort()
  } finally {
    if (run === me) run = null
  }
}
export function stopOffline() {
  const me = run
  run = null
  window.clearTimeout(again)
  me?.abort()
  offline.set((s) => ({ ...s, state: 'idle' }))
}
/** What the installed app does on its own, unless the person stopped it, or pays for every megabyte and the phone says so. */
export async function keepByItself() {
  const line = (navigator as { connection?: { saveData?: boolean; type?: string } }).connection
  if (!canKeepOffline() || !settings.get().keepPages || line?.saveData || line?.type === 'cellular') return
  await startOffline()
  // Versions before 2.8.2 kept the texts here one by one. They come with the app now.
  const box = await caches.open('content')
  for (const r of await box.keys()) if (/\/data\/(tafsir|en|search)/.test(r.url)) await box.delete(r)
}
/** Frees the space of the pages. Pages opened later are kept again one by one, as always. */
export async function dropOffline() {
  stopOffline()
  await caches.delete(FONTS)
  await countOffline()
}

// A download cut by leaving the app or by a lost connection goes on by itself.
function resume() {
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
  const going = !!run
  if (going || offline.get().state === 'net') stopOffline()
  if (going || offline.get().state === 'done') void startOffline()
  else if (offline.get().state !== 'unknown') void countOffline()
})

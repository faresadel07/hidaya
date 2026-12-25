import { parseRef } from '../../shared/ref'
import { bookmarks, favourites, khatma, progress, reading, settings, tasbih, type Bookmark } from './state'
import { isRecord, type Saved } from './store'

/**
<<<<<<< HEAD
 * Everything this phone keeps, in one file. The code of the account with friends is left out on purpose:
 * whoever holds it opens the account, so it has its own place in the settings.
=======
 * Everything this phone keeps, in one file. The friends are not in it:
 * they are kept with the Google account and come back by signing in.
>>>>>>> release
 */
const STORES = { settings, reading, bookmarks, favourites, khatma, progress, tasbih }
type Name = keyof typeof STORES
const NAMES = Object.keys(STORES) as Name[]
export const MAX_BACKUP = 2_000_000

export interface Backup {
  at: Date | null
  data: Partial<{ [K in Name]: ReturnType<(typeof STORES)[K]['get']> }>
}

export const packBackup = (now = new Date()): string =>
  JSON.stringify({ app: 'hidaya', version: 1, at: now.toISOString(), data: Object.fromEntries(NAMES.map((n) => [n, STORES[n].get()])) }, null, 1)

/** Reads a file with the same checks as the storage itself. Null when it is not a backup of Hidaya. */
export function readBackup(text: string): Backup | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(raw) || raw.app !== 'hidaya' || raw.version !== 1 || !isRecord(raw.data)) return null
  const data: Record<string, unknown> = {}
  for (const n of NAMES) {
    if (!Object.hasOwn(raw.data, n)) continue
    const v = (STORES[n] as Saved<unknown>).parse(raw.data[n])
    if (v !== undefined) data[n] = v
  }
  if (Array.isArray(data.favourites)) data.favourites = data.favourites.filter((r) => parseRef(r) !== null)
  if (!Object.keys(data).length) return null
  const at = new Date(typeof raw.at === 'string' ? raw.at : NaN)
  return { at: Number.isNaN(at.getTime()) ? null : at, data: data as Backup['data'] }
}

/** Puts a backup in place. Bookmarks and favourites are joined to those already here, so nothing saved is lost. */
export function restoreBackup({ data }: Backup) {
  for (const n of NAMES) {
    const v = data[n]
    if (v === undefined) continue
    if (n === 'bookmarks') {
      const mine = new Set(bookmarks.get().map((b) => b.id))
      const theirs = new Map((v as Bookmark[]).map((b) => [b.id, b]))
      bookmarks.set((l) => [...l, ...[...theirs.values()].filter((b) => !mine.has(b.id))].sort((a, b) => b.at - a.at))
    } else if (n === 'favourites') favourites.set((l) => [...new Set([...l, ...(v as string[])])])
    else (STORES[n] as Saved<unknown>).set(v)
  }
}

/** Asks the browser to keep what is saved even when the phone runs low on space. Browsers may say no. */
export async function keepStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    /* Not offered here. */
  }
}

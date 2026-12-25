import { useSyncExternalStore } from 'react'

export interface Store<T> {
  get(): T
  set(next: T | ((prev: T) => T)): void
  subscribe(fn: () => void): () => void
}

export function createStore<T>(initial: T): Store<T> {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      const v = typeof next === 'function' ? (next as (prev: T) => T)(value) : next
      if (Object.is(v, value)) return
      value = v
      for (const fn of [...listeners]) fn()
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

const PREFIX = 'hidaya2:'

export interface Saved<T> extends Store<T> {
  /** Reads a value from outside, such as a backup, with the same checks. Undefined when it is not sound. */
  parse(v: unknown): T | undefined
}

/**
 * A store kept in localStorage and in step across tabs. `check` rejects damaged
 * or outdated values, in which case the default is used instead of crashing.
 * With `mend`, a value with some damaged parts is put right before it is checked, so one bad part does not cost the rest.
 */
export function createSaved<T>(key: string, fallback: T, check: (v: unknown) => v is T, mend?: (v: unknown) => unknown): Saved<T> {
  const parse = (v: unknown): T | undefined => {
    const merged = isRecord(fallback) && isRecord(v) ? { ...fallback, ...v } : v
    const whole = mend ? mend(merged) : merged
    return check(whole) ? whole : undefined
  }
  const read = (raw: string | null): T => {
    if (raw === null) return fallback
    try {
      const v = parse(JSON.parse(raw))
      return v === undefined ? fallback : v
    } catch {
      return fallback
    }
  }
  const load = () => {
    try {
      return read(localStorage.getItem(PREFIX + key))
    } catch {
      return fallback
    }
  }
  const store = createStore(load())
  let external = false
  store.subscribe(() => {
    if (external) return
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(store.get()))
    } catch {
      /* Private mode or a full disk: the app keeps working for this visit. */
    }
  })
  if (typeof window !== 'undefined')
    window.addEventListener('storage', (e) => {
      if (e.key !== PREFIX + key && e.key !== null) return
      external = true
      store.set(e.key === null ? fallback : read(e.newValue))
      external = false
    })
  return { ...store, parse }
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get)
}
/** Subscribes to one derived value. `pick` must return a primitive or a stable reference. */
export function useSelect<T, R>(store: Store<T>, pick: (v: T) => R): R {
  return useSyncExternalStore(store.subscribe, () => pick(store.get()))
}

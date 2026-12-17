import { useCallback, useEffect, useState } from 'react'

const PREFIX = 'hidaya:'

export function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (raw == null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeStore<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* storage full or unavailable - fail quietly */
  }
}

/** Persisted state backed by localStorage. */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readStore(key, initial))

  useEffect(() => {
    writeStore(key, value)
  }, [key, value])

  return [value, setValue] as const
}

/** Light haptic tap on supported devices. */
export function haptic(ms = 12) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* not supported */
  }
}

/** Today's date key (yyyy-mm-dd, local) for daily progress tracking. */
export function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Persisted state that automatically resets when the day changes. */
export function useDailyState<T>(key: string, initial: T) {
  const [wrapped, setWrapped] = usePersistentState<{ day: string; value: T }>(key, {
    day: todayKey(),
    value: initial,
  })

  const today = todayKey()
  useEffect(() => {
    if (wrapped.day !== today) setWrapped({ day: today, value: initial })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today])

  const value = wrapped.day === today ? wrapped.value : initial
  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      setWrapped((prev) => {
        const base = prev.day === todayKey() ? prev.value : initial
        const nextVal = typeof next === 'function' ? (next as (p: T) => T)(base) : next
        return { day: todayKey(), value: nextVal }
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setWrapped],
  )

  return [value, setValue] as const
}

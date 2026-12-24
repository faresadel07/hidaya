import { useEffect, useState } from 'react'

/** The current time, refreshed on a steady beat and at once when the app returns to the screen. */
export function useNow(every: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer = 0
    const beat = () => {
      setNow(new Date())
      window.clearTimeout(timer)
      timer = window.setTimeout(beat, every - (Date.now() % every))
    }
    timer = window.setTimeout(beat, every - (Date.now() % every))
    const wake = () => document.visibilityState === 'visible' && beat()
    document.addEventListener('visibilitychange', wake)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [every])
  return now
}

export type Loaded<T> = { data: T; error: false } | { data: null; error: boolean }
/** Runs a cached loader. `key` names the request, so a new key loads again. */
export function useData<T>(key: string, loader: () => Promise<T>): Loaded<T> & { retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [got, setGot] = useState<{ key: string; value: Loaded<T> }>({ key: '', value: { data: null, error: false } })
  const id = `${key}#${attempt}`
  useEffect(() => {
    let live = true
    loader().then(
      (data) => live && setGot({ key: id, value: { data, error: false } }),
      () => live && setGot({ key: id, value: { data: null, error: true } }),
    )
    return () => {
      live = false
    }
    // The key stands for the loader: callers may pass a fresh function each render.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const value = got.key === id ? got.value : { data: null, error: false }
  return { ...value, retry: () => setAttempt((n) => n + 1) } as Loaded<T> & { retry: () => void }
}

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const set = () => setOn(m.matches)
    set()
    m.addEventListener('change', set)
    return () => m.removeEventListener('change', set)
  }, [query])
  return on
}
export const standalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

import { useEffect, useRef, useState } from 'react'
import { ayahAudioUrl } from '../lib/quran'

/**
 * Per-ayah audio player with continuous (auto-advance) playback.
 * `order` is the ordered list of global ayah numbers in the current surah.
 */
export function useQuranAudio(order: number[], reciterId: string) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const continuousRef = useRef(false)
  const orderRef = useRef(order)
  const reciterRef = useRef(reciterId)

  const [currentAyah, setCurrentAyah] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    orderRef.current = order
  }, [order])
  useEffect(() => {
    reciterRef.current = reciterId
  }, [reciterId])

  // Set up the audio element once.
  useEffect(() => {
    const a = new Audio()
    a.preload = 'auto'
    audioRef.current = a

    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onWaiting = () => setLoading(true)
    const onPlaying = () => setLoading(false)
    const onEnded = () => {
      if (!continuousRef.current) {
        setPlaying(false)
        return
      }
      const ord = orderRef.current
      const idx = ord.indexOf(currentRef.current ?? -1)
      const next = idx >= 0 && idx < ord.length - 1 ? ord[idx + 1] : null
      if (next != null) {
        playGlobal(next)
      } else {
        setPlaying(false)
        setCurrentAyah(null)
        currentRef.current = null
      }
    }
    const onError = () => {
      setLoading(false)
      setPlaying(false)
    }

    a.addEventListener('play', onPlay)
    a.addEventListener('pause', onPause)
    a.addEventListener('waiting', onWaiting)
    a.addEventListener('playing', onPlaying)
    a.addEventListener('ended', onEnded)
    a.addEventListener('error', onError)

    return () => {
      a.pause()
      a.removeEventListener('play', onPlay)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('waiting', onWaiting)
      a.removeEventListener('playing', onPlaying)
      a.removeEventListener('ended', onEnded)
      a.removeEventListener('error', onError)
      a.src = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // keep a ref of the current ayah for the ended handler
  const currentRef = useRef<number | null>(null)
  useEffect(() => {
    currentRef.current = currentAyah
  }, [currentAyah])

  const playGlobal = (global: number) => {
    const a = audioRef.current
    if (!a) return
    a.src = ayahAudioUrl(global, reciterRef.current)
    setCurrentAyah(global)
    currentRef.current = global
    setLoading(true)
    void a.play().catch(() => setLoading(false))
  }

  /** Play a single ayah (stops at its end). */
  const playSingle = (global: number) => {
    continuousRef.current = false
    playGlobal(global)
  }

  /** Play continuously starting from an ayah, auto-advancing. */
  const playFrom = (global: number) => {
    continuousRef.current = true
    playGlobal(global)
  }

  const toggle = () => {
    const a = audioRef.current
    if (!a) return
    if (a.paused) void a.play().catch(() => {})
    else a.pause()
  }

  const stop = () => {
    const a = audioRef.current
    if (!a) return
    a.pause()
    a.currentTime = 0
    setCurrentAyah(null)
    currentRef.current = null
    continuousRef.current = false
  }

  // If reciter changes mid-listen, swap source seamlessly.
  useEffect(() => {
    const a = audioRef.current
    if (!a || currentRef.current == null) return
    const wasPlaying = !a.paused
    const t = a.currentTime
    a.src = ayahAudioUrl(currentRef.current, reciterId)
    a.currentTime = t || 0
    if (wasPlaying) void a.play().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reciterId])

  return {
    currentAyah,
    playing,
    loading,
    isContinuous: continuousRef.current,
    playSingle,
    playFrom,
    toggle,
    stop,
  }
}

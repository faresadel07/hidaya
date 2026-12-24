import { useEffect } from 'react'
import { settings, type Mode } from '../lib/state'
import { useStore } from '../lib/store'
import { useLook } from './mode'

const BAR: Record<Mode, string> = { auto: '#0a1230', light: '#2f6fb8', night: '#05060c', comfort: '#24170d' }
/** Applies the mode to the whole page, with a warm filter and an extra dimmer over everything, the mushaf included. */
export function Look() {
  const look = useLook()
  const { warmth, dim } = useStore(settings)
  useEffect(() => {
    document.documentElement.dataset.mode = look
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[look])
  }, [look])
  return (
    <>
      {look === 'comfort' && warmth > 0 && <div className="veil warm" style={{ opacity: warmth * 0.5 }} aria-hidden />}
      {dim > 0 && <div className="veil dark" style={{ opacity: dim * 0.72 }} aria-hidden />}
    </>
  )
}

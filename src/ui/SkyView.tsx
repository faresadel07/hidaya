import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { css, palette, sky, skyAt } from '../lib/sky'
import { settings } from '../lib/state'
import { useStore } from '../lib/store'
import type { ShotName } from '../scene/stage'
import type { startScene } from '../scene/start'
import { onSteady, steadyFor } from './calm'
import { useLook } from './mode'
import { settle } from './kit'
import { mood, scrubbing, stageView } from './mood'

const SHOT: Record<string, ShotName> = { '/': 'court', '/mushaf': 'gate', '/adhkar': 'arcade', '/friends': 'pool' }
/** Hours held by the modes that do not follow the sun. */
const HELD = { auto: null, light: { alt: 34, evening: false }, night: { alt: -24, evening: true }, comfort: { alt: -5.5, evening: true } } as const
const shotOf = (path: string): ShotName => SHOT[path] ?? 'roof'

export function SkyView() {
  const box = useRef<HTMLDivElement>(null)
  const dusk = useRef<HTMLDivElement>(null)
  const stage = useRef<Awaited<ReturnType<typeof startScene>> | null>(null)
  const { place, livingSky } = useStore(settings)
  const { at, shade, hidden } = useStore(mood)
  const held = HELD[useLook()]
  const { pathname } = useLocation()
  const shot = useRef<ShotName>(shotOf(pathname))

  useEffect(() => {
    const update = () => {
      if (scrubbing.get()) return
      sky.set((s) => ({ ...s, ...skyAt(new Date(), place.lat, place.lng), ...at, ...held }))
    }
    update()
    const t = window.setInterval(update, 30_000)
    document.addEventListener('visibilitychange', update)
    const released = scrubbing.subscribe(update)
    return () => {
      released()
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', update)
    }
  }, [place.lat, place.lng, at, held])

  // A plain gradient of the same hour sits underneath, while the scene loads and for devices without WebGL.
  useEffect(() => {
    const paint = () => {
      const { alt, evening } = sky.get()
      const p = palette(alt, evening)
      if (!box.current) return
      box.current.style.setProperty('--day', String(Math.min(1, Math.max(0, (alt + 8) / 10))))
      box.current.style.background = `linear-gradient(${css(p.top)}, ${css(p.mid)} 55%, ${css(p.low)} 88%, #0b1020)`
    }
    paint()
    return sky.subscribe(paint)
  }, [])

  const calm = useRef(false)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const set = () => {
      calm.current = reduce.matches || !livingSky || hidden
      stage.current?.wake()
    }
    set()
    reduce.addEventListener('change', set)
    return () => reduce.removeEventListener('change', set)
  }, [livingSky, hidden])

  useEffect(() => {
    let gone = false
    const el = box.current
    if (!el) return
    import('../scene/start')
      .then(({ startScene }) => (gone ? null : startScene(el, { still: () => calm.current, steady: steadyFor, onSteady, first: shot.current })))
      .then((made) => {
        if (!made) return
        if (gone) return made.destroy()
        stage.current = made
        made.wake()
        made.shot(shot.current)
        made.centre(stageView.get().centre)
      })
      .catch((e: unknown) => console.warn('scene:', e))
      .finally(settle)
    const follow = stageView.subscribe(() => {
      const { scroll, centre } = stageView.get()
      if (dusk.current) dusk.current.style.opacity = String(scroll * 0.42)
      stage.current?.scroll(scroll)
      stage.current?.centre(centre)
    })
    return () => {
      gone = true
      follow()
      stage.current?.destroy()
      stage.current = null
    }
  }, [])
  useEffect(() => {
    // The reader covers the scene; it keeps its place until the reader closes.
    if (hidden) return
    shot.current = shotOf(pathname)
    stage.current?.shot(shot.current)
  }, [pathname, hidden])

  return (
    <div className="sky" ref={box} aria-hidden>
      <div className="shade" ref={dusk} />
      <div className="shade" style={{ opacity: shade }} />
    </div>
  )
}

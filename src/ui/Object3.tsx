import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Piece } from '../objects/studio'
import { t } from '../lib/i18n'
import { steadyFor } from './calm'
import { objects, settled, type Kinds } from './kit'

interface Props<P extends Piece> {
  make: (kinds: Kinds) => P
  /** A new name builds the piece again. */
  name: string
  /** Shown until the piece is ready, and wherever the device cannot draw it. */
  drawing: ReactNode
  onReady?: (piece: P | null) => void
  calm?: boolean
  className?: string
  style?: CSSProperties
}

/** A solid object on the page, lit and moving. */
export function Object3<P extends Piece>({ make, name, drawing, onReady, calm = false, className = '', style }: Props<P>) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const now = useRef({ make, onReady })
  useEffect(() => {
    now.current = { make, onReady }
  })
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches && calm) return
    let stop: (() => void) | null = null
    let live = true
    const begin = async () => {
      try {
        const [kinds] = await Promise.all([objects(), Promise.race([settled, new Promise((go) => window.setTimeout(go, 6000))])])
        // Letters are painted on some pieces, so their typefaces come first.
        await Promise.all([document.fonts.load("600 20px 'IBM Plex Sans Arabic'", `${t('ش')}1`), document.fonts.load("20px 'Hafs'", String.fromCodePoint(0x642))])
        // Building a piece takes a moment of the page, so it waits for a finger or a screen that is moving.
        for (let i = 0; calm && live && i < 20 && steadyFor() > 0; i++) await new Promise((go) => window.setTimeout(go, steadyFor() + 120))
        if (!live || !canvas.current) return
        const piece = now.current.make(kinds)
        const end = await kinds.show(canvas.current, piece, calm, () => live && setReady(true))
        if (!live) return end()
        stop = end
        now.current.onReady?.(piece)
      } catch (e) {
        console.info('object:', e)
      }
    }
    // On a busy screen the page settles before the objects are built.
    const timer = window.setTimeout(() => void begin(), calm ? 900 : 0)
    return () => {
      live = false
      window.clearTimeout(timer)
      stop?.()
      now.current.onReady?.(null)
      setReady(false)
    }
  }, [name, calm])
  return (
    <span className={`object ${className}`} data-ready={ready || undefined} style={style} aria-hidden>
      <span className="drawing">{drawing}</span>
      <canvas ref={canvas} />
    </span>
  )
}

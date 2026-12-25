import { sky } from '../lib/sky'
import type { Control, ShotName } from './stage'
import type { Answer, Say } from './worker'

export interface Ask {
  still(): boolean
  /** Milliseconds left of a movement on the page that the scene should leave the device to, and word of a new one. */
  steady(): number
  onSteady(tell: (ms: number) => void): () => void
  first: ShotName
}
type Scene = Omit<Control, 'size' | 'lean' | 'touch'>

/** Asks a worker whether it can draw. Some phones have the parts and still cannot, and some never answer. */
function helper(): Promise<Worker | null> {
  if (!('transferControlToOffscreen' in HTMLCanvasElement.prototype) || typeof OffscreenCanvas === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    let w: Worker
    try {
      w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    } catch {
      return resolve(null)
    }
    const end = (able: boolean) => {
      window.clearTimeout(late)
      w.onmessage = w.onerror = null
      if (!able) w.terminate()
      resolve(able ? w : null)
    }
    const late = window.setTimeout(() => end(false), 6000)
    w.onmessage = ({ data }: MessageEvent<Answer>) => data.is === 'able' && end(data.yes)
    w.onerror = () => end(false)
  })
}

/**
 * Puts the living scene in `box`. It is drawn away from the page, in a worker, so its work never holds a finger or a
 * moving screen. Where that is not possible it is drawn on the page as before.
 */
export async function startScene(box: HTMLElement, { still, steady, onSteady, first }: Ask): Promise<Scene> {
  const worker = await helper()
  const canvas = document.createElement('canvas')
  box.prepend(canvas)
  const show = (on: boolean) => {
    canvas.style.opacity = on ? '1' : '0'
  }
  const [width, height, sharp] = [canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1]
  const off = new AbortController()
  const outside = (c: Pick<Control, 'size' | 'lean' | 'touch' | 'wake'>) => {
    const size = new ResizeObserver(() => c.size(canvas.clientWidth, canvas.clientHeight))
    size.observe(canvas)
    off.signal.addEventListener('abort', () => size.disconnect())
    document.addEventListener('visibilitychange', () => c.wake(), { signal: off.signal })
    window.addEventListener('pointerdown', () => c.touch(), { passive: true, capture: true, signal: off.signal })
    window.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && c.lean((e.clientX / window.innerWidth - 0.5) * 2), { passive: true, signal: off.signal })
  }

  if (!worker) {
    const { createStage } = await import('./stage')
    const stage = await createStage(canvas, { still, steady: () => steady() > 0, hidden: () => document.hidden, sharp, width, height, show }, first).catch((e: unknown) => {
      canvas.remove()
      throw e
    })
    outside(stage)
    return {
      ...stage,
      destroy() {
        off.abort()
        stage.destroy()
        canvas.remove()
      },
    }
  }

  const say = (m: Say, give: Transferable[] = []) => worker.postMessage(m, give)
  const end = () => {
    off.abort()
    worker.terminate()
    canvas.remove()
  }
  const surface = canvas.transferControlToOffscreen()
  const up = new Promise<void>((resolve, reject) => {
    worker.onmessage = ({ data: a }: MessageEvent<Answer>) => {
      if (a.is === 'show') show(a.on)
      else if (a.is === 'up') resolve()
      else if (a.is === 'failed') reject(new Error(a.why))
    }
    worker.onerror = (e) => reject(new Error(e.message))
  })
  say({ do: 'start', canvas: surface, width, height, sharp, shot: first, sky: sky.get(), calm: still(), hidden: document.hidden }, [surface])
  const follow = sky.subscribe(() => say({ do: 'sky', sky: sky.get() }))
  off.signal.addEventListener('abort', follow)
  off.signal.addEventListener('abort', onSteady((v) => say({ do: 'steady', v })))
  const wake = () => {
    say({ do: 'hidden', on: document.hidden })
    say({ do: 'calm', on: still() })
  }
  outside({
    size: (w, h) => say({ do: 'size', width: w, height: h }),
    lean: (v) => say({ do: 'lean', v }),
    touch: () => say({ do: 'touch' }),
    wake,
  })
  await up.catch((e: unknown) => {
    end()
    throw e
  })
  return { shot: (shot) => say({ do: 'shot', shot }), scroll: (v) => say({ do: 'scroll', v }), centre: (v) => say({ do: 'centre', v }), wake, destroy: end }
}

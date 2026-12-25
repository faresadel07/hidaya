import { sky, type SkyState } from '../lib/sky'
import { createStage, type Control, type ShotName } from './stage'

/** What the page tells the scene. */
export type Say =
  | { do: 'start'; canvas: OffscreenCanvas; width: number; height: number; sharp: number; shot: ShotName; sky: SkyState; calm: boolean; hidden: boolean }
  | { do: 'sky'; sky: SkyState }
  | { do: 'shot'; shot: ShotName }
  | { do: 'scroll' | 'centre' | 'lean' | 'steady'; v: number }
  | { do: 'size'; width: number; height: number }
  | { do: 'calm' | 'hidden'; on: boolean }
  | { do: 'touch' }
/** What the scene answers: whether this device can draw in a worker, that it stands, and when its picture is there. */
export type Answer = { is: 'able'; yes: boolean } | { is: 'up' } | { is: 'show'; on: boolean } | { is: 'failed'; why: string }

const answer = (a: Answer) => postMessage(a)
let stage: Control | null = null
let [calm, hidden, until] = [false, false, 0]
/** Only the last word of each kind matters while the scene is still being built. */
const early = new Map<string, Say>()

function hear(m: Say) {
  if (m.do === 'sky') return sky.set(m.sky)
  if (m.do === 'calm') calm = m.on
  else if (m.do === 'hidden') hidden = m.on
  else if (m.do === 'steady') until = performance.now() + m.v
  if (!stage) return void early.set(m.do, m)
  if (m.do === 'shot') stage.shot(m.shot)
  else if (m.do === 'size') stage.size(m.width, m.height)
  else if (m.do === 'scroll' || m.do === 'centre' || m.do === 'lean') stage[m.do](m.v)
  else if (m.do === 'touch') stage.touch()
  else if (m.do !== 'steady') stage.wake()
}

addEventListener('message', ({ data: m }: MessageEvent<Say>) => {
  if (m.do !== 'start') return hear(m)
  calm = m.calm
  hidden = m.hidden
  sky.set(m.sky)
  const host = { still: () => calm, steady: () => performance.now() < until, hidden: () => hidden, sharp: m.sharp, width: m.width, height: m.height, show: (on: boolean) => answer({ is: 'show', on }) }
  createStage(m.canvas, host, m.shot).then(
    (made) => {
      stage = made
      for (const say of early.values()) hear(say)
      answer({ is: 'up' })
    },
    (e: unknown) => answer({ is: 'failed', why: String(e) }),
  )
})

// A canvas once handed over cannot be taken back, so the question comes first.
let yes = false
try {
  const trial = new OffscreenCanvas(1, 1).getContext('webgl2')
  yes = !!trial && typeof requestAnimationFrame === 'function'
  trial?.getExtension('WEBGL_lose_context')?.loseContext()
} catch {
  /* No drawing here: the page draws the scene itself. */
}
answer({ is: 'able', yes })

let until = 0
let told = 0
const listeners = new Set<(ms: number) => void>()
/** While a finger drags or a screen moves, the scene behind rests its costly parts and leaves the device to the movement. */
export const steady = (ms: number) => {
  const now = performance.now()
  until = Math.max(until, now + ms)
  // The scene lives elsewhere: one word reaches it now and then, not one for every move of the finger.
  if (until - told < 100) return
  told = until
  for (const tell of listeners) tell(until - now)
}
/** Milliseconds left of the movement. */
export const steadyFor = () => Math.max(0, until - performance.now())
export const onSteady = (tell: (ms: number) => void) => {
  listeners.add(tell)
  return () => void listeners.delete(tell)
}

let until = 0
/** While a finger drags or a screen moves, the scene behind holds its picture and leaves the whole device to the movement. */
export const steady = (ms: number) => {
  until = Math.max(until, performance.now() + ms)
}
export const isSteady = () => performance.now() < until

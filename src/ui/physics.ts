/** Past an edge things follow the finger less and less, instead of stopping dead. */
export const rubber = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over))
/** Where a thrown thing would come to rest, from its speed in pixels per second. */
export const project = (speed: number, rate = 0.99) => ((speed / 1000) * rate) / (1 - rate)

/** Keeps the last moments of a gesture to know the speed the finger left with. */
export function speedometer() {
  let points: [number, number][] = []
  return {
    add(value: number) {
      const now = performance.now()
      points = [...points.filter(([, at]) => now - at < 90), [value, now]]
    },
    read() {
      const now = performance.now()
      const recent = points.filter(([, at]) => now - at < 110)
      const [first, last] = [recent[0], recent.at(-1)]
      return first && last && last[1] > first[1] ? ((last[0] - first[0]) / (last[1] - first[1])) * 1000 : 0
    },
  }
}

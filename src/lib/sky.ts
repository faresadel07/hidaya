import { moonPhase, sunAltitude } from './sun'
import { createStore } from './store'

type RGB = [number, number, number]
const hex = (h: string): RGB => [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255) as RGB

interface Stop {
  alt: number
  top: RGB
  mid: RGB
  low: RGB
  /** Colour of the light itself, on clouds and mist. */
  light: RGB
}
const stop = (alt: number, top: string, mid: string, low: string, light: string): Stop => ({ alt, top: hex(top), mid: hex(mid), low: hex(low), light: hex(light) })

/** Real twilight bands: astronomical (-18), nautical (-12), civil (-6), then day. Kept deep enough for white text. */
const MORNING = [
  stop(-18, '03060f', '081028', '101c42', '2a3f78'),
  stop(-12, '060b24', '121c4c', '2b356f', '5560a8'),
  stop(-6, '0f1b4d', '323a80', '8a5c86', 'd68aa0'),
  stop(-1, '1d3b80', '5a5f9e', 'd98a86', 'ffb890'),
  stop(6, '22559f', '4a83bd', 'd8a987', 'ffdcae'),
  stop(18, '1a56a6', '3a80c4', '7fb0d6', 'fff0d8'),
  stop(50, '154f9e', '3179c0', '6aa5d2', 'ffffff'),
]
const EVENING = [
  stop(-18, '03060f', '081028', '101c42', '2a3f78'),
  stop(-12, '080a26', '1b1a4c', '3b2c62', '6a4a90'),
  stop(-6, '14164a', '46306e', 'a34a5c', 'e8745e'),
  stop(-1, '22306f', '7a4a78', 'e0713f', 'ff9a50'),
  stop(6, '265193', '64789f', 'dd9857', 'ffc37a'),
  stop(18, '1c55a2', '4080bd', '9cb0bd', 'ffe6bd'),
  stop(50, '154f9e', '3179c0', '6aa5d2', 'ffffff'),
]
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB
export function palette(alt: number, evening: boolean): Omit<Stop, 'alt'> {
  const list = evening ? EVENING : MORNING
  const i = Math.min(Math.max(list.findIndex((s) => s.alt > alt), 1), list.length - 1)
  const at = alt >= list[list.length - 1].alt ? list.length - 1 : i
  const [a, b] = [list[at - 1], list[at]]
  let t = Math.min(1, Math.max(0, (alt - a.alt) / (b.alt - a.alt)))
  t = t * t * (3 - 2 * t)
  return { top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t), low: mix(a.low, b.low, t), light: mix(a.light, b.light, t) }
}
export const css = (c: RGB) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`

export interface SkyState {
  alt: number
  evening: boolean
  moon: number
  /** Where the sun or moon sits on screen, 0 to 1 from the top left. */
  x: number
  y: number
}
export function skyAt(at: Date, lat: number, lng: number): Pick<SkyState, 'alt' | 'evening' | 'moon'> {
  const alt = sunAltitude(at, lat, lng)
  return { alt, evening: sunAltitude(new Date(at.getTime() + 60_000), lat, lng) < alt, moon: moonPhase(at) }
}
export const sky = createStore<SkyState>({ alt: -30, evening: true, moon: 0.5, x: 0.5, y: 0.3 })

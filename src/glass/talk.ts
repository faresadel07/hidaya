export interface Tone {
  ink: Rgba
  tint: Rgba
  lit: Rgba
  bright: boolean
}
export type Rgba = [number, number, number, number]
export interface Place {
  centre: number
  width: number
  top: number
  height: number
}
export type Say =
  | { do: 'open'; id: number; canvas: OffscreenCanvas; sharp: number }
  /** The row as it is drawn on the page, in one colour, and the size of the bar around it. */
  | { do: 'row'; id: number; row: ImageBitmap; width: number; height: number }
  | { do: 'hold'; id: number; x: number; place: Place; from: Place; tone: Tone; shown: boolean }
  | { do: 'move'; id: number; x: number; place: Place | null }
  | { do: 'drop'; id: number; place: Place | null; velocity: number }
  | { do: 'clear' | 'close'; id: number }
export type Answer = { is: 'open' | 'seen' | 'still' | 'lost'; id: number }

/** Room around the bar for a lens larger than it, and for its shadow. */
export const ROOM = 26

/** Low-precision solar and lunar position, good to a fraction of a degree: enough to light a sky. */
const rad = Math.PI / 180
const J2000 = Date.UTC(2000, 0, 1, 12)

export function sunAltitude(at: Date, lat: number, lng: number): number {
  const d = (at.getTime() - J2000) / 86_400_000
  const g = (357.529 + 0.98560028 * d) * rad
  const q = 280.459 + 0.98564736 * d
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const e = (23.439 - 3.6e-7 * d) * rad
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))
  const dec = Math.asin(Math.sin(e) * Math.sin(L))
  const gmst = (280.46061837 + 360.98564736629 * d) * rad
  const h = gmst + lng * rad - ra
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(h)) / rad
}

/** 0 new moon, 0.5 full, 1 new again. */
export function moonPhase(at: Date): number {
  const synodic = 29.530588853
  const age = (at.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000 / synodic
  return ((age % 1) + 1) % 1
}

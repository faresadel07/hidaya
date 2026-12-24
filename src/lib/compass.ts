export interface Heading {
  /** Degrees clockwise from true north. */
  value: number
  /** Reported error in degrees, when the device tells. */
  accuracy: number | null
}
interface AppleOrientation extends DeviceOrientationEvent {
  webkitCompassHeading?: number
  webkitCompassAccuracy?: number
}
type Permission = { requestPermission?: () => Promise<'granted' | 'denied'> }

const wrap = (d: number) => ((d % 360) + 360) % 360

/** Heading of the top of the screen from the three rotation angles, valid at any tilt. */
export function headingFrom(alpha: number, beta: number, gamma: number, screenAngle: number): number {
  const r = Math.PI / 180
  const [a, b, g] = [alpha * r, beta * r, gamma * r]
  const s = screenAngle * r
  // The screen's up vector, rotated into world coordinates (x east, y north).
  const [ux, uy] = [Math.sin(s), Math.cos(s)]
  const x = ux * (Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(b) * Math.sin(g)) + uy * (-Math.cos(b) * Math.sin(a))
  const y = ux * (Math.cos(g) * Math.sin(a) + Math.cos(a) * Math.sin(b) * Math.sin(g)) + uy * (Math.cos(a) * Math.cos(b))
  return wrap(Math.atan2(x, y) / r)
}

export const needsPermission = () => typeof DeviceOrientationEvent !== 'undefined' && typeof (DeviceOrientationEvent as Permission).requestPermission === 'function'

export async function askPermission(): Promise<boolean> {
  const ask = (DeviceOrientationEvent as Permission).requestPermission
  if (!ask) return true
  try {
    return (await ask.call(DeviceOrientationEvent)) === 'granted'
  } catch {
    return false
  }
}

/** Reports the true heading until stopped. Relative sensors are ignored: they do not know where north is. */
export function watchHeading(declination: number, tell: (h: Heading) => void): () => void {
  let absolute = false
  const screenAngle = () => screen.orientation?.angle ?? 0
  const on = (e: AppleOrientation) => {
    if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) {
      const accuracy = e.webkitCompassAccuracy
      tell({ value: wrap(e.webkitCompassHeading + screenAngle() + declination), accuracy: accuracy !== undefined && accuracy >= 0 ? accuracy : null })
      return
    }
    if (e.type === 'deviceorientationabsolute') absolute = true
    if (!e.absolute || (absolute && e.type === 'deviceorientation') || e.alpha === null || e.beta === null || e.gamma === null) return
    tell({ value: wrap(headingFrom(e.alpha, e.beta, e.gamma, screenAngle()) + declination), accuracy: null })
  }
  const listen = on as EventListener
  window.addEventListener('deviceorientationabsolute', listen)
  window.addEventListener('deviceorientation', listen)
  return () => {
    window.removeEventListener('deviceorientationabsolute', listen)
    window.removeEventListener('deviceorientation', listen)
  }
}

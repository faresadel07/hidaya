import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, LoaderCircle, Navigation, MapPin } from 'lucide-react'
import { useLocation } from '../lib/location'
import { Kaaba } from '../components/ornaments'
import { getQibla } from '../lib/aladhan'
import { toArabicDigits } from '../lib/aladhan'
import { haptic } from '../lib/storage'

type OrientationState = 'idle' | 'active' | 'unsupported' | 'denied'

export default function Qibla() {
  const { coords } = useLocation()
  const city = coords.city
  const [direction, setDirection] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const [heading, setHeading] = useState<number | null>(null)
  const [orientation, setOrientation] = useState<OrientationState>('idle')
  const alignedRef = useRef(false)

  // Fetch qibla direction
  useEffect(() => {
    let alive = true
    getQibla(coords)
      .then((r) => alive && setDirection(r.direction))
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [coords.lat, coords.lng])

  // Device orientation listener
  const startCompass = () => {
    haptic()
    const handler = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      let h: number | null = null
      if (typeof e.webkitCompassHeading === 'number') {
        h = e.webkitCompassHeading // iOS: clockwise from north
      } else if (e.alpha != null) {
        h = 360 - e.alpha // Android absolute
      }
      if (h != null) {
        setHeading(h)
        setOrientation('active')
      }
    }

    const anyEvent = window.DeviceOrientationEvent as any
    if (!anyEvent) {
      setOrientation('unsupported')
      return
    }
    if (typeof anyEvent.requestPermission === 'function') {
      anyEvent
        .requestPermission()
        .then((res: string) => {
          if (res === 'granted') {
            window.addEventListener('deviceorientation', handler, true)
          } else {
            setOrientation('denied')
          }
        })
        .catch(() => setOrientation('denied'))
    } else {
      window.addEventListener('deviceorientationabsolute', handler as EventListener, true)
      window.addEventListener('deviceorientation', handler as EventListener, true)
    }
  }

  // haptic nudge when aligned
  const rel = direction != null && heading != null ? ((direction - heading + 360) % 360) : null
  const isAligned = rel != null && (rel < 6 || rel > 354)
  useEffect(() => {
    if (isAligned && !alignedRef.current) {
      alignedRef.current = true
      haptic(40)
    } else if (!isAligned) {
      alignedRef.current = false
    }
  }, [isAligned])

  const roseRotation = heading != null ? -heading : 0
  const markerAngle = direction ?? 0

  return (
    <div className="px-5 pt-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </Link>
        <h1 className="text-xl font-bold text-ink">اتجاه القبلة</h1>
        <span className="h-10 w-10" />
      </div>

      <div className="mx-auto mt-2 flex items-center justify-center gap-1.5 text-[13px] text-mute">
        <MapPin size={14} className="text-clay" />
        {city || 'موقعك'}
      </div>

      {error && (
        <p className="mt-10 text-center text-[14px] text-mute">تعذّر تحديد اتجاه القبلة.</p>
      )}

      {!error && direction == null && (
        <div className="flex justify-center pt-24">
          <LoaderCircle size={28} className="animate-spin text-clay" />
        </div>
      )}

      {direction != null && (
        <>
          {/* Compass */}
          <div className="relative mx-auto mt-10 h-[290px] w-[290px]">
            {/* fixed top indicator */}
            <div className="absolute left-1/2 top-[-6px] z-20 -translate-x-1/2">
              <div className="h-0 w-0 border-x-8 border-t-[14px] border-x-transparent border-t-clay" />
            </div>

            {/* rotating rose */}
            <div
              className={[
                'absolute inset-0 rounded-full border-2 bg-paper shadow-soft transition-transform duration-150 ease-out',
                isAligned ? 'border-clay' : 'border-line',
              ].join(' ')}
              style={{ transform: `rotate(${roseRotation}deg)` }}
            >
              {/* cardinal letters */}
              {[
                { d: 0, t: 'ش' },
                { d: 90, t: 'ق' },
                { d: 180, t: 'ج' },
                { d: 270, t: 'غ' },
              ].map((c) => (
                <span
                  key={c.t}
                  className="absolute left-1/2 top-1/2 text-[13px] font-bold text-mute"
                  style={{
                    transform: `translate(-50%,-50%) rotate(${c.d}deg) translateY(-120px) rotate(${-c.d}deg)`,
                  }}
                >
                  {c.t}
                </span>
              ))}

              {/* qibla marker (Kaaba) */}
              <div
                className="absolute left-1/2 top-1/2"
                style={{
                  transform: `translate(-50%,-50%) rotate(${markerAngle}deg) translateY(-105px) rotate(${-markerAngle}deg)`,
                }}
              >
                <div
                  className={[
                    'flex h-12 w-12 items-center justify-center rounded-2xl shadow-md transition',
                    isAligned ? 'bg-clay/20 ring-2 ring-clay' : 'bg-transparent',
                  ].join(' ')}
                >
                  <Kaaba size={40} />
                </div>
              </div>

              {/* center */}
              <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-clay" />
            </div>
          </div>

          {/* Readout */}
          <div className="mt-8 text-center">
            <p className="text-[40px] font-bold leading-none text-ink">
              {toArabicDigits(Math.round(direction))}°
            </p>
            <p className="mt-1 text-[13px] text-mute">اتجاه القبلة عن الشمال</p>
          </div>

          {orientation === 'active' ? (
            <p
              className={[
                'mt-5 text-center text-[15px] font-semibold transition',
                isAligned ? 'text-clay' : 'text-mute',
              ].join(' ')}
            >
              {isAligned ? 'أنت تواجه القبلة الآن' : 'أدِر هاتفك حتى تتجه الكعبة للأعلى'}
            </p>
          ) : (
            <div className="mt-6 flex flex-col items-center gap-2">
              <button
                onClick={startCompass}
                className="flex items-center gap-2 rounded-full bg-gradient-to-b from-gold to-clay px-6 py-3 text-[15px] font-semibold text-paper shadow-md active:scale-95"
              >
                <Navigation size={17} />
                تفعيل البوصلة
              </button>
              {orientation === 'denied' && (
                <p className="text-[12px] text-mute">لم يُسمح باستخدام البوصلة.</p>
              )}
              {orientation === 'unsupported' && (
                <p className="px-8 text-center text-[12px] text-mute">
                  جهازك لا يدعم البوصلة. استعن بالزاوية أعلاه (عن الشمال).
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

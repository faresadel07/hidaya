import { cityName, t } from '../lib/i18n'
import { Compass, MapPin } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { askPermission, needsPermission, watchHeading, type Heading } from '../lib/compass'
import { num } from '../lib/format'
import { distanceKm, qiblaBearing } from '../lib/prayer'
import { buzz, settings } from '../lib/state'
import { useStore } from '../lib/store'
import type { Compass as Piece } from '../objects/compass'
import { Bar } from '../ui/bits'
import { CompassArt } from '../ui/drawings'
import { Object3 } from '../ui/Object3'
import { PlaceSheet } from '../ui/PlaceSheet'
import { useMood } from '../ui/mood'

const SIDES = [t('الشمال'), t('الشمال الشرقي'), t('الشرق'), t('الجنوب الشرقي'), t('الجنوب'), t('الجنوب الغربي'), t('الغرب'), t('الشمال الغربي')]

export default function Qibla() {
  useMood(null, 0.3)
  const { place, placeChosen } = useStore(settings)
  const bearing = qiblaBearing(place)
  const [on, setOn] = useState(() => !needsPermission())
  const [denied, setDenied] = useState(false)
  const [heading, setHeading] = useState<Heading | null>(null)
  const [silent, setSilent] = useState(false)
  const [picking, setPicking] = useState(false)
  // Unwrapped angle, so the dial never spins the long way round at north.
  const piece = useRef<Piece | null>(null)
  const total = useRef(0)

  useEffect(() => {
    if (!on) return
    const timer = window.setTimeout(() => setSilent(true), 2500)
    const stop = watchHeading(place.decl ?? 0, (h) => {
      window.clearTimeout(timer)
      setSilent(false)
      const delta = ((-h.value - total.current) % 360 + 540) % 360 - 180
      total.current += delta
      setHeading(h)
    })
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [on, place.decl])

  const off = heading ? (((bearing - heading.value) % 360) + 540) % 360 - 180 : null
  const facing = off !== null && Math.abs(off) < 4
  useEffect(() => {
    piece.current?.face(-total.current, facing)
  }, [heading, facing])
  useEffect(() => {
    if (facing) buzz([14, 40, 14])
  }, [facing])

  return (
    <div className="page">
      <Bar back="/"><button className="chip glass" onClick={() => setPicking(true)}><MapPin size={17} /> {placeChosen ? cityName(place.name) : t('اختر مدينتك')}</button></Bar>
      <h1 className="title">{t('القبلة')}</h1>
      <div className="compass" role="img" aria-label={t('القبلة على {0} درجة من الشمال', num(Math.round(bearing)))}>
        <Object3 name={String(bearing)} make={(k) => k.compass(bearing, [t('ش'), t('ق'), t('ج'), t('غ')])} drawing={<CompassArt bearing={bearing} />} onReady={(p) => { piece.current = p }} />
      </div>
      <div className="glass reading">
        <p className="num" role="status">
          {off === null ? t('{0}° من الشمال', num(Math.round(bearing))) : facing ? t('أنت باتجاه القبلة') : t('استدر {0} {1}°', off > 0 ? t('يمينا') : t('يسارا'), num(Math.round(Math.abs(off))))}
        </p>
        <p className="muted num">{off === null ? t('نحو {0}،', SIDES[Math.round(bearing / 45) % 8]) : ''} {num(Math.round(distanceKm(place.lat, place.lng, 21.4225, 39.8262)))}{t(' كم إلى الكعبة')}</p>
      </div>
      {!on && !denied && <button className="btn block" onClick={() => void askPermission().then((ok) => (ok ? setOn(true) : setDenied(true)))}><Compass size={20} />{t(' شغّل البوصلة')}</button>}
      {denied && <p className="error" role="alert">{t('لم يُسمح باستخدام البوصلة. يمكنك الاعتماد على الزاوية المكتوبة.')}</p>}
      {on && silent && <p className="muted" style={{ textAlign: 'center' }}>{t('لا توجد بوصلة في هذا الجهاز. افتح الصفحة من هاتفك، أو استعمل الزاوية المكتوبة.')}</p>}
      {heading?.accuracy != null && heading.accuracy > 20 && <p className="muted" style={{ textAlign: 'center' }}>{t('البوصلة غير دقيقة الآن. حرّك الهاتف على شكل الرقم ٨ وابتعد عن المعادن.')}</p>}
      {heading && place.decl === null && <p className="muted" style={{ textAlign: 'center' }}>{t('قد يختلف الاتجاه بضع درجات لأن انحراف البوصلة في موقعك غير معروف.')}</p>}
      <PlaceSheet open={picking} onClose={() => setPicking(false)} />
    </div>
  )
}

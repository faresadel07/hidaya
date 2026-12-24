import { cityName, t } from '../lib/i18n'
import { Compass, MapPin } from 'lucide-react'
import { motion, useSpring } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { askPermission, needsPermission, watchHeading, type Heading } from '../lib/compass'
import { num } from '../lib/format'
import { distanceKm, qiblaBearing } from '../lib/prayer'
import { buzz, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Bar } from '../ui/bits'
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
  const turn = useSpring(0, { stiffness: 130, damping: 22 })
  const total = useRef(0)

  useEffect(() => {
    if (!on) return
    const timer = window.setTimeout(() => setSilent(true), 2500)
    const stop = watchHeading(place.decl ?? 0, (h) => {
      window.clearTimeout(timer)
      setSilent(false)
      const delta = ((-h.value - total.current) % 360 + 540) % 360 - 180
      total.current += delta
      turn.set(total.current)
      setHeading(h)
    })
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [on, place.decl, turn])

  const off = heading ? (((bearing - heading.value) % 360) + 540) % 360 - 180 : null
  const facing = off !== null && Math.abs(off) < 4
  useEffect(() => {
    if (facing) buzz([14, 40, 14])
  }, [facing])

  return (
    <div className="page">
      <Bar back="/"><button className="chip glass" onClick={() => setPicking(true)}><MapPin size={17} /> {placeChosen ? cityName(place.name) : t('اختر مدينتك')}</button></Bar>
      <h1 className="title">{t('القبلة')}</h1>
      <div className="compass" role="img" aria-label={t('القبلة على {0} درجة من الشمال', num(Math.round(bearing)))}>
        <svg viewBox="-170 -170 340 340">
          <circle r="150" fill="rgb(12 22 52 / .4)" stroke="rgb(255 255 255 / .22)" />
          <motion.g style={{ rotate: turn, transformBox: 'view-box', transformOrigin: '50% 50%' }}>
            {Array.from({ length: 72 }, (_, i) => <line key={i} y1={-146} y2={i % 6 ? -139 : -132} stroke="#fff" strokeOpacity={i % 6 ? 0.35 : 0.8} strokeWidth={i % 6 ? 1 : 1.8} transform={`rotate(${i * 5})`} />)}
            {[t('ش'), t('ق'), t('ج'), t('غ')].map((side, i) => <text key={side} fill={i ? '#fff' : '#ff9d92'} fontSize="19" fontWeight="650" textAnchor="middle" dominantBaseline="central" transform={`rotate(${i * 90}) translate(0 -112) rotate(${-i * 90})`}>{side}</text>)}
            <g transform={`rotate(${bearing})`}>
              <path d="M0 0V-92" stroke={facing ? '#ffc56e' : '#fff'} strokeWidth="3" strokeLinecap="round" strokeOpacity=".7" />
              <g transform={`translate(0 -150) rotate(${-bearing})`}>
                <circle r="25" fill={facing ? '#ffc56e' : '#fff'} />
                <path d="M-11-9h22v19h-22z" fill="#14161c" /><path d="M-11-4.500h22v3h-22z" fill="#d9a441" /><path d="M2 2h5v8H2z" fill="#d9a441" />
              </g>
            </g>
          </motion.g>
          <circle r="6" fill="#fff" />
          {heading && <path d="M0-168l8-14h-16z" fill={facing ? '#ffc56e' : '#fff'} />}
        </svg>
      </div>
      <div style={{ textAlign: 'center', minHeight: 92 }}>
        <p className="num" style={{ fontSize: '1.7rem', fontWeight: 600 }} role="status">
          {off === null ? t('{0}° من الشمال', num(Math.round(bearing))) : facing ? t('أنت باتجاه القبلة') : t('استدر {0} {1}°', off > 0 ? t('يمينا') : t('يسارا'), num(Math.round(Math.abs(off))))}
        </p>
        <p className="lead">{off === null ? t('نحو {0}', SIDES[Math.round(bearing / 45) % 8]) : ''} {num(Math.round(distanceKm(place.lat, place.lng, 21.4225, 39.8262)))}{t(' كم إلى الكعبة')}</p>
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

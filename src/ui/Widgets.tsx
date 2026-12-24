import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { BookMarked } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EN, t } from '../lib/i18n'
import { num } from '../lib/format'
import { hijri, HIJRI_MONTHS } from '../lib/hijri'
import { qiblaBearing } from '../lib/prayer'
import { favourites, settings, tasbih } from '../lib/state'
import { useStore } from '../lib/store'
import type { Leaf } from '../objects/paper'
import { Chevron } from './bits'
import { BeadsArt, BookArt, CompassArt } from './drawings'
import { Object3 } from './Object3'
import { objects } from './kit'

const SIDES = [t('ش'), t('ق'), t('ج'), t('غ')]
const BOOK_FONT = EN ? 'Georgia, serif' : 'Hafs'

function Widget({ to, name, tones, children, detail }: { to: string; name: string; tones: [string, string, string]; children: ReactNode; detail: string }) {
  return (
    <Link to={to} className="widget" style={{ '--w1': tones[0], '--w2': tones[1], '--w3': tones[2] } as CSSProperties}>
      {children}
      <span className="words"><b>{name}</b><span className="num">{detail}</span></span>
    </Link>
  )
}

/** The four tools as real things on the table: each one already shows what is inside it. */
export function Widgets({ now }: { now: Date }) {
  const { place, hijriShift } = useStore(settings)
  const { stone, total } = useStore(tasbih)
  const saved = useStore(favourites).length
  const bearing = qiblaBearing(place)
  const leaf = (at: Date): Leaf => {
    const h = hijri(at, place.tz, hijriShift)
    return { month: t(HIJRI_MONTHS[h.month - 1]), day: num(h.day), year: num(h.year) }
  }
  const today = leaf(now)
  // The pieces lean with the page as it scrolls, like things on a tray.
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    const screen = box.current?.closest('.screen')
    if (!screen) return
    let still = 0
    let was = screen.scrollTop
    let lean: ((x: number, y: number) => void) | null = null
    const roll = () => {
      const by = screen.scrollTop - was
      was = screen.scrollTop
      if (!lean) {
        void objects().then((k) => (lean = k.lookTo), () => {})
        return
      }
      lean(Math.max(-0.5, Math.min(0.5, by / 40)), Math.max(-0.9, Math.min(0.9, by / 22)))
      window.clearTimeout(still)
      still = window.setTimeout(() => lean?.(0, 0), 90)
    }
    screen.addEventListener('scroll', roll, { passive: true })
    return () => {
      window.clearTimeout(still)
      screen.removeEventListener('scroll', roll)
    }
  }, [])
  return (
    <nav className="widgets" ref={box} aria-label={t('أدوات')}>
      <Widget to="/tasbih" name={t('المسبحة')} detail={total ? t('سبّحت {0}', num(total)) : t('سبّح بلمسة')} tones={['#54483c', '#2a231d', '#120e0b']}>
        <Object3 calm className="near" name={stone} make={(k) => k.beads(stone, true)} drawing={<BeadsArt stone={stone} near />} />
      </Widget>
      <Widget to="/qibla" name={t('القبلة')} detail={t('{0} درجة من الشمال', num(Math.round(bearing)))} tones={['#2f8d84', '#0f4f52', '#04222b']}>
        <Object3 calm name={String(bearing)} make={(k) => k.compass(bearing, SIDES)} drawing={<CompassArt bearing={bearing} />} />
      </Widget>
      <Widget to="/calendar" name={t('التقويم')} detail={t('المناسبات والأيام البيض')} tones={['#7d9be6', '#3d59b0', '#17235c']}>
        <Object3 calm name={today.day + today.month} make={(k) => k.calendar(today, leaf(new Date(now.getTime() - 86_400_000)))} drawing={<span className="leaflet"><i>{today.month}</i><b className="num">{today.day}</b></span>} />
      </Widget>
      <Widget to="/hadith" name={t('الحديث')} detail={t('مع شرحه وفوائده')} tones={['#d9b98a', '#8d6238', '#3d2410']}>
        <Object3 calm name="hadith" make={(k) => k.book({ title: t('الحديث'), leather: '#5a1420', font: BOOK_FONT })} drawing={<BookArt />} />
      </Widget>
      <Link to="/saved" className="glass row saved-row"><i><BookMarked size={20} aria-hidden /></i><span className="grow"><b>{t('محفوظاتك')}</b></span><span className="end num">{saved > 0 && num(saved)}<Chevron /></span></Link>
    </nav>
  )
}

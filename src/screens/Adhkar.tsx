import { t } from '../lib/i18n'
import { BedDouble, HandHeart, Moon, Sunrise } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dayIn } from '../../shared/streak'
import { num } from '../lib/format'
import { loadAdhkar } from '../lib/quran'
import { doneCount, progress, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Chevron, Ring } from '../ui/bits'
import { Mosque } from '../ui/icons'
import { useData, useNow } from '../ui/hooks'
import { useMood } from '../ui/mood'

const ICONS = { morning: Sunrise, evening: Moon, prayer: Mosque, sleep: BedDouble, duas: HandHeart } as const

export default function Adhkar() {
  useMood(null, 0.18)
  const { place } = useStore(settings)
  const day = dayIn(place.tz, useNow(60_000))
  const done = useStore(progress)
  const sets = useData('adhkar', loadAdhkar)
  return (
    <div className="page">
      <h1 className="title">{t('الأذكار')}</h1>
      <p className="lead">{t('من القرآن الكريم والسنة، ومع كل ذكر مصدره ودرجته.')}</p>
      {sets.error && <div className="glass empty"><p>{t('تعذّر تحميل الأذكار.')}</p><button className="btn small" onClick={sets.retry}>{t('إعادة المحاولة')}</button></div>}
      <div className="stack" style={{ marginTop: 6 }}>
        {sets.data?.map((s) => {
          const Icon = ICONS[s.id as keyof typeof ICONS] ?? HandHeart
          const n = s.items.filter((i) => doneCount(done, day, s.id, i.id) >= i.repeat).length
          return (
            <Link key={s.id} to={`/adhkar/${s.id}`} className="glass row" style={{ minHeight: 88 }}>
              <Ring value={s.id === 'duas' ? 0 : n / s.items.length} size={54} width={4.5} color="var(--amber)"><Icon size={23} aria-hidden /></Ring>
              <span className="grow">
                <b style={{ fontSize: '1.12rem' }}>{s.title}</b>
                <span>{s.id !== 'duas' && n === s.items.length ? t('أتممتها اليوم') : s.id !== 'duas' && n ? t('{0} من {1}', num(n), num(s.items.length)) : s.hint}</span>
              </span>
              <Chevron />
            </Link>
          )
        })}
      </div>
      <Link to="/tasbih" className="glass row" style={{ minHeight: 72, marginTop: 4 }}>
        <span className="grow"><b>{t('المسبحة')}</b><span>{t('تسبيح حر بعدّاد')}</span></span>
        <Chevron />
      </Link>
    </div>
  )
}

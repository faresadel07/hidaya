import { EN, t } from '../lib/i18n'
import { Heart, Send } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { dayIn } from '../../shared/streak'
import { hadithUrl, loadHadith, type Hadith } from '../lib/quran'
import { favourites, settings, toggleFavourite } from '../lib/state'
import { useStore } from '../lib/store'
import { Bar, Chevron } from '../ui/bits'
import { openGift } from '../ui/give'
import { useData, useNow } from '../ui/hooks'
import { useMood } from '../ui/mood'

function One({ h }: { h: Hadith }) {
  const ref = `h:${h.id}`
  const liked = useStore(favourites).includes(ref)
  return (
    <div className="page">
      <Bar back="/hadith">
        <button className="round glass" onClick={() => toggleFavourite(ref)} aria-pressed={liked} aria-label={t('حفظ في محفوظاتك')}><Heart size={20} fill={liked ? 'currentColor' : 'none'} /></button>
        <button className="round glass" onClick={() => openGift(ref)} aria-label={t('إرسال الحديث')}><Send size={19} className="flip" /></button>
      </Bar>
      <h1 className="sr">{h.title}</h1>
      <p className="dhikr" lang="ar" dir="rtl" style={{ fontSize: '1.42rem', padding: '10px 4px' }}>{h.arabic ?? h.text}</p>
      {h.arabic && <p className="english" lang="en">{h.text}</p>}
      <p style={{ fontWeight: 600 }}>{t('{0}، {1}', h.takhrij, h.grade)}</p>
      <h2 className="section">{t('الشرح')}</h2>
      <div className="glass card prose"><p>{h.explain}</p></div>
      {h.benefits.length > 0 && (
        <>
          <h2 className="section">{t('من فوائده')}</h2>
          <ul className="glass card prose">{h.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
        </>
      )}
      <a className="btn soft block" href={hadithUrl(h.id)} target="_blank" rel="noreferrer">{t('المصدر: موسوعة الأحاديث النبوية')}</a>
    </div>
  )
}

export default function HadithScreen() {
  useMood(null, 0.36)
  const { id } = useParams()
  const { place } = useStore(settings)
  const day = dayIn(place.tz, useNow(60_000))
  const { data, error, retry } = useData('hadith', loadHadith)
  if (error) return <div className="page"><Bar back="/" /><div className="glass empty"><p>{t('تعذّر تحميل الأحاديث.')}</p><button className="btn small" onClick={retry}>{t('إعادة المحاولة')}</button></div></div>
  if (!data) return null
  if (id !== undefined) {
    const h = data.find((x) => String(x.id) === id)
    return h ? <One h={h} /> : <Navigate to="/hadith" replace />
  }
  // Without the English edition at hand, the Arabic list is shown whole.
  const translated = data.filter((h) => h.arabic)
  const list = translated.length ? translated : data
  const today = list[Math.floor(Date.parse(day) / 86_400_000) % list.length]
  return (
    <div className="page">
      <Bar back="/" />
      <h1 className="title">{t('الحديث')}</h1>
      <Link to={`/hadith/${today.id}`} className="glass card" style={{ display: 'grid', gap: 10 }}>
        <span className="kicker">{t('حديث اليوم')}</span>
        <p className={EN ? undefined : 'dhikr'} style={{ fontSize: '1.22rem' }}>{today.title}</p>
        <span className="muted">{t('{0}، {1}', today.takhrij, today.grade)}</span>
      </Link>
      <h2 className="section">{t('من الصحيحين')}</h2>
      <ul className="glass list">
        {list.map((h) => (
          <li key={h.id}><Link className="row" to={`/hadith/${h.id}`}><span className="grow"><b style={{ fontWeight: 500, lineHeight: 1.75 }}>{h.title}</b><span>{h.takhrij}</span></span><Chevron /></Link></li>
        ))}
      </ul>
    </div>
  )
}

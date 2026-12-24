import { t } from '../lib/i18n'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { days, num, shortDate, weekday } from '../lib/format'
import { civilNoon, hijri, hijriMonth, hijriText, HIJRI_MONTHS, isWhiteDay, nextOccasions, OCCASIONS } from '../lib/hijri'
import { settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Bar } from '../ui/bits'
import { useNow } from '../ui/hooks'
import { useMood } from '../ui/mood'

const DAY = 86_400_000
export default function Calendar() {
  useMood(null, 0.26)
  const { place, hijriShift } = useStore(settings)
  const today = civilNoon(useNow(60_000), place.tz)
  const [anchor, setAnchor] = useState<Date | null>(null)
  const month = hijriMonth(anchor ?? today, hijriShift)
  const { month: m, year } = month[0].hijri
  const move = (by: 1 | -1) => setAnchor(new Date(by > 0 ? month[month.length - 1].date.getTime() + DAY : month[0].date.getTime() - DAY))
  const now = hijri(today, 'UTC', hijriShift)
  return (
    <div className="page">
      <Bar back="/">{anchor && <button className="chip glass" onClick={() => setAnchor(null)}>{t('اليوم')}</button>}</Bar>
      <h1 className="title">{hijriText(now)}</h1>
      <p className="lead">{weekday(today, 'UTC')} {shortDate(today, 'UTC')}</p>
      <div className="glass" style={{ padding: '10px 12px 16px' }}>
        <div className="bar">
          <button className="round" onClick={() => move(-1)} aria-label={t('الشهر السابق')}><ChevronRight size={22} /></button>
          <b aria-live="polite">{t(HIJRI_MONTHS[m - 1])} {num(year)}</b>
          <button className="round" onClick={() => move(1)} aria-label={t('الشهر التالي')}><ChevronLeft size={22} /></button>
        </div>
        <div className="week">
          {[t('أحد'), t('اثنين'), t('ثلاثاء'), t('أربعاء'), t('خميس'), t('جمعة'), t('سبت')].map((d) => <span key={d}>{d}</span>)}
          {month.map((d, i) => {
            const event = OCCASIONS.find((o) => o.month === m && o.day === d.hijri.day)
            return (
              <div key={d.date.getTime()} style={i ? undefined : { gridColumnStart: d.date.getUTCDay() + 1 }} aria-current={d.date.getTime() === today.getTime() ? 'date' : undefined} title={event?.name}>
                <span className="num" style={{ all: 'unset', fontSize: '1.05rem' }}>{num(d.hijri.day)}</span>
                <small className="num">{shortDate(d.date, 'UTC')}</small>
                {(event || isWhiteDay(d.hijri)) && <i style={event ? undefined : { background: 'currentColor', opacity: 0.7 }} />}
              </div>
            )
          })}
        </div>
        <p className="muted" style={{ marginTop: 12, textAlign: 'center' }}>{t('النقطة البيضاء للأيام البيض، والذهبية لمناسبة.')}</p>
      </div>
      <h2 className="section">{t('القادم')}</h2>
      <ul className="glass list">
        {nextOccasions(today, hijriShift, 6).map((o) => (
          <li key={o.name + o.date.getTime()}>
            <div className="row"><span className="grow"><b>{t(o.name)}</b><span>{weekday(o.date, 'UTC')} {shortDate(o.date, 'UTC')}</span></span><span className="end">{o.inDays ? t('بعد {0}', o.inDays === 2 ? t('يومين') : days(o.inDays)) : t('اليوم')}</span></div>
          </li>
        ))}
      </ul>
      <p className="muted">{t('التقويم على أم القرى، وثبوت رمضان والعيدين برؤية الهلال في بلدك. يمكنك ضبط الفرق من الإعدادات.')}</p>
    </div>
  )
}

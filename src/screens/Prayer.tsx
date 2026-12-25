import { cityName, t } from '../lib/i18n'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, MapPin, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { clock, clockText, countdown, num, shortDate, weekday } from '../lib/format'
import { civilNoon, hijri, hijriText } from '../lib/hijri'
import { tell } from '../lib/island'
import { defaultMethod, KEYS, MAX_TUNE, METHODS, PRAYER_NAMES, prayerCalendar, prayerState, timesOn, type MethodKey, type PrayerKey } from '../lib/prayer'
import { shareFile } from '../lib/share'
import { change, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Bar, Chevron, Toggle } from '../ui/bits'
import { useNow } from '../ui/hooks'
import { PlaceSheet } from '../ui/PlaceSheet'
import { Sheet } from '../ui/Sheet'
import { useMood } from '../ui/mood'

export default function Prayer() {
  useMood(null, 0.2)
  const now = useNow(1000)
  const s = useStore(settings)
  const [shift, setShift] = useState(0)
  const [picking, setPicking] = useState(false)
  const [methods, setMethods] = useState(false)
  const [tuning, setTuning] = useState(false)
  const tuned = KEYS.some((k) => s.tune[k])
  const nudge = (k: PrayerKey, by: number) => {
    const n = Math.min(MAX_TUNE, Math.max(-MAX_TUNE, (s.tune[k] ?? 0) + by))
    const { [k]: _, ...others } = s.tune
    change({ tune: n ? { ...others, [k]: n } : others })
  }
  const { next } = prayerState(now, s.place, s)
  const day = new Date(civilNoon(now, s.place.tz).getTime() + shift * 86_400_000)
  const times = timesOn(day, s.place, s)
  const method = s.method ?? defaultMethod(s.place.country)
  const save = async () => {
    const blob = new Blob([prayerCalendar(civilNoon(now, s.place.tz), 30, s.place, s)], { type: 'text/calendar' })
    const r = await shareFile(blob, 'hidaya-prayer.ics')
    if (r === 'saved') tell({ icon: <Check size={22} color="var(--good)" />, title: t('حُفظ ملف التقويم'), detail: t('افتحه لإضافة ٣٠ يوما من الصلوات') })
  }
  return (
    <div className="page">
      <Bar back="/"><button className="chip glass" onClick={() => setPicking(true)}><MapPin size={17} /> {s.placeChosen ? cityName(s.place.name) : t('اختر مدينتك')}</button></Bar>
      <h1 className="title">{t('مواقيت الصلاة')}</h1>
      <p className="lead num">{t('{0} بعد {1}', t(PRAYER_NAMES[next.key]), countdown(next.at.getTime() - now.getTime()))}</p>
      <div className="glass" style={{ paddingBlock: 8 }}>
        <div className="bar" style={{ paddingInline: 8 }}>
          <button className="round" onClick={() => setShift(shift - 1)} aria-label={t('اليوم السابق')}><ChevronRight size={22} /></button>
          <button onClick={() => setShift(0)} style={{ textAlign: 'center' }}>
            <b style={{ display: 'block' }}>{shift === 0 ? t('اليوم') : weekday(day, 'UTC')} {shortDate(day, 'UTC')}</b>
            <span className="muted">{hijriText(hijri(day, 'UTC', s.hijriShift))}</span>
          </button>
          <button className="round" onClick={() => setShift(shift + 1)} aria-label={t('اليوم التالي')}><ChevronLeft size={22} /></button>
        </div>
        <ul>
          {KEYS.map((k) => {
            const c = clock(times[k], s.place.tz)
            const on = next.at.getTime() === times[k].getTime()
            return (
              <li key={k}>
                <div className="row" aria-current={on || undefined} style={on ? { background: 'var(--lit)' } : undefined}>
                  <span className="grow"><b style={{ fontWeight: k === 'sunrise' ? 450 : 600, opacity: k === 'sunrise' ? 0.8 : 1 }}>{t(PRAYER_NAMES[k])}</b></span>
                  <span className="num" style={{ fontSize: '1.15rem', fontWeight: 600 }}>{c.time} <small style={{ fontWeight: 500 }}>{c.half}</small></span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <button className="glass row" onClick={() => void save()} style={{ minHeight: 72 }}>
        <CalendarPlus size={24} aria-hidden />
        <span className="grow"><b>{t('تنبيهات تعمل والتطبيق مغلق')}</b><span>{t('أضف صلوات ٣٠ يوما إلى تقويم هاتفك مع تنبيه لكل صلاة')}</span></span>
      </button>
      <div className="glass list">
        <button className="row" onClick={() => setMethods(true)}><span className="grow"><b>{t('طريقة الحساب')}</b><span>{t(METHODS[method].name)}</span></span><Chevron /></button>
        <Toggle label={t('العصر على المذهب الحنفي')} on={s.hanafi} onChange={(v) => change({ hanafi: v })} />
        <button className="row" onClick={() => setTuning(true)}><span className="grow"><b>{t('ضبط المواقيت بالدقائق')}</b><span>{tuned ? t('مضبوطة على ما اخترت') : t('لتوافق أذان مسجدك')}</span></span><Chevron /></button>
      </div>
      <p className="muted">{t('المواقيت محسوبة فلكيا على جهازك. إن اختلفت دقيقة أو اثنتين عن أذان مسجدك فالمعتمد أذان بلدك.')}</p>
      <Sheet open={tuning} onClose={() => setTuning(false)} title={t('ضبط المواقيت بالدقائق')}>
        <p className="muted">{t('قدّم الوقت أو أخّره حتى يوافق أذان مسجدك. يسري على التطبيق كله وعلى التقويم.')}</p>
        <ul className="list">
          {KEYS.map((k) => {
            const n = s.tune[k] ?? 0
            return (
              <li key={k} className="row">
                <span className="grow"><b>{t(PRAYER_NAMES[k])}</b><span className="num">{clockText(times[k], s.place.tz)}</span></span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button className="round" style={{ background: 'var(--fill)' }} disabled={n <= -MAX_TUNE} onClick={() => nudge(k, -1)} aria-label={t('{0}: دقيقة أبكر', t(PRAYER_NAMES[k]))}><Minus size={18} /></button>
                  <span className="num" dir="ltr" aria-live="polite" style={{ minWidth: 38, textAlign: 'center', fontWeight: 600 }}>{n > 0 ? '+' : n < 0 ? '−' : ''}{num(Math.abs(n))}</span>
                  <button className="round" style={{ background: 'var(--fill)' }} disabled={n >= MAX_TUNE} onClick={() => nudge(k, 1)} aria-label={t('{0}: دقيقة أبعد', t(PRAYER_NAMES[k]))}><Plus size={18} /></button>
                </span>
              </li>
            )
          })}
        </ul>
        {tuned && <button className="btn soft block" onClick={() => change({ tune: {} })}>{t('إلغاء الضبط')}</button>}
      </Sheet>
      <PlaceSheet open={picking} onClose={() => setPicking(false)} />
      <Sheet open={methods} onClose={() => setMethods(false)} title={t('طريقة الحساب')}>
        <ul className="list" role="radiogroup" aria-label={t('طريقة الحساب')}>
          <li>
            <button className="row" role="radio" aria-checked={s.method === null} onClick={() => { change({ method: null }); setMethods(false) }}>
              <span className="grow"><b>{t('تلقائي حسب البلد')}</b><span>{t(METHODS[defaultMethod(s.place.country)].name)}</span></span>{s.method === null && <Check size={20} />}
            </button>
          </li>
          {(Object.keys(METHODS) as MethodKey[]).map((k) => (
            <li key={k}><button className="row" role="radio" aria-checked={s.method === k} onClick={() => { change({ method: k }); setMethods(false) }}><span className="grow"><b>{t(METHODS[k].name)}</b></span>{s.method === k && <Check size={20} />}</button></li>
          ))}
        </ul>
        <p className="muted">{t('زاوية الفجر والعشاء تختلف بين الهيئات، فاختر ما يعتمده بلدك. {0} طرق متاحة.', num(Object.keys(METHODS).length))}</p>
      </Sheet>
    </div>
  )
}

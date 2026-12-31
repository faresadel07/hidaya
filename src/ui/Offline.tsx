import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { num } from '../lib/format'
import { t } from '../lib/i18n'
import { canKeepOffline, countOffline, dropOffline, offline, startOffline, stopOffline } from '../lib/offline'
import { change, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Chevron } from './bits'
import { Sheet } from './Sheet'

/** The whole mushaf on the phone, for the plane, the mosque and wherever there is no connection. */
export function OfflineRow() {
  const o = useStore(offline)
  const { tajweed } = useStore(settings)
  const [open, setOpen] = useState(false)
  useEffect(() => void countOffline(), [])
  if (!canKeepOffline()) return null
  const share = Math.floor((o.done / o.total) * 100)
  const part = t('{0}٪', num(share))
  const line = {
    unknown: '',
    idle: o.done > o.total / 10 ? t('{0} على هاتفك', part) : t('نزّله مرة واحدة واقرأ في أي مكان'),
    busy: t('يُنزَّل الآن، {0}', part),
    done: t('كله على هاتفك'),
    net: t('توقف عند {0}، ويكمل حين يعود الاتصال', part),
    full: t('لا تكفي المساحة على هاتفك'),
  }[o.state]
  return (
    <>
      <button className="row" onClick={() => setOpen(true)}>
        <span className="grow"><b>{t('المصحف بلا إنترنت')}</b><span>{line}</span></span>
        {o.state === 'done' ? <Check size={20} color="var(--good)" aria-hidden /> : <Chevron />}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('المصحف بلا إنترنت')}>
        <p>{t('الأذكار والتفسير والبحث تعمل دائما بلا اتصال. وصفحات المصحف المطبوع تُنزَّل وحدها في التطبيق المثبّت. التلاوة الصوتية وحدها تحتاج إلى الإنترنت.')}</p>
        <div className="meter" role="progressbar" aria-label={t('التنزيل')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={share}><i style={{ transform: `scaleX(${o.done / o.total})` }} /></div>
        <p className="muted num" role="status">{line}</p>
        {o.state === 'busy' ? (
          <button className="btn soft block" onClick={() => { change({ keepPages: false }); stopOffline() }}>{t('إيقاف')}</button>
        ) : o.state === 'done' ? (
          <button className="btn soft block" onClick={() => { change({ keepPages: false }); void dropOffline() }}>{t('احذف الصفحات من هاتفي')}</button>
        ) : (
          <button className="btn block" onClick={() => { change({ keepPages: true }); void startOffline() }}>{o.done > o.total / 10 ? t('أكمل التنزيل') : t('نزّل المصحف كاملا')}</button>
        )}
        {o.state !== 'done' && <p className="muted">{t('الحجم نحو {0} ميغابايت. أبقِ التطبيق مفتوحا حتى ينتهي، وإن خرجت أكمل من حيث توقف.', num(tajweed ? 45 : 85))}</p>}
      </Sheet>
    </>
  )
}

import { t } from '../lib/i18n'
import { Link } from 'react-router-dom'
import { resolve } from '../lib/content'
import { Lantern } from './bits'
import { useData } from './hooks'

/** Draws whatever a reference points at, always from the verified local copy. */
export function RefCard({ value }: { value: string }) {
  const { data, error, retry } = useData(value, () => resolve(value))
  if (error) return <button className="glass card muted" onClick={retry}>{t('تعذّر العرض، اضغط للمحاولة')}</button>
  if (!data) return <div className="glass card" style={{ minHeight: 120, minWidth: 220 }} />
  const to = data.ayah ? `${data.to}?ayah=${data.ayah}` : data.to
  const long = data.text.length > 420
  return (
    <Link className="glass card" to={to} style={{ display: 'grid', gap: 10 }}>
      {data.kind === 'set' ? (
        <span style={{ display: 'flex', alignItems: 'center', gap: 16, paddingInlineEnd: 12 }}>
          <Lantern lit size={30} />
          <span>
            <b style={{ display: 'block', fontSize: '1.1rem' }}>{data.label}</b>
            <span className="muted">{t('افتحها واقرأها الآن')}</span>
          </span>
        </span>
      ) : (
        <>
          <p lang="ar" dir="rtl" className={data.quran ? 'ayah' : 'dhikr'} style={{ fontSize: data.quran ? '1.5rem' : '1.2rem', textAlign: 'center', ...(long && { display: '-webkit-box', WebkitLineClamp: 7, WebkitBoxOrient: 'vertical', overflow: 'hidden' }) }}>{data.text}</p>
          {data.english && !long && <p className="english" lang="en" style={{ textAlign: 'center', fontSize: '.95rem' }}>{data.english}</p>}
          <p className="muted" style={{ textAlign: 'center' }}>{data.label}{data.source ? t('، {0}', data.source) : ''}</p>
        </>
      )}
    </Link>
  )
}

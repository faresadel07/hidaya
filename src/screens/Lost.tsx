import { t } from '../lib/i18n'
import { Link } from 'react-router-dom'
import { useMood } from '../ui/mood'

export default function Lost() {
  useMood(null, 0.3)
  return (
    <div className="page" style={{ justifyContent: 'center' }}>
      <div className="glass empty"><p>{t('هذه الصفحة غير موجودة.')}</p><Link className="btn" to="/">{t('إلى البداية')}</Link></div>
    </div>
  )
}

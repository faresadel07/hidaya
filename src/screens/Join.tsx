import { t } from '../lib/i18n'
import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { tell } from '../lib/island'
import { account, explain, join, lookInvite } from '../lib/social'
import { useStore } from '../lib/store'
import { Avatar } from '../ui/bits'
import { useData } from '../ui/hooks'
import { useMood } from '../ui/mood'
import { pending } from '../ui/invite'
import { Welcome } from '../ui/Welcome'

export default function Join() {
  useMood(null, 0.24)
  const { code = '' } = useParams()
  const signed = useStore(account)
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { data: host, error: missing, retry } = useData(`invite:${code}`, () => lookInvite(code))
  // Someone who just made an account from this link has already said yes.
  const agreed = useRef(pending.get() === code && !!signed)
  useEffect(() => {
    if (!signed) pending.set(code)
  }, [signed, code])

  const accept = async () => {
    setBusy(true)
    setError('')
    try {
      await join(code)
      pending.set(null)
      tell({ icon: <Check size={22} color="var(--good)" strokeWidth={3} />, title: host ? t('صرت في صحبة {0}', host.name) : t('انضممت إلى الصحبة') })
      navigate('/friends', { replace: true })
    } catch (e) {
      setError(explain(e))
      setBusy(false)
    }
  }
  const run = useRef(accept)
  useEffect(() => {
    run.current = accept
  })
  useEffect(() => {
    if (!host || !signed || (!agreed.current && pending.get() !== code)) return
    agreed.current = false
    pending.set(null)
    void run.current()
  }, [host, signed, code])

  if (missing)
    return (
      <div className="page" style={{ justifyContent: 'center' }}>
        <div className="glass empty">
          <p>{t('لم نجد هذه الدعوة. ربما تغيّر الرابط، أو لا يوجد اتصال.')}</p>
          <button className="btn" onClick={retry}>{t('إعادة المحاولة')}</button>
          <button className="btn soft" onClick={() => { pending.set(null); navigate('/friends', { replace: true }) }}>{t('إلى الصحبة')}</button>
        </div>
      </div>
    )
  if (!host) return null
  if (!signed) return <Welcome host={host.name} />
  return (
    <div className="page" style={{ justifyContent: 'center' }}>
      <div className="glass empty">
        <Avatar name={host.name} hue={host.hue} size={84} />
        <h1 style={{ fontSize: '1.5rem', color: 'var(--ink)' }}>{t('دعوة من {0}', host.name)}</h1>
        <p>{t('ستتبادلان الآيات والأذكار، وتبدأ سلسلة أيامكما.')}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn amber" disabled={busy} onClick={() => void accept()}>{busy ? t('لحظة') : t('انضم')}</button>
        <button className="btn soft small" onClick={() => navigate('/friends', { replace: true })}>{t('ليس الآن')}</button>
      </div>
    </div>
  )
}

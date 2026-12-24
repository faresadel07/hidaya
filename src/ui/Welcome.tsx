import { t } from '../lib/i18n'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { explain, recover, register } from '../lib/social'
import { Lantern } from './bits'
import { pending } from './invite'

export function Welcome({ host }: { host?: string }) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [old, setOld] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await (old ? recover(code) : register(name))
      const invite = pending.get()
      if (invite) navigate(`/join/${invite}`, { replace: true })
    } catch (e) {
      setError(explain(e))
      setBusy(false)
    }
  }
  return (
    <div className="page" style={{ justifyContent: 'center' }}>
      <div className="lantern-big" style={{ gap: 14 }}>
        <Lantern lit size={92} />
        <h1 className="title" style={{ marginTop: 28 }}>{host ? t('دعوة من {0}', host) : t('صحبة على خير')}</h1>
      </div>
      <form className="glass card stack" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <p style={{ textAlign: 'center', lineHeight: 1.75 }}>{t('آية أو ذكر كل يوم بينك وبين صاحبك. ما دمتما ترسلان يبقى فانوسكما مضاء، وتكبر سلسلة أيامكما.')}</p>
        {old ? (
          <input key="code" className="field" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('رمز الاستعادة')} aria-label={t('رمز الاستعادة')} autoComplete="off" autoCapitalize="none" spellCheck={false} />
        ) : (
          <input key="name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder={t('اسمك كما يعرفك أصحابك')} aria-label={t('اسمك')} autoComplete="given-name" />
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn amber block" disabled={busy || !(old ? code : name).trim()}>{busy ? t('لحظة') : old ? t('استعد حسابي') : t('ابدأ')}</button>
        <button type="button" className="btn soft block small" onClick={() => { setOld(!old); setError('') }}>{old ? t('حساب جديد') : t('لدي حساب من جهاز آخر')}</button>
        <p className="muted" style={{ textAlign: 'center' }}>{t('بلا رقم هاتف ولا بريد ولا كلمة سر.')}</p>
      </form>
    </div>
  )
}

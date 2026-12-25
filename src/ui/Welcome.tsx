import { t } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { explain, signIn, signInNote } from '../lib/social'
import { useStore } from '../lib/store'
import { Lantern } from './bits'
import { pending } from './invite'

/** Google refuses to sign people in inside the browsers of these apps. */
const INSIDE = /Instagram|FBAN|FBAV|FB_IAB|Snapchat|TikTok|musical_ly|BytedanceWebview|Line\//i

const G = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)

export function Welcome({ host }: { host?: string }) {
  const note = useStore(signInNote)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Coming back from Google with the back gesture shows this very page again, still waiting.
  useEffect(() => {
    const again = () => setBusy(false)
    window.addEventListener('pageshow', again)
    return () => window.removeEventListener('pageshow', again)
  }, [])
  const start = () => {
    setError('')
    signInNote.set(null)
    try {
      const code = pending.get()
      signIn(code ? `/join/${code}` : '/friends')
      setBusy(true)
    } catch (e) {
      setError(explain(e))
    }
  }
  const said = error || (note === 'failed' ? t('لم يكتمل الدخول، حاول مرة أخرى') : note === 'cancelled' ? t('أُلغي الدخول') : '')
  return (
    <div className="page" style={{ justifyContent: 'center' }}>
      <div className="lantern-big" style={{ gap: 14 }}>
        <Lantern lit size={92} />
        <h1 className="title" style={{ marginTop: 28 }}>{host ? t('دعوة من {0}', host) : t('صحبة على خير')}</h1>
      </div>
      <div className="glass card stack" style={{ marginTop: 10 }}>
        <p style={{ textAlign: 'center', lineHeight: 1.75 }}>{t('آية أو ذكر كل يوم بينك وبين صاحبك. ما دمتما ترسلان يبقى فانوسكما مضاء، وتكبر سلسلة أيامكما.')}</p>
        {said && <p className="error" role="alert" style={{ textAlign: 'center' }}>{said}</p>}
        {INSIDE.test(navigator.userAgent) && <p className="error" style={{ textAlign: 'center' }}>{t('افتح هداية في سفاري أو كروم لتتمكن من الدخول.')}</p>}
        <button className="btn google block" disabled={busy} onClick={start}><G />{busy ? t('لحظة') : t('الدخول بحساب Google')}</button>
        <p className="muted" style={{ textAlign: 'center' }}>{t('نستعمل اسمك وبريدك للدخول فقط. يرى أصحابك اسمك، ولا يرون بريدك.')}</p>
      </div>
    </div>
  )
}

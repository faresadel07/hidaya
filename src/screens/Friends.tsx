import { t } from '../lib/i18n'
import { Bell, CloudOff, Link2, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Friend } from '../../shared/api'
import { days, num } from '../lib/format'
import { tell } from '../lib/island'
import { account, enablePush, explain, inviteLink, pushOn, pushSupported, social } from '../lib/social'
import { useStore } from '../lib/store'
import { Avatar, Lantern } from '../ui/bits'
import { byNeed } from '../ui/give'
import { isApple, standalone } from '../ui/hooks'
import { useMood } from '../ui/mood'
import { invite } from '../ui/invite'
import { Welcome } from '../ui/Welcome'

const status = (f: Friend) => {
  const { mine, theirs, atRisk } = f.streak
  if (mine && theirs) return t('اكتمل يومكما')
  if (mine) return t('أرسلت، وننتظر الرد')
  if (theirs) return t('وصلتك هدية، دورك الآن')
  return atRisk ? t('أرسلا اليوم قبل أن ينطفئ') : t('أرسل آية')
}

function Notifications({ ready }: { ready: boolean }) {
  const [state, setState] = useState<'hidden' | 'offer' | 'install'>(() => (isApple() && !standalone() ? 'install' : 'hidden'))
  useEffect(() => {
    let live = true
    if (isApple() && !standalone()) return
    if (pushSupported() && Notification.permission !== 'denied') void pushOn().then((on) => live && setState(on ? 'hidden' : 'offer'))
    return () => {
      live = false
    }
  }, [])
  if (!ready) return null
  if (state === 'install')
    return (
      <div className="glass row" style={{ alignItems: 'flex-start', paddingBlock: 16 }}>
        <Share size={22} aria-hidden style={{ marginTop: 3 }} />
        <span className="grow"><b>{t('أضف هداية إلى شاشتك')}</b><span>{t('اضغط زر المشاركة في سفاري ثم «إضافة إلى الشاشة الرئيسية»، لتصلك هدايا أصحابك كإشعارات.')}</span></span>
      </div>
    )
  if (state === 'offer')
    return (
      <button
        className="glass row"
        onClick={() =>
          void enablePush().then(
            (r) => {
              if (r === 'on') tell({ icon: <Bell size={20} color="var(--good)" />, title: t('الإشعارات مفعّلة') })
              else tell({ title: r === 'denied' ? t('لم يُسمح بالإشعارات') : t('الإشعارات غير متاحة هنا') })
              setState('hidden')
            },
            (e: unknown) => tell({ title: explain(e) }),
          )
        }
      >
        <Bell size={22} aria-hidden />
        <span className="grow"><b>{t('فعّل الإشعارات')}</b><span>{t('لتعرف حين تصلك هدية')}</span></span>
      </button>
    )
  return null
}

function Circle() {
  const { state, status: net } = useStore(social)
  if (!state)
    return (
      <div className="page"><h1 className="title">{t('الصحبة')}</h1>{net === 'offline' && <div className="glass empty"><CloudOff size={30} aria-hidden /><p>{t('لا يوجد اتصال. ستظهر صحبتك حين يعود.')}</p></div>}</div>
    )
  const { me, friends } = state
  return (
    <div className="page">
      <h1 className="title">{t('الصحبة')}</h1>
      <div className="lantern-big" style={{ paddingBlock: '10px 14px' }}>
        <Lantern size={84} lit={me.sentToday} half={me.streak > 0} />
        <p style={{ fontSize: '2.7rem', fontWeight: 300, lineHeight: 1.2, marginTop: 24 }} className="num">{me.streak ? days(me.streak) : t('ابدأ اليوم')}</p>
        <p className="lead">{me.sentToday ? t('أضأت فانوسك اليوم') : me.streak ? t('أرسل اليوم ليبقى فانوسك مضاء') : t('أرسل آية فيضيء فانوسك')}</p>
      </div>
      {net === 'offline' && <p className="muted" role="status" style={{ textAlign: 'center' }}>{t('دون اتصال، تُعرض آخر حالة معروفة.')}</p>}
      {friends.length > 0 && (
        <ul className="glass list">
          {byNeed(friends).map((f) => (
            <li key={f.id}>
              <Link className="row" to={`/friends/${f.id}`} style={{ minHeight: 76 }}>
                <Avatar name={f.name} hue={f.hue} size={50} />
                <span className="grow">
                  <b>{f.name}</b>
                  <span style={f.unread ? { color: 'var(--amber)', fontWeight: 600 } : undefined}>{f.unread ? (f.unread === 1 ? t('هدية جديدة لك') : t('{0} هدايا جديدة لك', num(f.unread))) : status(f)}</span>
                </span>
                <span style={{ display: 'grid', justifyItems: 'center', gap: 3, minWidth: 44 }}>
                  <Lantern size={24} lit={f.streak.mine && f.streak.theirs} half={f.streak.count > 0 || f.streak.mine || f.streak.theirs} />
                  <span className="num" style={{ fontSize: '.82rem', fontWeight: 650 }}>{f.streak.count > 0 && <><span className="sr">{t('السلسلة ')}</span>{num(f.streak.count)}</>}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Notifications ready={state.pushKey !== null} />
      <div className="glass card stack">
        <div><b style={{ fontSize: '1.08rem' }}>{friends.length ? t('وسّع صحبتك') : t('ادعُ أول صاحب')}</b><p className="muted">{t('من يفتح رابطك ينضم إليك مباشرة، فلا تنشره للعامة.')}</p></div>
        <button className="btn amber block" onClick={() => void invite(me.invite)}><Link2 size={19} />{t(' أرسل رابط الدعوة')}</button>
        <p className="muted" dir="ltr" style={{ textAlign: 'center', userSelect: 'all', wordBreak: 'break-all' }}>{inviteLink(me.invite)}</p>
      </div>
    </div>
  )
}

export default function Friends() {
  useMood(null, 0.24)
  return useStore(account) ? <Circle /> : <Welcome />
}

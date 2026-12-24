import { cityName, t } from '../lib/i18n'
import { Check, KeyRound, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { reciterName } from '../lib/audio'
import { num } from '../lib/format'
import { hijri, hijriText } from '../lib/hijri'
import { tell } from '../lib/island'
import { defaultMethod, METHODS } from '../lib/prayer'
import { copy } from '../lib/share'
import { account, deleteAccount, disablePush, enablePush, explain, pushOn, pushSupported, signOut, social, updateMe } from '../lib/social'
import { change, settings } from '../lib/state'
import { useStore } from '../lib/store'
import { Avatar, Bar, Chevron, Toggle } from '../ui/bits'
import { useNow } from '../ui/hooks'
import { Appearance } from '../ui/Appearance'
import { PlaceSheet } from '../ui/PlaceSheet'
import { PaperPicker, ReciterList } from '../ui/ReaderSheet'
import { Sheet } from '../ui/Sheet'
import { useMood } from '../ui/mood'

const HUES = [8, 32, 48, 140, 172, 205, 235, 275, 325]

function Account() {
  const token = useStore(account)
  const { state } = useStore(social)
  const [view, setView] = useState<'none' | 'edit' | 'code' | 'delete'>('none')
  const [name, setName] = useState('')
  const [push, setPush] = useState(false)
  useEffect(() => void pushOn().then(setPush), [])
  if (!token || !state) return null
  const { me } = state
  const oops = (e: unknown) => tell({ title: explain(e) })
  const close = () => setView('none')
  const code = token.match(/.{4}/g)?.join(' ') ?? token
  return (
    <>
      <h2 className="section">{t('حسابك في الصحبة')}</h2>
      <div className="glass list">
        <button className="row" onClick={() => { setName(me.name); setView('edit') }}>
          <Avatar name={me.name} hue={me.hue} size={42} /><span className="grow"><b>{me.name}</b><span>{t('الاسم واللون ورابط الدعوة')}</span></span><Chevron />
        </button>
        {state.pushKey && pushSupported() && (
          <Toggle
            label={t('إشعارات الصحبة')}
            hint={t('حين تصلك هدية، أو توشك السلسلة أن تنقطع')}
            on={push}
            onChange={(v) =>
              void (v ? enablePush() : disablePush()).then(async (r) => {
                if (r === 'denied') tell({ title: t('اسمح بالإشعارات من إعدادات المتصفح') })
                if (r === 'unsupported') tell({ title: t('الإشعارات غير متاحة هنا') })
                setPush(await pushOn())
              }, oops)
            }
          />
        )}
        <button className="row" onClick={() => setView('code')}><KeyRound size={20} aria-hidden /><span className="grow"><b>{t('رمز الاستعادة')}</b><span>{t('لفتح حسابك من جهاز آخر')}</span></span><Chevron /></button>
      </div>
      <Sheet open={view === 'edit'} onClose={close} title={t('حسابك')}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void updateMe({ name }).then(close, oops) }}>
          <input className="field" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label={t('الاسم')} />
          <div role="radiogroup" aria-label={t('لونك')} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {HUES.map((h) => <button type="button" key={h} role="radio" aria-checked={me.hue === h} aria-label={t('لون {0}', num(HUES.indexOf(h) + 1))} onClick={() => void updateMe({ hue: h }).catch(oops)}><Avatar name={me.name} hue={h} size={44} ring={me.hue === h ? 'done' : undefined} /></button>)}
          </div>
          <button className="btn block" disabled={!name.trim()}>{t('حفظ')}</button>
        </form>
        <button className="btn soft block" onClick={() => void updateMe({ newInvite: true }).then(() => { close(); tell({ icon: <Check size={22} color="var(--good)" />, title: t('رابط دعوة جديد'), detail: t('الرابط القديم لم يعد يعمل') }) }, oops)}>{t('تغيير رابط الدعوة')}</button>
        <button className="btn danger block" onClick={() => setView('delete')}>{t('حذف الحساب')}</button>
      </Sheet>
      <Sheet open={view === 'code'} onClose={close} title={t('رمز الاستعادة')}>
        <p>{t('احفظه في مكان آمن ولا تعطه لأحد. من يملكه يفتح حسابك.')}</p>
        <p dir="ltr" className="glass card num" style={{ textAlign: 'center', fontSize: '1.15rem', fontWeight: 600, letterSpacing: '.06em', userSelect: 'all', lineHeight: 1.9 }}>{code}</p>
        <button className="btn block" onClick={() => void copy(token).then((ok) => tell({ title: ok ? t('نُسخ الرمز') : t('حدّد الرمز وانسخه') }))}>{t('نسخ')}</button>
        <button className="btn soft block" onClick={() => { void disablePush().finally(() => { signOut(); close() }) }}><LogOut size={18} />{t(' الخروج من هذا الجهاز')}</button>
      </Sheet>
      <Sheet open={view === 'delete'} onClose={close} title={t('حذف الحساب')}>
        <p>{t('يُحذف اسمك وصحبتك وكل ما أرسلته نهائيا من الخادم. محفوظاتك وقراءتك تبقى على جهازك.')}</p>
        <button className="btn danger block" onClick={() => void disablePush().catch(() => {}).then(deleteAccount).then(close, oops)}>{t('احذف حسابي')}</button>
        <button className="btn soft block" onClick={close}>{t('إبقاء')}</button>
      </Sheet>
    </>
  )
}

export default function Settings() {
  useMood(null, 0.36)
  const s = useStore(settings)
  const now = useNow(60_000)
  const [open, setOpen] = useState<'place' | 'reciter' | null>(null)
  return (
    <div className="page">
      <Bar back="/" />
      <h1 className="title">{t('الإعدادات')}</h1>
      <div className="glass list">
        <button className="row" onClick={() => setOpen('place')}><span className="grow"><b>{t('المدينة')}</b></span><span className="end">{s.placeChosen ? cityName(s.place.name) : t('لم تُحدد')}<Chevron /></span></button>
        <Link className="row" to="/prayer"><span className="grow"><b>{t('حساب المواقيت')}</b><span>{t(METHODS[s.method ?? defaultMethod(s.place.country)].name)}</span></span><Chevron /></Link>
        <div className="row">
          <span className="grow"><b>{t('ضبط التاريخ الهجري')}</b><span>{hijriText(hijri(now, s.place.tz, s.hijriShift))}</span></span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button className="round" style={{ background: 'var(--fill)' }} disabled={s.hijriShift <= -2} onClick={() => change({ hijriShift: s.hijriShift - 1 })} aria-label={t('يوم أقل')}>−</button>
            <button className="round" style={{ background: 'var(--fill)' }} disabled={s.hijriShift >= 2} onClick={() => change({ hijriShift: s.hijriShift + 1 })} aria-label={t('يوم أكثر')}>+</button>
          </span>
        </div>
      </div>
      <h2 className="section">{t('المظهر واللغة')}</h2>
      <Appearance />
      <h2 className="section">{t('القراءة')}</h2>
      <div className="glass card"><PaperPicker /></div>
      <div className="glass list">
        <Toggle label={t('ألوان التجويد')} on={s.tajweed} onChange={(v) => change({ tajweed: v })} />
        <button className="row" onClick={() => setOpen('reciter')}><span className="grow"><b>{t('القارئ')}</b></span><span className="end">{reciterName(s.reciter)}<Chevron /></span></button>
        <div className="row">
          <span className="grow"><b>{t('حجم خط الأذكار')}</b><span className="dhikr" style={{ fontSize: s.dhikrSize, color: 'var(--ink)', lineHeight: 1.8 }}>سُبْحَانَ اللَّهِ وَبِحَمْدِهِ</span></span>
          <span style={{ display: 'flex', gap: 6 }}>
            <button className="round" style={{ background: 'var(--fill)' }} disabled={s.dhikrSize <= 20} onClick={() => change({ dhikrSize: s.dhikrSize - 2 })} aria-label={t('أصغر')}>−</button>
            <button className="round" style={{ background: 'var(--fill)' }} disabled={s.dhikrSize >= 38} onClick={() => change({ dhikrSize: s.dhikrSize + 2 })} aria-label={t('أكبر')}>+</button>
          </span>
        </div>
      </div>
      <Account />
      <h2 className="section">{t('التطبيق')}</h2>
      <div className="glass list">
        <Toggle label={t('المشهد المتحرك')} hint={t('أوقفه لتوفير البطارية')} on={s.livingSky} onChange={(v) => change({ livingSky: v })} />
        {'vibrate' in navigator && <Toggle label={t('الاهتزاز عند العد')} on={s.haptics} onChange={(v) => change({ haptics: v })} />}
        <Link className="row" to="/install"><span className="grow"><b>{t('ثبّت هداية على هاتفك')}</b><span>{t('بلا متجر وبلا مقابل')}</span></span><Chevron /></Link>
        <Link className="row" to="/about"><span className="grow"><b>{t('عن هداية ومصادرها')}</b></span><Chevron /></Link>
      </div>
      <PlaceSheet open={open === 'place'} onClose={() => setOpen(null)} />
      <Sheet open={open === 'reciter'} onClose={() => setOpen(null)} title={t('القارئ')}><ReciterList /></Sheet>
    </div>
  )
}

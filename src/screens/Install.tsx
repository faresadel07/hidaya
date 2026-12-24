import { t } from '../lib/i18n'
import { Check, Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import type { ReactNode } from 'react'
import { install, insideAnotherApp, installer } from '../lib/install'
import { tell } from '../lib/island'
import { copy } from '../lib/share'
import { useStore } from '../lib/store'
import { Bar } from '../ui/bits'
import { isApple, standalone } from '../ui/hooks'
import { useMood } from '../ui/mood'

const Steps = ({ items }: { items: [ReactNode, string][] }) => (
  <ol className="glass card steps">
    {items.map(([icon, text]) => (
      <li key={text}><i>{icon}</i><span>{text}</span></li>
    ))}
  </ol>
)

export default function Install() {
  useMood(null, 0.24)
  const ready = useStore(installer)
  const apple = isApple()
  const boxed = insideAnotherApp()
  return (
    <div className="page">
      <Bar back="/settings" />
      <div className="lantern-big" style={{ gap: 14 }}>
        <img src="/icon-192.png" alt="" width={104} height={104} style={{ borderRadius: 24, boxShadow: '0 18px 40px -16px rgb(0 0 0 / .7)' }} />
        <h1 className="title">{t('ثبّت هداية على هاتفك')}</h1>
        <p className="lead">{t('تفتح بملء الشاشة من أيقونتها، وتعمل دون اتصال. بلا متجر وبلا مقابل.')}</p>
      </div>
      {standalone() ? (
        <div className="glass card row"><Check size={24} color="var(--good)" aria-hidden /><span className="grow"><b>{t('هداية مثبّتة على هذا الجهاز')}</b></span></div>
      ) : boxed ? (
        <>
          <div className="glass card"><p>{t('أنت داخل تطبيق آخر، ولا يمكن التثبيت منه. انسخ الرابط وافتحه في ')}{apple ? t('سفاري') : t('كروم')}.</p></div>
          <button className="btn block" onClick={() => void copy(location.origin).then((ok) => tell({ title: ok ? t('نُسخ الرابط') : t('تعذّر النسخ') }))}>{t('انسخ الرابط')}</button>
        </>
      ) : ready ? (
        <button className="btn amber block" style={{ minHeight: 58, fontSize: '1.1rem' }} onClick={() => void install().then((ok) => ok && tell({ icon: <Check size={22} color="var(--good)" strokeWidth={3} />, title: t('يجري تثبيت هداية') }))}>
          <Download size={22} />{t(' تثبيت التطبيق')}
        </button>
      ) : apple ? (
        <Steps items={[[<Share size={22} key="a" />, t('اضغط زر المشاركة في المتصفح')], [<SquarePlus size={22} key="b" />, t('اختر «إضافة إلى الشاشة الرئيسية»')], [<Check size={22} key="c" />, t('اضغط «إضافة»، ثم افتحها من أيقونتها')]]} />
      ) : (
        <Steps items={[[<EllipsisVertical size={22} key="a" />, t('افتح قائمة المتصفح')], [<Download size={22} key="b" />, t('اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»')], [<Check size={22} key="c" />, t('وافق، ثم افتحها من أيقونتها')]]} />
      )}
    </div>
  )
}

import { useState } from 'react'
import { num } from '../lib/format'
import { EN, t } from '../lib/i18n'
import { tell } from '../lib/island'
import { lookForUpdate } from '../lib/update'
import { Bar } from '../ui/bits'
import { useMood } from '../ui/mood'

const SOURCES: { name: string; url: string; text: string }[] = [
  { name: t('نص القرآن الكريم وصفحات المصحف'), url: 'https://quran.foundation', text: t('مصحف المدينة، مجمع الملك فهد لطباعة المصحف الشريف، عبر مؤسسة القرآن. قورن النص آية آية مع نص موسوعة القرآن ونص تنزيل.') },
  { name: t('التفسير الميسر'), url: 'https://quranenc.com', text: t('QuranEnc.com، الإصدار 1.0.1، من إعداد مجمع الملك فهد. يُعرض كما هو دون تعديل.') },
  { name: t('الأحاديث وشروحها'), url: 'https://hadeethenc.com', text: t('HadeethEnc.com، موسوعة الأحاديث النبوية، الإصدار 1.8.0. تُعرض كما هي دون تعديل.') },
  { name: t('الأذكار'), url: 'https://hadeethenc.com', text: t('قورن نص كل ذكر بموسوعة الأحاديث النبوية أو حصن المسلم، ومعه تخريجه ودرجته ومن حكم بها.') },
  ...(EN
    ? [
        { name: t('القرآن بالإنجليزية'), url: 'https://quranenc.com/en/browse/english_rwwad', text: t('ترجمة مركز رواد الترجمة، عبر QuranEnc.com، الإصدار 1.0.22. تُعرض كما هي، وحواشيها في صفحة المصدر.') },
        { name: t('الأذكار بالإنجليزية'), url: 'https://hadeethenc.com/en', text: t('من ترجمة الأحاديث في HadeethEnc.com، وما لم يرد فيها فمن حصن المسلم.') },
      ]
    : []),
  { name: t('التلاوات'), url: 'https://everyayah.com', text: t('EveryAyah.com للآيات المنفردة، والمكتبة الصوتية mp3quran.net للسور الكاملة وتوقيت آياتها.') },
  { name: t('المدن'), url: 'https://www.geonames.org', text: t('GeoNames، رخصة CC BY 4.0') },
]

/** The number and the day of the version on this phone, and a way to look for a newer one. */
function Version() {
  const [busy, setBusy] = useState(false)
  const [, month, day] = __BUILT__.split('-').map(Number)
  const look = async () => {
    setBusy(true)
    const r = await lookForUpdate()
    setBusy(false)
    tell({ title: r === 'latest' ? t('هذه أحدث نسخة') : r === 'new' ? t('يُنزَّل التحديث، وتُفتح النسخة الجديدة وحدها') : t('لا يوجد اتصال بالإنترنت') })
  }
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 10, textAlign: 'center' }}>
      <p className="muted num">{t('الإصدار {0}، {1}', num(__VERSION__), num(`${day}/${month}`))}</p>
      <button className="chip glass" disabled={busy} onClick={() => void look()}>{busy ? t('يبحث عن تحديث') : t('ابحث عن تحديث')}</button>
    </div>
  )
}

export default function About() {
  useMood(null, 0.42)
  return (
    <div className="page">
      <Bar back="/settings" />
      <h1 className="title">{t('هداية')}</h1>
      <p className="lead">{t('بلا إعلانات ولا تتبع ولا اشتراك. قراءتك وأذكارك وموقعك تبقى على جهازك، والخادم لا يحفظ إلا حسابك في الصحبة وما تتبادله فيها.')}</p>
      <h2 className="section">{t('المصادر')}</h2>
      <ul className="glass list">
        {SOURCES.map((s) => (
          <li key={s.name}><a className="row" href={s.url} target="_blank" rel="noreferrer"><span className="grow"><b>{s.name}</b><span>{s.text}</span></span></a></li>
        ))}
      </ul>
      <a className="btn soft block" href="https://github.com/faresadel07/hidaya/issues" target="_blank" rel="noreferrer">{t('وجدت خطأ؟ أخبرنا')}</a>
      <h2 className="section">{t('إهداء')}</h2>
      <div className="glass card prose" lang="ar" dir="rtl" style={{ textAlign: 'center' }}>
        <p>أُنشئ هذا العمل بمحبّةٍ ووفاءً بوعد، على يد فارس عادل عارف حمدان.</p>
        <p>
          اللهم اجعله صدقةً جاريةً وعلمًا يُنتفع به، وثقّل به موازين صانعه ووالديه وأهله، وموازين
          أخيه وصديقه سيف رامي أبو صقر وأهله، وموازين كلّ أصحابنا وأحبّتنا.
        </p>
        <p>ربّنا تقبّل منّا، إنّك أنت السميع العليم.</p>
      </div>
      <Version />
    </div>
  )
}

import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { StarMotif, PatternBg } from '../components/ornaments'

export default function About() {
  return (
    <div className="px-5 pt-10">
      <div className="flex items-center justify-between">
        <Link
          to="/more"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </Link>
        <h1 className="text-xl font-bold text-ink">عن التطبيق</h1>
        <span className="h-10 w-10" />
      </div>

      {/* Emblem + name */}
      <div className="mt-10 flex flex-col items-center text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-b from-espresso to-[#241d17] text-gold-soft shadow-soft">
          <StarMotif size={40} />
        </div>
        <h2 className="mt-4 font-mushaf text-3xl text-ink">هداية</h2>
        <p className="mt-1 text-[13px] text-mute">رفيقك اليومي للذكر والقرآن</p>
      </div>

      {/* Description */}
      <div className="relative mt-7 overflow-hidden rounded-3xl border border-line bg-paper p-5 shadow-card">
        <PatternBg className="text-clay" opacity={0.05} />
        <p className="relative text-right text-[14px] leading-loose text-ink/80">
          هداية تجمع لك في مكان واحد: أذكار الصباح والمساء، والمسبحة، والقرآن الكريم بصوت كبار
          القرّاء، وأوقات الصلاة واتجاه القبلة والتقويم الهجري. صُمّم ليكون بسيطًا وهادئًا يعينك
          على ذكر الله في يومك.
        </p>
      </div>

      {/* Dedication (quiet, at the bottom) */}
      <div className="relative mt-4 overflow-hidden rounded-3xl border border-gold/25 bg-gradient-to-b from-sand to-paper p-6 shadow-card">
        <div className="mb-3 flex items-center justify-center gap-2 text-clay">
          <span className="h-px w-8 bg-gold/40" />
          <StarMotif size={14} />
          <span className="text-[12px] font-semibold tracking-wide">إهداء</span>
          <StarMotif size={14} />
          <span className="h-px w-8 bg-gold/40" />
        </div>
        <p className="text-center font-quran text-[19px] leading-loose text-ink">
          أُنشئ هذا العمل بمحبّةٍ ووفاءً بوعد، على يد فارس عادل عارف حمدان.
          <br />
          اللهم اجعله صدقةً جاريةً وعلمًا يُنتفع به، وثقّل به موازين صانعه ووالديه وأهله، وموازين
          أخيه وصديقه سيف رامي أبو صقر وأهله، وموازين كلّ أصحابنا وأحبّتنا.
          <br />
          ربّنا تقبّل منّا، إنّك أنت السميع العليم.
        </p>
      </div>

      <p className="mt-6 text-center text-[12px] text-mute">الإصدار ١٫٠</p>
    </div>
  )
}

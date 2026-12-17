import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpenText, Download, X } from 'lucide-react'
import { PatternBg } from '../components/ornaments'
import { haptic } from '../lib/storage'

const PDF_URL = '/mushaf-mojawwad.pdf'

export default function Mushaf() {
  const [reading, setReading] = useState(false)

  return (
    <div className="px-5 pt-10">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </Link>
        <h1 className="text-xl font-bold text-ink">المصحف المجوّد</h1>
        <span className="h-10 w-10" />
      </div>

      {/* Hero */}
      <div className="relative mt-5 overflow-hidden rounded-3xl shadow-soft">
        <img src="/images/calligraphy.jpg" alt="" className="h-56 w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/95 via-espresso/45 to-espresso/15" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-right text-paper">
          <p className="font-quran text-2xl">المصحف المجوّد الملوّن</p>
          <p className="mt-1 text-[13px] text-paper/75">نسخة دقيقة بأحكام التجويد الملوّنة</p>
        </div>
      </div>

      {/* Description */}
      <div className="relative mt-4 overflow-hidden rounded-3xl border border-line bg-paper p-5 shadow-card">
        <PatternBg className="text-clay" opacity={0.05} />
        <p className="relative text-right text-[14px] leading-relaxed text-ink/80">
          اقرأ المصحف كاملًا برسم المدينة وأحكام التجويد ملوّنة، أو حمّله ليكون معك في أي وقت
          وبدون إنترنت.
        </p>
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-col gap-3">
        <button
          onClick={() => {
            haptic()
            setReading(true)
          }}
          className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-gold to-clay py-4 text-[16px] font-semibold text-paper shadow-md active:scale-[0.99]"
        >
          <BookOpenText size={20} />
          قراءة المصحف
        </button>
        <a
          href={PDF_URL}
          download="المصحف-المجوّد.pdf"
          onClick={() => haptic()}
          className="flex items-center justify-center gap-2 rounded-2xl bg-paper py-4 text-[16px] font-semibold text-ink shadow-card active:scale-[0.99]"
        >
          <Download size={20} />
          تحميل النسخة الكاملة
        </a>
      </div>

      <p className="mt-4 text-center text-[12px] text-mute">
        للقراءة آية بآية والاستماع لصوت الشيخ، استخدم
        <Link to="/quran" className="font-semibold text-clay">
          {' '}
          القرآن الكريم
        </Link>
      </p>

      {/* Full-screen reader */}
      {reading && (
        <div className="fixed inset-0 z-50 flex flex-col bg-espresso">
          <div className="flex items-center justify-between px-4 py-3">
            <button
              onClick={() => setReading(false)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-paper"
              aria-label="إغلاق"
            >
              <X size={20} />
            </button>
            <span className="text-[14px] font-semibold text-paper">المصحف المجوّد</span>
            <a
              href={PDF_URL}
              download="المصحف-المجوّد.pdf"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-paper"
              aria-label="تحميل"
            >
              <Download size={18} />
            </a>
          </div>
          <iframe src={PDF_URL} title="المصحف المجوّد" className="flex-1 border-0 bg-white" />
        </div>
      )}
    </div>
  )
}

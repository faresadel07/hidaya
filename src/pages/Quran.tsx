import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Search, LoaderCircle, ChevronLeft, Play } from 'lucide-react'
import {
  getMushafChapters,
  getLastPage,
  toArabicDigits,
  type MushafChapter,
} from '../lib/mushaf'

export default function Quran() {
  const navigate = useNavigate()
  const [chapters, setChapters] = useState<MushafChapter[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')
  const lastPage = getLastPage()

  useEffect(() => {
    let alive = true
    getMushafChapters()
      .then((s) => alive && setChapters(s))
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return chapters
    return chapters.filter((s) => s.name.includes(term) || String(s.id) === term)
  }, [q, chapters])

  return (
    <div className="overflow-x-hidden px-5 pt-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </Link>
        <h1 className="text-xl font-bold text-ink">القرآن الكريم</h1>
        <span className="h-10 w-10" />
      </div>

      {/* Continue reading */}
      {lastPage > 1 && (
        <Link
          to={`/mushaf/page/${lastPage}`}
          className="relative mt-5 flex items-center justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-espresso to-[#3a3128] p-5 text-paper shadow-soft"
        >
          <div
            className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-gold/20 blur-2xl"
            aria-hidden
          />
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-paper/15">
            <Play size={18} fill="currentColor" className="ms-0.5" />
          </span>
          <div className="text-right">
            <p className="text-[12px] text-paper/60">متابعة القراءة</p>
            <p className="text-[16px] font-bold">المصحف</p>
            <p className="text-[12px] text-gold-soft">صفحة {toArabicDigits(lastPage)}</p>
          </div>
        </Link>
      )}

      {/* Search */}
      <div className="mt-5 flex items-center gap-2 rounded-2xl border border-line bg-paper px-4 py-3 shadow-card">
        <Search size={18} className="text-mute" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث عن سورة..."
          className="w-full min-w-0 flex-1 bg-transparent text-right text-[14px] text-ink outline-none placeholder:text-mute"
        />
      </div>

      {loading && (
        <div className="flex justify-center pt-20">
          <LoaderCircle size={26} className="animate-spin text-clay" />
        </div>
      )}

      {error && !loading && (
        <p className="mt-16 text-center text-[14px] text-mute">
          تعذّر تحميل السور. تأكد من اتصالك بالإنترنت.
        </p>
      )}

      {/* Surah list */}
      {!loading && (
        <div className="mt-4 flex flex-col gap-2">
          {filtered.map((s) => (
            <button
              key={s.id}
              onClick={() => navigate(`/mushaf/page/${s.pages[0]}`)}
              className="flex items-center gap-3.5 rounded-2xl border border-line bg-paper p-3.5 text-right shadow-card transition active:scale-[0.99]"
            >
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                <div className="absolute inset-[3px] rotate-45 rounded-[10px] border border-gold/35" />
                <div className="absolute inset-0 rotate-45 rounded-xl border border-gold/20" />
                <span className="text-[14px] font-bold text-clay">{toArabicDigits(s.id)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-bold leading-tight text-ink">{s.name}</p>
                <p className="mt-1 text-[11px] text-mute">
                  <span className={s.meccan ? 'font-semibold text-clay' : 'font-semibold text-[#2f7d7b]'}>
                    {s.meccan ? 'مكية' : 'مدنية'}
                  </span>
                  {' · '}
                  {toArabicDigits(s.versesCount)} آية
                  {' · '}
                  صفحة {toArabicDigits(s.pages[0])}
                </p>
              </div>
              <ChevronLeft size={18} className="text-mute" />
            </button>
          ))}
          {!filtered.length && !error && (
            <p className="pt-10 text-center text-[14px] text-mute">لا توجد نتيجة</p>
          )}
        </div>
      )}
    </div>
  )
}

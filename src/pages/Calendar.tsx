import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, ChevronLeft, LoaderCircle } from 'lucide-react'
import { getHijriMonth, toArabicDigits, type HijriDay } from '../lib/aladhan'
import { haptic } from '../lib/storage'

const weekdays = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']

const gregorianMonthName = (year: number, month: number) =>
  new Intl.DateTimeFormat('ar', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  )

export default function Calendar() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [data, setData] = useState<{
    days: HijriDay[]
    firstWeekday: number
    hijriLabel: string
  } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    getHijriMonth(year, month)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [year, month])

  const shift = (delta: number) => {
    haptic()
    let m = month + delta
    let y = year
    if (m < 1) {
      m = 12
      y -= 1
    } else if (m > 12) {
      m = 1
      y += 1
    }
    setMonth(m)
    setYear(y)
  }

  return (
    <div className="px-5 pt-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-card"
          aria-label="رجوع"
        >
          <ArrowRight size={20} />
        </Link>
        <h1 className="text-xl font-bold text-ink">التقويم الهجري</h1>
        <span className="h-10 w-10" />
      </div>

      {/* Month switcher */}
      <div className="mt-5 flex items-center justify-between rounded-3xl bg-paper p-3 shadow-card">
        <button
          onClick={() => shift(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-sand text-clay"
          aria-label="السابق"
        >
          <ChevronRight size={20} />
        </button>
        <div className="text-center">
          <p className="text-[15px] font-bold text-ink">{data?.hijriLabel ?? '...'}</p>
          <p className="text-[12px] text-mute">{gregorianMonthName(year, month)}</p>
        </div>
        <button
          onClick={() => shift(1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-sand text-clay"
          aria-label="التالي"
        >
          <ChevronLeft size={20} />
        </button>
      </div>

      {loading && (
        <div className="flex justify-center pt-20">
          <LoaderCircle size={26} className="animate-spin text-clay" />
        </div>
      )}

      {data && !loading && (
        <div className="mt-5">
          {/* Weekday header */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {weekdays.map((w) => (
              <span key={w} className="text-[11px] font-semibold text-mute">
                {w}
              </span>
            ))}
          </div>

          {/* Days grid */}
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {Array.from({ length: data.firstWeekday }).map((_, i) => (
              <span key={`b${i}`} />
            ))}
            {data.days.map((d) => (
              <div
                key={d.gDay}
                className={[
                  'flex aspect-square flex-col items-center justify-center rounded-2xl border text-center transition',
                  d.isToday
                    ? 'border-transparent bg-gradient-to-b from-gold to-clay text-paper shadow-md'
                    : 'border-line bg-paper',
                ].join(' ')}
              >
                <span
                  className={[
                    'text-[16px] font-bold leading-none',
                    d.isToday ? 'text-paper' : 'text-ink',
                  ].join(' ')}
                >
                  {d.hDay}
                </span>
                <span
                  className={[
                    'mt-0.5 text-[10px] leading-none',
                    d.isToday ? 'text-paper/80' : 'text-mute',
                  ].join(' ')}
                >
                  {toArabicDigits(d.gDay)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center justify-center gap-4 text-[11px] text-mute">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-full bg-gradient-to-b from-gold to-clay" />
              اليوم
            </span>
            <span>الرقم الكبير هجري، الصغير ميلادي</span>
          </div>
        </div>
      )}
    </div>
  )
}

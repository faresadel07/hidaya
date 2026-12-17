import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Moon, Sun, Sunrise, LoaderCircle, Compass } from 'lucide-react'
import { usePrayerTimes } from '../hooks/usePrayerTimes'
import {
  formatPrayerTime,
  nextPrayerIndex,
  timeToNext,
  type PrayerTime,
} from '../lib/aladhan'
import { haptic } from '../lib/storage'

const iconFor = (key: string) => {
  if (key === 'fajr' || key === 'isha') return Moon
  if (key === 'sunrise' || key === 'maghrib') return Sunrise
  return Sun
}

export default function Prayer() {
  const { data, loading, error, city, locate, status } = usePrayerTimes()
  const [, tick] = useState(0)

  // re-render every 30s to keep the countdown fresh
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(id)
  }, [])

  const prayers: PrayerTime[] = data?.prayers ?? []
  const nextIdx = prayers.length ? nextPrayerIndex(prayers) : -1
  const next = prayers.length ? timeToNext(prayers) : null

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
        <h1 className="text-xl font-bold text-ink">أوقات الصلاة</h1>
        <Link
          to="/qibla"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-clay shadow-card"
          aria-label="القبلة"
        >
          <Compass size={18} />
        </Link>
      </div>

      {/* Location */}
      <button
        onClick={() => {
          haptic()
          locate()
        }}
        className="mx-auto mt-4 flex items-center gap-1.5 rounded-full bg-paper px-4 py-2 text-[13px] font-medium text-mute shadow-card"
      >
        <MapPin size={15} className="text-clay" />
        {status === 'loading' ? 'جارٍ تحديد موقعك...' : city || 'موقعك'}
      </button>

      {loading && (
        <div className="flex flex-col items-center gap-3 pt-24 text-mute">
          <LoaderCircle size={28} className="animate-spin text-clay" />
          <p className="text-[14px]">جارٍ جلب الأوقات...</p>
        </div>
      )}

      {error && !loading && (
        <div className="mt-10 rounded-3xl border border-line bg-paper p-6 text-center">
          <p className="text-[14px] text-ink">تعذّر جلب الأوقات</p>
          <p className="mt-1 text-[12px] text-mute">تأكد من اتصالك بالإنترنت ثم حاول مجددًا.</p>
        </div>
      )}

      {data && !loading && (
        <>
          {/* Next prayer hero */}
          {next && (
            <div className="relative mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-espresso to-[#3a3128] p-6 text-paper shadow-soft">
              <div
                className="pointer-events-none absolute -right-8 -top-8 h-36 w-36 rounded-full bg-gold/20 blur-2xl"
                aria-hidden
              />
              <p className="text-[13px] text-paper/60">الصلاة القادمة</p>
              <p className="mt-1 text-3xl font-bold">{next.name}</p>
              <p className="mt-3 text-[14px] text-gold-soft">بعد {next.label}</p>
            </div>
          )}

          {/* List */}
          <div className="mt-4 flex flex-col gap-2.5">
            {prayers.map((p, i) => {
              const f = formatPrayerTime(p.time)
              const active = i === nextIdx
              const Icon = iconFor(p.key)
              return (
                <div
                  key={p.key}
                  className={[
                    'flex items-center justify-between rounded-2xl border p-4 transition',
                    active
                      ? 'border-transparent bg-gradient-to-l from-gold to-clay text-paper shadow-md'
                      : 'border-line bg-paper text-ink shadow-card',
                  ].join(' ')}
                >
                  <div className="flex items-baseline gap-1">
                    <span className={['text-[19px] font-bold', active ? 'text-paper' : 'text-ink'].join(' ')}>
                      {f.time}
                    </span>
                    <span className={['text-[12px]', active ? 'text-paper/80' : 'text-mute'].join(' ')}>
                      {f.period}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[15px] font-semibold">{p.name}</span>
                    <Icon size={18} className={active ? 'text-paper' : 'text-clay'} />
                  </div>
                </div>
              )
            })}
          </div>

          <p className="mt-4 text-center text-[11px] text-mute">
            {data.hijri.text}
          </p>
        </>
      )}
    </div>
  )
}

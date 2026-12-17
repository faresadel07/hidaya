import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Compass, CalendarDays, BellRing, Palette, BookOpenText, Settings, ChevronLeft, Info } from 'lucide-react'
import ThemeSheet from '../components/ThemeSheet'

const items = [
  { to: '/prayer', title: 'أوقات الصلاة', desc: 'حسب موقعك', Icon: Clock },
  { to: '/qibla', title: 'اتجاه القبلة', desc: 'بوصلة دقيقة', Icon: Compass },
  { to: '/calendar', title: 'التقويم الهجري', desc: 'الشهر كاملًا', Icon: CalendarDays },
  { to: '/reminders', title: 'التذكيرات', desc: 'أذكار الصباح والمساء', Icon: BellRing },
  { to: '/mushaf-pdf', title: 'المصحف المجوّد PDF', desc: 'النسخة الأصلية للتحميل', Icon: BookOpenText },
  { to: '/more', title: 'الإعدادات', desc: 'طريقة الحساب والموقع', Icon: Settings, soon: true },
  { to: '/about', title: 'عن التطبيق', desc: 'هداية', Icon: Info },
]

export default function More() {
  const [themeOpen, setThemeOpen] = useState(false)

  return (
    <div className="px-5 pt-12">
      <h1 className="text-right text-2xl font-bold text-ink">المزيد</h1>
      <p className="mb-6 mt-1 text-right text-[14px] text-mute">أدوات ومواقيت</p>

      <div className="flex flex-col gap-3">
        {/* Theme switcher */}
        <button
          onClick={() => setThemeOpen(true)}
          className="flex items-center gap-4 rounded-3xl border border-line bg-paper p-4 text-right shadow-card transition active:scale-[0.99]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sand text-clay">
            <Palette size={22} />
          </div>
          <div className="flex-1">
            <p className="text-[15px] font-bold text-ink">خلفية الموقع</p>
            <p className="text-[12px] text-mute">اختر من ثلاث خلفيات</p>
          </div>
          <ChevronLeft size={18} className="text-mute" />
        </button>

        {items.map((f, i) => (
          <Link
            key={i}
            to={f.to}
            className="flex items-center gap-4 rounded-3xl border border-line bg-paper p-4 shadow-card transition active:scale-[0.99]"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sand text-clay">
              <f.Icon size={22} />
            </div>
            <div className="flex-1 text-right">
              <div className="flex items-center justify-end gap-2">
                {f.soon && (
                  <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold text-clay">
                    قريبًا
                  </span>
                )}
                <p className="text-[15px] font-bold text-ink">{f.title}</p>
              </div>
              <p className="text-[12px] text-mute">{f.desc}</p>
            </div>
            <ChevronLeft size={18} className="text-mute" />
          </Link>
        ))}
      </div>

      <ThemeSheet open={themeOpen} onClose={() => setThemeOpen(false)} />
    </div>
  )
}

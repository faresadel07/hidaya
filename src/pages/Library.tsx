import { Link } from 'react-router-dom'
import { BookOpen, Sun, Moon, Circle, Compass, Clock, ChevronLeft } from 'lucide-react'
import type { ComponentType } from 'react'

interface Feature {
  to: string
  title: string
  desc: string
  Icon: ComponentType<{ size?: number }>
  soon?: boolean
}

const features: Feature[] = [
  { to: '/quran', title: 'القرآن الكريم', desc: 'اقرأ واستمع بصوت الشيوخ', Icon: BookOpen },
  { to: '/adhkar/morning', title: 'أذكار الصباح', desc: 'حصّن يومك', Icon: Sun },
  { to: '/adhkar/evening', title: 'أذكار المساء', desc: 'اطمئن قبل نومك', Icon: Moon },
  { to: '/tasbih', title: 'المسبحة', desc: 'سبّح بهدف يومي', Icon: Circle },
  { to: '/qibla', title: 'القبلة', desc: 'اتجاه القبلة من موقعك', Icon: Compass },
  { to: '/prayer', title: 'أوقات الصلاة', desc: 'حسب موقعك', Icon: Clock },
]

export default function Library() {
  return (
    <div className="px-5 pt-12">
      <h1 className="text-right text-2xl font-bold text-ink">المكتبة</h1>
      <p className="mb-6 mt-1 text-right text-[14px] text-mute">كل ما تحتاجه لذكرك اليومي</p>

      <div className="flex flex-col gap-3">
        {features.map((f, i) => (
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
    </div>
  )
}

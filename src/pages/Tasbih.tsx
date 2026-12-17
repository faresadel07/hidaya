import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, RotateCcw, Check } from 'lucide-react'
import { useDailyState, usePersistentState, haptic } from '../lib/storage'
import { toArabicNumber } from '../lib/datetime'

const dhikrList = [
  { id: 'subhan', text: 'سُبْحَانَ اللَّه' },
  { id: 'hamd', text: 'الْحَمْدُ لِلَّه' },
  { id: 'akbar', text: 'اللَّهُ أَكْبَر' },
  { id: 'tahleel', text: 'لَا إِلَهَ إِلَّا اللَّه' },
  { id: 'istighfar', text: 'أَسْتَغْفِرُ اللَّه' },
  { id: 'hawqala', text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّه' },
  { id: 'salah', text: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّد' },
]

const targets = [33, 99, 100, 1000]
const R = 132
const STROKE = 12
const CIRC = 2 * Math.PI * R

export default function Tasbih() {
  const [active, setActive] = usePersistentState('tasbih:active', 'subhan')
  const [target, setTarget] = usePersistentState('tasbih:target', 33)
  const [counts, setCounts] = useDailyState<Record<string, number>>('tasbih:counts', {})

  const [justReached, setJustReached] = useState(false)

  const count = counts[active] ?? 0
  const inLap = count % target
  const laps = Math.floor(count / target)
  const ringProgress = inLap === 0 && count > 0 ? 1 : inLap / target
  const todayTotal = Object.values(counts).reduce((a, b) => a + b, 0)

  const increment = () => {
    const next = count + 1
    const reached = next % target === 0
    haptic(reached ? 40 : 14)
    if (reached) {
      setJustReached(true)
      setTimeout(() => setJustReached(false), 900)
    }
    setCounts((prev) => ({ ...prev, [active]: (prev[active] ?? 0) + 1 }))
  }

  const resetCurrent = () => {
    haptic(20)
    setCounts((prev) => ({ ...prev, [active]: 0 }))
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
        <h1 className="text-xl font-bold text-ink">المسبحة</h1>
        <button
          onClick={resetCurrent}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-mute shadow-card"
          aria-label="تصفير"
        >
          <RotateCcw size={18} />
        </button>
      </div>

      {/* Dhikr chips */}
      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
        {dhikrList.map((d) => (
          <button
            key={d.id}
            onClick={() => {
              haptic()
              setActive(d.id)
            }}
            className={[
              'whitespace-nowrap rounded-full px-4 py-2 text-[14px] font-medium transition',
              active === d.id
                ? 'bg-gradient-to-b from-gold to-clay text-paper shadow-md'
                : 'bg-paper text-ink shadow-card',
            ].join(' ')}
          >
            {d.text}
          </button>
        ))}
      </div>

      {/* Counter */}
      <div className="mt-8 flex flex-col items-center">
        <p className="font-quran text-2xl text-ink">{dhikrList.find((d) => d.id === active)?.text}</p>

        <button
          onClick={increment}
          className="relative mt-6 flex items-center justify-center transition active:scale-[0.98]"
          aria-label="عدّ"
        >
          <svg width={(R + STROKE) * 2} height={(R + STROKE) * 2} className="-rotate-90">
            <circle
              cx={R + STROKE}
              cy={R + STROKE}
              r={R}
              fill="none"
              stroke="var(--color-sand)"
              strokeWidth={STROKE}
            />
            <circle
              cx={R + STROKE}
              cy={R + STROKE}
              r={R}
              fill="none"
              stroke="url(#grad)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - ringProgress)}
              className="transition-all duration-200"
            />
            <defs>
              <linearGradient id="grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#d8c39a" />
                <stop offset="100%" stopColor="#b08560" />
              </linearGradient>
            </defs>
          </svg>

          <div className="absolute flex flex-col items-center">
            <span
              key={count}
              className="animate-pop text-[64px] font-bold leading-none text-ink"
            >
              {toArabicNumber(inLap === 0 && count > 0 ? target : inLap)}
            </span>
            <span className="mt-2 text-[14px] text-mute">
              الهدف {toArabicNumber(target)}
            </span>
            {laps > 0 && (
              <span className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-clay">
                <Check size={13} /> {toArabicNumber(laps)} جولة
              </span>
            )}
          </div>

          {justReached && (
            <span className="pointer-events-none absolute -bottom-2 rounded-full bg-clay px-3 py-1 text-[12px] font-semibold text-paper shadow-md">
              تم بلوغ الهدف
            </span>
          )}
        </button>

        <p className="mt-7 text-[13px] text-mute">اضغط في أي مكان داخل الدائرة للعدّ</p>
      </div>

      {/* Targets */}
      <div className="mt-6 flex items-center justify-center gap-2">
        {targets.map((t) => (
          <button
            key={t}
            onClick={() => {
              haptic()
              setTarget(t)
            }}
            className={[
              'rounded-full px-5 py-2 text-[14px] font-semibold transition',
              target === t ? 'bg-ink text-paper' : 'bg-paper text-mute shadow-card',
            ].join(' ')}
          >
            {toArabicNumber(t)}
          </button>
        ))}
      </div>

      {/* Today total */}
      <div className="mt-6 flex items-center justify-between rounded-3xl border border-line bg-paper p-4 shadow-card">
        <span className="text-[20px] font-bold text-clay">{toArabicNumber(todayTotal)}</span>
        <span className="text-[14px] font-medium text-ink">مجموع تسبيحك اليوم</span>
      </div>
    </div>
  )
}

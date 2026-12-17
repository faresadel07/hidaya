import { Check, X, Sun, MoonStar } from 'lucide-react'
import { useTheme } from '../lib/theme'
import { haptic } from '../lib/storage'

export default function ThemeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { themes, themeId, setTheme, dark, toggleDark } = useTheme()
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-espresso/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] rounded-t-3xl bg-cream p-5 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-ink">خلفية الموقع</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-paper text-mute shadow-card"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>
        <p className="mb-4 text-right text-[12px] text-mute">اختر الخلفية التي تريحك</p>

        {/* Dark mode */}
        <button
          onClick={() => {
            haptic()
            toggleDark()
          }}
          className="mb-4 flex w-full items-center justify-between rounded-2xl border border-line bg-paper p-4 shadow-card"
        >
          <span
            className={[
              'relative h-7 w-12 rounded-full transition',
              dark ? 'bg-clay' : 'bg-line',
            ].join(' ')}
          >
            <span
              className={[
                'absolute top-1 h-5 w-5 rounded-full bg-paper shadow transition-all',
                dark ? 'left-1' : 'left-6',
              ].join(' ')}
            />
          </span>
          <span className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            الوضع الليلي
            {dark ? <Sun size={18} className="text-clay" /> : <MoonStar size={18} className="text-clay" />}
          </span>
        </button>

        <div className="grid grid-cols-3 gap-3">
          {themes.map((t) => {
            const active = t.id === themeId
            return (
              <button
                key={t.id}
                onClick={() => {
                  haptic()
                  setTheme(t.id)
                  onClose()
                }}
                className={[
                  'relative overflow-hidden rounded-2xl border-2 transition',
                  active ? 'border-clay' : 'border-transparent',
                ].join(' ')}
              >
                <img src={t.url} alt={t.name} className="aspect-[3/4.4] w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-espresso/70 to-transparent" />
                {active && (
                  <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-clay text-paper">
                    <Check size={14} />
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-1.5 text-center text-[12px] font-semibold text-paper">
                  {t.name}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

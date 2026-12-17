import { NavLink } from 'react-router-dom'
import { Home, Star, BookOpen, BookOpenText, LayoutGrid } from 'lucide-react'
import { haptic } from '../lib/storage'

const items = [
  { to: '/more', label: 'المزيد', Icon: LayoutGrid },
  { to: '/mushaf', label: 'المصحف', Icon: BookOpenText },
  { to: '/', label: 'الرئيسية', Icon: Home, center: true },
  { to: '/favorites', label: 'المفضلة', Icon: Star },
  { to: '/library', label: 'المكتبة', Icon: BookOpen },
]

export default function BottomNav() {
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center">
      <div className="pointer-events-auto mb-3 w-full max-w-[460px] px-4">
        <div className="flex items-center justify-around rounded-[26px] border border-line/70 bg-paper px-2 py-2 shadow-soft">
          {items.map(({ to, label, Icon, center }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => haptic()}
              className="group flex flex-1 flex-col items-center gap-1 py-1"
            >
              {({ isActive }) => (
                <>
                  <span
                    className={[
                      'flex h-9 w-9 items-center justify-center rounded-full transition',
                      center && isActive
                        ? 'bg-gradient-to-b from-gold to-clay text-paper shadow-md'
                        : isActive
                          ? 'text-clay'
                          : 'text-mute group-hover:text-ink',
                    ].join(' ')}
                  >
                    <Icon size={21} strokeWidth={isActive ? 2.3 : 1.8} />
                  </span>
                  <span
                    className={[
                      'text-[11px] transition',
                      isActive ? 'font-semibold text-ink' : 'text-mute',
                    ].join(' ')}
                  >
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  )
}

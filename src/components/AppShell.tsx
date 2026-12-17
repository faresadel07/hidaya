import { Outlet, useLocation } from 'react-router-dom'
import BottomNav from './BottomNav'
import { useReminderScheduler } from '../lib/reminders'
import { useTheme } from '../lib/theme'

export default function AppShell() {
  const location = useLocation()
  const { theme, dark } = useTheme()
  useReminderScheduler()

  const veil = dark
    ? `rgba(14,11,8,${Math.min(0.84, theme.veil + 0.26)})`
    : `rgba(250,247,242,${theme.veil})`

  return (
    <div className="relative isolate mx-auto flex min-h-dvh w-full max-w-[460px] flex-col bg-cream shadow-[0_0_60px_-20px_rgba(43,38,34,0.25)]">
      {/* Themed backdrop: the chosen image fills the whole screen (fixed),
          constrained to the app frame so it is never zoomed on desktop. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-y-0 left-1/2 -z-10 w-full max-w-[460px] -translate-x-1/2"
      >
        <img src={theme.url} alt="" className="h-full w-full select-none object-cover" />
        <div className="absolute inset-0" style={{ backgroundColor: veil }} />
      </div>

      <main key={location.pathname} className="flex-1 animate-page-in pb-28">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}

import { t } from '../lib/i18n'
import { BookOpen, Sun, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { num } from '../lib/format'
import { social } from '../lib/social'
import { useStore } from '../lib/store'
import { Glide } from './Glide'
import { Beads } from './icons'

const TABS = [
  { to: '/', label: t('اليوم'), Icon: Sun },
  { to: '/mushaf', label: t('المصحف'), Icon: BookOpen },
  { to: '/adhkar', label: t('الأذكار'), Icon: Beads },
  { to: '/friends', label: t('الصحبة'), Icon: Users },
] as const

/** `onAgain`: pressing the tab already open brings its screen back to the top, or its bars back. */
export function TabBar({ path, onAgain }: { path: string; onAgain: () => void }) {
  const unread = useStore(social).state?.friends.reduce((n, f) => n + f.unread, 0) ?? 0
  return (
    <Glide as="nav" clear className="tabs liquid" label={t('الأقسام')} index={TABS.findIndex((x) => x.to === path)}>
      {TABS.map(({ to, label, Icon }) => {
        const on = path === to
        return (
          <Link
            key={to}
            to={to}
            data-g
            aria-current={on ? 'page' : undefined}
            onClick={(e) => {
              if (!on || e.metaKey || e.ctrlKey) return
              e.preventDefault()
              onAgain()
            }}
          >
            <Icon size={23} strokeWidth={on ? 2.3 : 2} />
            <span className="label">{label}</span>
            {to === '/friends' && unread > 0 && (
              <span className="dot">
                {num(unread)}
                <span className="sr">{t(' جديد')}</span>
              </span>
            )}
          </Link>
        )
      })}
    </Glide>
  )
}

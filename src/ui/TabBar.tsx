import { t } from '../lib/i18n'
import { BookOpen, Sun, Users } from 'lucide-react'
import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { num } from '../lib/format'
import { social } from '../lib/social'
import { useStore } from '../lib/store'
import { Beads } from './icons'

const TABS = [
  { to: '/', label: t('اليوم'), Icon: Sun },
  { to: '/mushaf', label: t('المصحف'), Icon: BookOpen },
  { to: '/adhkar', label: t('الأذكار'), Icon: Beads },
  { to: '/friends', label: t('الصحبة'), Icon: Users },
] as const

export function TabBar({ path }: { path: string }) {
  const unread = useStore(social).state?.friends.reduce((n, f) => n + f.unread, 0) ?? 0
  return (
    <nav className="tabs glass" aria-label={t('الأقسام')}>
      {TABS.map(({ to, label, Icon }) => {
        const on = path === to
        return (
          <Link key={to} to={to} aria-current={on ? 'page' : undefined}>
            {on && <motion.span layoutId="lozenge" className="lozenge" transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }} />}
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
    </nav>
  )
}

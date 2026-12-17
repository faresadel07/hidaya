import { useEffect } from 'react'
import { usePersistentState } from './storage'

export interface ReminderConfig {
  enabled: boolean
  time: string // "HH:MM"
}
export interface ReminderSettings {
  morning: ReminderConfig
  evening: ReminderConfig
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  morning: { enabled: false, time: '06:30' },
  evening: { enabled: false, time: '17:30' },
}

export function useReminderSettings() {
  return usePersistentState<ReminderSettings>('reminders', DEFAULT_REMINDERS)
}

export function notificationPermission(): NotificationPermission {
  if (typeof Notification === 'undefined') return 'denied'
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof Notification === 'undefined') return 'denied'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

export async function fireNotification(title: string, body: string, tag?: string) {
  if (notificationPermission() !== 'granted') return
  const opts: NotificationOptions = {
    body,
    tag,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    dir: 'rtl',
    lang: 'ar',
  }
  try {
    const reg = await navigator.serviceWorker?.ready
    if (reg) {
      await reg.showNotification(title, opts)
      return
    }
  } catch {
    /* fall through */
  }
  try {
    new Notification(title, opts)
  } catch {
    /* unsupported */
  }
}

function msUntil(time: string): number {
  const [h, m] = time.split(':').map(Number)
  const now = new Date()
  const target = new Date(now)
  target.setHours(h, m, 0, 0)
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1)
  return target.getTime() - now.getTime()
}

const DAY = 24 * 60 * 60 * 1000

/**
 * Schedules foreground reminders while the app is open.
 * (Always-on background reminders arrive with the account phase.)
 */
export function useReminderScheduler() {
  const [settings] = useReminderSettings()

  useEffect(() => {
    if (notificationPermission() !== 'granted') return
    const timers: ReturnType<typeof setTimeout>[] = []

    const schedule = (cfg: ReminderConfig, title: string, body: string, tag: string) => {
      if (!cfg.enabled) return
      const run = () => {
        void fireNotification(title, body, tag)
        timers.push(setTimeout(run, DAY))
      }
      timers.push(setTimeout(run, msUntil(cfg.time)))
    }

    schedule(settings.morning, 'أذكار الصباح', 'حصّن يومك بأذكار الصباح', 'morning')
    schedule(settings.evening, 'أذكار المساء', 'اطمئن قلبك بأذكار المساء', 'evening')

    return () => timers.forEach(clearTimeout)
  }, [settings])
}

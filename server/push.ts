import { sendNotification } from 'web-push'
import type { Db } from './db.js'

export interface PushConfig {
  publicKey: string
  privateKey: string
  subject: string
}
export interface PushNote {
  title: string
  body: string
  url: string
  tag: string
}
export type Notify = (userId: string, note: PushNote) => Promise<void>

/** Only real browser push services. Without this list the server could be made to call any address. */
const HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/]

export function isPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 1000) return false
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && !u.port && !u.username && HOSTS.some((h) => h.test(u.hostname))
  } catch {
    return false
  }
}

export function createNotifier(db: Db, config: PushConfig | null): Notify {
  if (!config) return async () => {}
  return async (userId, note) => {
    const subs = await db.query<{ endpoint: string; p256dh: string; auth: string }>(
      'select endpoint, p256dh, auth from push_subscriptions where user_id = $1',
      [userId],
    )
    await Promise.all(
      subs.map(async (s) => {
        try {
          await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(note), {
            vapidDetails: { subject: config.subject, publicKey: config.publicKey, privateKey: config.privateKey },
            TTL: 60 * 60 * 12,
            timeout: 5000,
          })
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode
          // The browser dropped this subscription, so forget it.
          if (status === 404 || status === 410) await db.query('delete from push_subscriptions where endpoint = $1', [s.endpoint])
          else console.error('push failed', status ?? (error as Error).message)
        }
      }),
    )
  }
}

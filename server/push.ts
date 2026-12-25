import type { Firestore } from 'firebase-admin/firestore'
import { sendNotification } from 'web-push'
import type { PushDoc } from './store.js'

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

export function createNotifier(db: Firestore, config: PushConfig | null): Notify {
  if (!config) return async () => {}
  const ring: Notify = async (userId, note) => {
    const subs = await db.collection('push').where('user', '==', userId).get()
    await Promise.all(
      subs.docs.map(async (doc) => {
        const s = doc.data() as PushDoc
        try {
          await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(note), {
            vapidDetails: { subject: config.subject, publicKey: config.publicKey, privateKey: config.privateKey },
            TTL: 60 * 60 * 12,
            timeout: 5000,
          })
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode
          // The browser dropped this subscription, so forget it.
          if (status === 404 || status === 410) await doc.ref.delete()
          else console.error('push failed', status ?? (error as Error).message)
        }
      }),
    )
  }
  // The gift is already kept by now. A phone that could not be told must not turn it into an error.
  return (userId, note) => ring(userId, note).catch((error: unknown) => console.error('push failed', (error as Error).message))
}

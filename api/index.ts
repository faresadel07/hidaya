import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app'
import { initializeFirestore } from 'firebase-admin/firestore'
import { createHash } from 'node:crypto'
import { createGoogle } from '../server/google.js'
import { handle, type Env } from '../server/handler.js'

const ORIGIN = 'https://hidaya-pearl.vercel.app'

let ready: Env | undefined

function start(): Env {
  const { FIREBASE_SERVICE_ACCOUNT, FIREBASE_API_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET } = process.env
  if (!FIREBASE_SERVICE_ACCOUNT || !FIREBASE_API_KEY || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) throw new Error('The Firebase settings are missing')
  const key = JSON.parse(FIREBASE_SERVICE_ACCOUNT) as ServiceAccount & { private_key: string }
  const app: App = getApps()[0] ?? initializeApp({ credential: cert(key) })
  return {
    // Plain requests instead of a long-lived channel: quicker to start in a function.
    db: initializeFirestore(app, { preferRest: true }),
    google: createGoogle({ clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, apiKey: FIREBASE_API_KEY }, async () => (await import('firebase-admin/auth')).getAuth(app)),
    origin: ORIGIN,
    // Signs the cookies. A new service account key therefore signs everyone out.
    secret: createHash('sha256').update(`hidaya sessions ${key.private_key}`).digest('hex'),
    push: VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT ? { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject: VAPID_SUBJECT } : null,
    cronSecret: CRON_SECRET,
  }
}

/** Out of its daily allowance the database asks to be tried again a minute later. The phone gives up at 15 seconds. */
const PATIENCE = 12_000

async function run(req: Request): Promise<Response> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    ready ??= start()
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('the database did not answer in time')), PATIENCE)
    })
    return await Promise.race([handle(req, ready), late])
  } catch (error) {
    // Only the reason: a parse error could quote part of the key.
    console.error('unavailable:', error instanceof SyntaxError ? 'FIREBASE_SERVICE_ACCOUNT is not JSON' : (error as Error).message)
    if (/[/=]auth[/%]/.test(req.url) && req.method === 'GET') return new Response(null, { status: 302, headers: { location: '/friends?signin=failed', 'cache-control': 'no-store' } })
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } })
  } finally {
    clearTimeout(timer)
  }
}

export { run as DELETE, run as GET, run as PATCH, run as POST }

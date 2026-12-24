import { neon } from '@neondatabase/serverless'
import { migrate, type Db, type Row } from '../server/db.js'
import { handle } from '../server/handler.js'

let ready: Promise<Db> | undefined

function connect(): Promise<Db> {
  ready ??= (async () => {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error('DATABASE_URL is not set')
    const sql = neon(url)
    const db: Db = { query: async <T extends Row>(text: string, params: unknown[] = []) => (await sql.query(text, params)) as T[] }
    await migrate(db)
    return db
  })().catch((error: unknown) => {
    ready = undefined
    throw error
  })
  return ready
}

async function run(req: Request): Promise<Response> {
  try {
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET } = process.env
    const push =
      VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT
        ? { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject: VAPID_SUBJECT }
        : null
    return await handle(req, { db: await connect(), push, cronSecret: CRON_SECRET })
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'unavailable' }, { status: 503 })
  }
}

export { run as DELETE, run as GET, run as PATCH, run as POST }

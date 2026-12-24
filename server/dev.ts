import type { IncomingMessage } from 'node:http'
import { PGlite } from '@electric-sql/pglite'
import type { Plugin } from 'vite'
import { generateVAPIDKeys } from 'web-push'
import { migrate, type Db, type Row } from './db.js'
import { handle, type Env } from './handler.js'

export function localDb(pg: PGlite): Db {
  return { query: async <T extends Row>(sql: string, params: unknown[] = []) => (await pg.query<T>(sql, params)).rows }
}

const read = (req: IncomingMessage) =>
  new Promise<Buffer>((resolve, reject) => {
    const parts: Buffer[] = []
    req.on('data', (c: Buffer) => parts.push(c))
    req.on('end', () => resolve(Buffer.concat(parts)))
    req.on('error', reject)
  })

/** Runs the same API inside `npm run dev` and `npm run preview`, on an embedded Postgres in .local-db. */
export function localApi(): Plugin {
  let env: Promise<Env> | undefined
  const start = async (): Promise<Env> => {
    const db = localDb(new PGlite('.local-db'))
    await migrate(db)
    const keys = generateVAPIDKeys()
    return { db, push: { ...keys, subject: 'https://github.com/faresadel07/hidaya' }, cronSecret: 'local' }
  }
  type Use = { use(path: string, fn: (req: IncomingMessage, res: import('node:http').ServerResponse) => void): unknown }
  const mount = (app: Use) =>
    app.use('/api', (req, res) => {
      void (async () => {
        env ??= start()
        const body = req.method === 'GET' ? undefined : await read(req)
        const headers = new Headers()
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
        headers.set('x-forwarded-for', req.socket.remoteAddress ?? 'local')
        const reply = await handle(
          new Request(`http://localhost/api${req.url ?? ''}`, { method: req.method, headers, body: body?.length ? new Uint8Array(body) : undefined }),
          await env,
        )
        res.writeHead(reply.status, Object.fromEntries(reply.headers))
        res.end(await reply.text())
      })().catch((error: unknown) => {
        console.error(error)
        res.writeHead(500).end()
      })
    })
  return {
    name: 'hidaya-local-api',
    configureServer: (server) => void mount(server.middlewares),
    configurePreviewServer: (server) => void mount(server.middlewares),
  }
}

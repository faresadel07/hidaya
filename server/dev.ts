import type { IncomingMessage } from 'node:http'
import { Firestore } from 'firebase-admin/firestore'
import { OAuth2Client } from 'google-auth-library'
import type { Plugin } from 'vite'
import { generateVAPIDKeys } from 'web-push'
import type { Google } from './google.js'
import { handle, type Env } from './handler.js'

/** The emulator, reached by the same kind of requests as the real database, and as its owner. */
export function localFirestore(): Firestore {
  const auth = new OAuth2Client()
  auth.setCredentials({ access_token: 'owner', expiry_date: Date.now() + 1e12 })
  return new Firestore({ projectId: 'demo-hidaya', preferRest: true, auth })
}

/** Stands in for Google on this computer. The code is the account, and whoever `person` names is signed in. */
export const pretend = (person: () => string): Google => ({
  page: ({ state, back }) => `${back}?${new URLSearchParams({ state, code: person() })}`,
  person: (code) => Promise.resolve({ id: `dev${Buffer.from(code).toString('hex')}`, name: code }),
  forget: () => Promise.resolve(),
})

const read = (req: IncomingMessage) =>
  new Promise<Buffer>((resolve, reject) => {
    const parts: Buffer[] = []
    req.on('data', (c: Buffer) => parts.push(c))
    req.on('end', () => resolve(Buffer.concat(parts)))
    req.on('error', reject)
  })

/** Runs the same API inside `npm run dev` and `npm run preview`, on the Firestore emulator. */
export function localApi(): Plugin {
  let base: Omit<Env, 'origin' | 'google'> | undefined
  const start = () => ({
    db: localFirestore(),
    push: { ...generateVAPIDKeys(), subject: 'https://github.com/faresadel07/hidaya' },
    secret: 'local',
    cronSecret: 'local',
  })
  type Use = { use(path: string, fn: (req: IncomingMessage, res: import('node:http').ServerResponse) => void): unknown }
  const mount = (app: Use) =>
    app.use('/api', (req, res) => {
      void (async () => {
        if (!process.env.FIRESTORE_EMULATOR_HOST) {
          res.writeHead(503, { 'content-type': 'application/json' }).end('{"error":"unavailable"}')
          return
        }
        base ??= start()
        const body = req.method === 'GET' ? undefined : await read(req)
        const headers = new Headers()
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
        headers.set('x-forwarded-for', req.socket.remoteAddress ?? 'local')
        // A test picks who signs in with the cookie `as`.
        const as = /(?:^|; )as=([^;]+)/.exec(req.headers.cookie ?? '')?.[1]
        const reply = await handle(
          new Request(`http://localhost/api${req.url ?? ''}`, { method: req.method, headers, body: body?.length ? new Uint8Array(body) : undefined }),
          { ...base, origin: `http://${req.headers.host}`, google: pretend(() => decodeURIComponent(as ?? 'فارس')) },
        )
        const out: Record<string, string | string[]> = Object.fromEntries(reply.headers)
        if (reply.headers.getSetCookie().length) out['set-cookie'] = reply.headers.getSetCookie()
        res.writeHead(reply.status, out)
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

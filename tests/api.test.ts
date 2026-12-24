import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { beforeEach, expect, test } from 'vitest'
import type { Message, State } from '../shared/api.js'
import { migrate, type Db } from '../server/db.js'
import { localDb } from '../server/dev.js'
import { cleanName, handle, randomCode } from '../server/handler.js'
import { isPushEndpoint, type PushNote } from '../server/push.js'

let db: Db
let now: Date
let notes: { user: string; note: PushNote }[]

const call = async (method: string, path: string, token?: string, body?: unknown, ip = '1.1.1.1') => {
  const res = await handle(
    new Request(`http://x/api${path}`, {
      method,
      headers: { 'x-forwarded-for': ip, ...(token && { authorization: `Bearer ${token}` }), ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { db, push: null, cronSecret: 'secret', now: () => now, notify: async (user, note) => void notes.push({ user, note }) },
  )
  return { status: res.status, data: (await res.json()) as never }
}
const register = async (name: string) => (await call('POST', '/register', undefined, { name, tz: 'Asia/Amman' })).data as { token: string; state: State }
const send = (token: string, friend: string, ref = 'q:2:255-255', id = randomUUID()) => call('POST', '/send', token, { ref, to: [{ id, friend }] })
const friends = async () => {
  const [a, b] = [await register('فارس'), await register('سيف')]
  await call('POST', '/join', b.token, { code: a.state.me.invite })
  return { a, b, A: a.state.me.id, B: b.state.me.id }
}

beforeEach(async () => {
  db = localDb(new PGlite())
  await migrate(db)
  await migrate(db)
  now = new Date('2026-12-24T10:00:00Z')
  notes = []
})

test('invite, send, read, react', async () => {
  const { a, b, A, B } = await friends()
  expect(notes).toMatchObject([{ user: A, note: { title: 'سيف' } }])
  expect((await call('GET', `/invite/${a.state.me.invite}`)).data).toMatchObject({ name: 'فارس' })

  const id = randomUUID()
  const sent = (await send(a.token, B, 'q:94:5-6', id)).data as State
  expect(sent.friends[0].streak).toEqual({ count: 0, mine: true, theirs: false, atRisk: false })
  expect(sent.me).toMatchObject({ streak: 1, sentToday: true })
  await send(a.token, B, 'q:94:5-6', id)

  const view = (await call('GET', '/state', b.token)).data as State
  expect(view.friends[0]).toMatchObject({ unread: 1, last: { ref: 'q:94:5-6', mine: false } })
  const { messages } = (await call('GET', `/friends/${A}/messages`, b.token)).data as { messages: Message[] }
  expect(messages).toHaveLength(1)
  expect((await call('POST', `/messages/${id}/react`, a.token, { reaction: 'amin' })).status).toBe(404)
  expect((await call('POST', `/messages/${id}/react`, b.token, { reaction: 'hello' })).status).toBe(400)
  expect((await call('POST', `/messages/${id}/react`, b.token, { reaction: 'amin' })).status).toBe(200)
  await call('POST', `/friends/${A}/seen`, b.token)
  expect(((await call('GET', '/state', b.token)).data as State).friends[0].unread).toBe(0)
  const after = (await call('GET', `/friends/${B}/messages`, a.token)).data as { messages: Message[] }
  expect(after.messages[0]).toMatchObject({ mine: true, read: true, reaction: 'amin' })
})

test('the streak grows when both send, waits during today, and ends after a missed day', async () => {
  const { a, b, A, B } = await friends()
  const count = async () => ((await call('GET', '/state', a.token)).data as State).friends[0].streak
  for (let d = 0; d < 3; d++) {
    await send(a.token, B)
    await send(b.token, A)
    expect((await count()).count).toBe(d + 1)
    now = new Date(now.getTime() + 86_400_000)
  }
  expect(await count()).toEqual({ count: 3, mine: false, theirs: false, atRisk: true })
  const cron = await handle(new Request('http://x/api/cron', { headers: { authorization: 'Bearer secret' } }), {
    db, push: null, cronSecret: 'secret', now: () => now, notify: async (user, note) => void notes.push({ user, note }),
  })
  expect(await cron.json()).toEqual({ reminded: 2 })
  now = new Date(now.getTime() + 86_400_000)
  expect((await count()).count).toBe(0)
})

test('days change at midnight in Amman, not UTC', async () => {
  const { a, b, A, B } = await friends()
  now = new Date('2026-12-24T20:30:00Z') // 23:30 on the 24th
  await send(a.token, B)
  now = new Date('2026-12-24T21:30:00Z') // 00:30 on the 25th
  await send(b.token, A)
  expect(((await call('GET', '/state', a.token)).data as State).friends[0].streak).toMatchObject({ count: 0, mine: false, theirs: true })
})

test('undo works for two minutes and only for the sender', async () => {
  const { a, b, B } = await friends()
  const [x, y] = [randomUUID(), randomUUID()]
  await send(a.token, B, 'h:3053', x)
  expect((await call('DELETE', `/messages/${x}`, b.token)).status).toBe(404)
  expect(((await call('DELETE', `/messages/${x}`, a.token)).data as State).me.sentToday).toBe(false)
  await send(a.token, B, 'h:3053', y)
  now = new Date(now.getTime() + 121_000)
  expect((await call('DELETE', `/messages/${y}`, a.token)).status).toBe(409)
})

test('strangers and invented content are refused', async () => {
  const { a, B } = await friends()
  const c = await register('غريب')
  expect((await send(c.token, B)).status).toBe(403)
  expect((await call('GET', `/friends/${B}/messages`, c.token)).status).toBe(403)
  expect((await call('POST', `/friends/${B}/seen`, c.token)).status).toBe(403)
  expect((await call('DELETE', `/friends/${B}`, c.token)).status).toBe(403)
  for (const ref of ['q:2:287-287', 'q:115:1-1', 'q:2:1-11', 'q:2:5-4', 'd:morning/nope', 'd:constructor/x', 's:__proto__', 'h:1', 'hello', 5, null])
    expect((await send(a.token, B, ref as string)).status).toBe(400)
  expect((await call('GET', '/state')).status).toBe(401)
  expect((await call('GET', '/state', randomCode(32))).status).toBe(401)
  expect((await call('POST', '/join', a.token, { code: a.state.me.invite })).status).toBe(400)
  expect((await call('GET', '/invite/zzzzzzzzzz')).status).toBe(404)
  expect((await call('GET', '/cron', 'x'.repeat(32))).status).toBe(401)
  expect((await call('GET', '/nope')).status).toBe(404)
  expect((await handle(new Request('http://x/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }), { db, push: null })).status).toBe(400)
})

test('leaving removes everything; accounts can be renamed and deleted', async () => {
  const { a, b, A, B } = await friends()
  await send(a.token, B)
  expect(((await call('PATCH', '/me', a.token, { name: '  أبو   عادل ', hue: 40 })).data as State).me).toMatchObject({ name: 'أبو عادل', hue: 40 })
  const old = a.state.me.invite
  await call('PATCH', '/me', a.token, { newInvite: true })
  expect((await call('GET', `/invite/${old}`)).status).toBe(404)
  expect(((await call('DELETE', `/friends/${A}`, b.token)).data as State).friends).toEqual([])
  expect(await db.query('select * from messages')).toEqual([])
  await call('DELETE', '/me', a.token)
  expect((await call('GET', '/state', a.token)).status).toBe(401)
})

test('limits, tokens at rest, names and push addresses', async () => {
  const codes = []
  for (let i = 0; i < 9; i++) codes.push((await call('POST', '/register', undefined, { name: 'x' }, '9.9.9.9')).status)
  expect(codes.at(-2)).toBe(201)
  expect(codes.at(-1)).toBe(429)
  const { token } = await register('x')
  expect(JSON.stringify(await db.query('select * from users'))).not.toContain(token)
  expect(cleanName('\u202Eabc\u200B')).toBe('abc')
  expect(cleanName('   ')).toBeNull()
  expect(cleanName('ا'.repeat(25))).toBeNull()
  expect(isPushEndpoint('https://web.push.apple.com/abc')).toBe(true)
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/', 'https://127.0.0.1/', 'https://fcm.googleapis.com:8080/x'])
    expect(isPushEndpoint(bad)).toBe(false)
})

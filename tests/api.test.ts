import type { Firestore } from 'firebase-admin/firestore'
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Message, State } from '../shared/api.js'
import { dayIn } from '../shared/streak.js'
import { localFirestore, pretend } from '../server/dev.js'
import { createGoogle } from '../server/google.js'
import { cleanName, handle, randomCode, type Env } from '../server/handler.js'
import { createNotifier, isPushEndpoint, type PushNote } from '../server/push.js'

const HOST = process.env.FIRESTORE_EMULATOR_HOST
if (!HOST) throw new Error('These tests need the Firestore emulator: npm run test:api')
const db = localFirestore()
const ORIGIN = 'https://hidaya.test'

let now: Date
let notes: { user: string; note: PushNote }[]
let who = ''
const env = (more: Partial<Env> = {}): Env => ({
  db, google: pretend(() => who), origin: ORIGIN, secret: 'test', push: null, cronSecret: 'secret', now: () => now,
  notify: async (user, note) => void notes.push({ user, note }), ...more,
})
const raw = (method: string, path: string, headers: Record<string, string> = {}, body?: string, more?: Partial<Env>) =>
  handle(new Request(`${ORIGIN}/api${path}`, { method, headers: { host: 'hidaya.test', 'x-forwarded-for': '1.1.1.1', ...headers }, body }), env(more))
const call = async (method: string, path: string, cookie?: string, body?: unknown) => {
  const res = await raw(method, path, { ...(cookie && { cookie }), ...(body !== undefined && { 'content-type': 'application/json' }) }, body === undefined ? undefined : JSON.stringify(body))
  return { status: res.status, data: (await res.json()) as never }
}
const jar = (res: Response) => res.headers.getSetCookie().map((c) => c.split(';')[0]).filter((c) => !c.endsWith('=')).join('; ')
const signIn = async (name: string, query = '?tz=Asia/Amman', more?: Partial<Env>) => {
  who = name
  const start = await raw('GET', `/auth/google${query}`, {}, undefined, more)
  const back = new URL(start.headers.get('location')!)
  const end = await raw('GET', back.pathname.replace('/api', '') + back.search, { cookie: jar(start) }, undefined, more)
  return { start, back, end, token: jar(end), to: end.headers.get('location') }
}
const register = async (name: string) => {
  const { token } = await signIn(name)
  return { token, state: (await call('GET', '/state', token)).data as State }
}
const send = (token: string, friend: string, ref = 'q:2:255-255', id = randomUUID()) => call('POST', '/send', token, { ref, to: [{ id, friend }] })
const friends = async () => {
  const [a, b] = [await register('فارس'), await register('سيف')]
  await call('POST', '/join', b.token, { code: a.state.me.invite })
  return { a, b, A: a.state.me.id, B: b.state.me.id }
}
const get = async (token: string) => (await call('GET', '/state', token)).data as State
const thread = async (token: string, friend: string, before = '') => ((await call('GET', `/friends/${friend}/messages${before && `?before=${before}`}`, token)).data as { messages: Message[] }).messages
const everything = async () => {
  const all = await Promise.all(['users', 'invites', 'pairs', 'push', 'gone'].map((c) => db.collection(c).get()))
  return [...all.flatMap((q) => q.docs), ...(await db.collectionGroup('messages').get()).docs]
}
let day = 0
// Changes that wait for one another take their time on the emulator.
vi.setConfig({ testTimeout: 30_000 })

beforeEach(async () => {
  await fetch(`http://${HOST}/emulator/v1/projects/demo-hidaya/databases/(default)/documents`, { method: 'DELETE' })
  // Another day for each test, so the limits kept in memory start afresh.
  now = new Date(Date.parse('2026-12-24T10:00:00Z') + 7 * 86_400_000 * day++)
  notes = []
})
afterEach(() => vi.unstubAllGlobals())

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
  expect((await call('POST', `/friends/${B}/messages/${id}/react`, a.token, { reaction: 'amin' })).status).toBe(404)
  expect((await call('POST', `/friends/${A}/messages/${id}/react`, b.token, { reaction: 'hello' })).status).toBe(400)
  expect((await call('POST', `/friends/${A}/messages/${id}/react`, b.token, { reaction: 'amin' })).status).toBe(200)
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
  const cron = await raw('GET', '/cron', { authorization: 'Bearer secret' })
  expect(await cron.json()).toEqual({ reminded: 2 })
  now = new Date(now.getTime() + 86_400_000)
  expect((await count()).count).toBe(0)
})

test('days change at midnight in Amman, not UTC', async () => {
  const { a, b, A, B } = await friends()
  const at = (time: string) => new Date(`${now.toISOString().slice(0, 10)}T${time}Z`)
  now = at('20:30:00') // 23:30 in Amman
  await send(a.token, B)
  now = at('21:30:00') // 00:30 the next day
  await send(b.token, A)
  expect(((await call('GET', '/state', a.token)).data as State).friends[0].streak).toMatchObject({ count: 0, mine: false, theirs: true })
})

test('undo works for two minutes and only for the sender', async () => {
  const { a, b, A, B } = await friends()
  const [x, y] = [randomUUID(), randomUUID()]
  await send(a.token, B, 'h:3053', x)
  expect((await call('DELETE', `/friends/${A}/messages/${x}`, b.token)).status).toBe(404)
  expect(((await call('DELETE', `/friends/${B}/messages/${x}`, a.token)).data as State).me.sentToday).toBe(false)
  await send(a.token, B, 'h:3053', y)
  now = new Date(now.getTime() + 121_000)
  expect((await call('DELETE', `/friends/${B}/messages/${y}`, a.token)).status).toBe(409)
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
  expect((await call('GET', '/state', `__Host-hidaya=${B}.${randomCode(24)}.${randomCode(43)}`)).status).toBe(401)
  expect((await call('POST', '/join', a.token, { code: a.state.me.invite })).status).toBe(400)
  expect((await call('GET', '/invite/zzzzzzzzzz')).status).toBe(404)
  expect((await raw('GET', '/cron', { authorization: 'Bearer x' })).status).toBe(401)
  expect((await call('GET', '/nope')).status).toBe(404)
  expect((await raw('POST', '/send', { cookie: a.token, 'content-type': 'application/json' }, '{')).status).toBe(400)
})

test('leaving removes everything; accounts can be renamed and deleted', async () => {
  const { a, b, A, B } = await friends()
  await send(a.token, B)
  expect(((await call('PATCH', '/me', a.token, { name: '  أبو   عادل ', hue: 40 })).data as State).me).toMatchObject({ name: 'أبو عادل', hue: 40 })
  const old = a.state.me.invite
  await call('PATCH', '/me', a.token, { newInvite: true })
  expect((await call('GET', `/invite/${old}`)).status).toBe(404)
  expect(((await call('DELETE', `/friends/${A}`, b.token)).data as State).friends).toEqual([])
  expect((await db.collectionGroup('messages').get()).size).toBe(0)
  await call('DELETE', '/me', a.token)
  expect((await call('GET', '/state', a.token)).status).toBe(401)
})

test('names and push addresses', () => {
  expect(cleanName('\u202Eabc\u200B')).toBe('abc')
  expect(cleanName('   ')).toBeNull()
  expect(cleanName('ا'.repeat(25))).toBeNull()
  expect(isPushEndpoint('https://web.push.apple.com/abc')).toBe(true)
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/', 'https://127.0.0.1/', 'https://fcm.googleapis.com:8080/x'])
    expect(isPushEndpoint(bad)).toBe(false)
})

test('signing in: the cookie, the way back, and the same account on two phones', async () => {
  const code = 'abcdefghjk'
  const first = await signIn('أبو عادل', `?to=/join/${code}&tz=Europe/Dublin`)
  expect(first.back.origin + first.back.pathname).toBe(`${ORIGIN}/api/auth/callback`)
  expect(first.to).toBe(`/join/${code}?signin=ok`)
  for (const c of [...first.start.headers.getSetCookie(), ...first.end.headers.getSetCookie()]) expect(c).toMatch(/^__Host-.+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/)
  const second = await signIn('أبو عادل')
  const [x, y] = [await get(first.token), await get(second.token)]
  expect(y.me).toEqual(x.me)
  expect(x.me.name).toBe('أبو عادل')
  expect((await db.collection('users').doc(x.me.id).get()).get('tz')).toBe('Europe/Dublin')
  // Leaving on one phone does not touch the other.
  expect((await call('POST', '/auth/out', first.token, {})).status).toBe(200)
  expect((await call('GET', '/state', first.token)).status).toBe(401)
  expect((await call('GET', '/state', second.token)).status).toBe(200)
  // The oldest of too many devices is signed out, never the newest.
  let last = ''
  for (let i = 0; i < 11; i++) {
    now = new Date(now.getTime() + 86_400_000)
    last = (await signIn('أبو عادل')).token
  }
  expect((await call('GET', '/state', second.token)).status).toBe(401)
  expect((await call('GET', '/state', last)).status).toBe(200)
})

test('signing in: everything that should fail does', async () => {
  who = 'someone'
  const start = await raw('GET', '/auth/google?to=https://evil.com')
  const back = new URL(start.headers.get('location')!)
  const callback = (query: string, cookie = jar(start), more?: Partial<Env>) => raw('GET', `/auth/callback?${query}`, { cookie }, undefined, more).then((r) => [r.headers.get('location'), jar(r)])
  const state = back.searchParams.get('state')!
  expect(await callback(`code=x&state=${randomCode(32)}`)).toEqual(['/friends?signin=failed', ''])
  expect(await callback(`code=x&state=${state}`, '')).toEqual(['/friends?signin=failed', ''])
  expect(await callback('code=x')).toEqual(['/friends?signin=failed', ''])
  expect(await callback(`state=${state}`)).toEqual(['/friends?signin=failed', ''])
  expect(await callback(`state=${state}&error=access_denied`)).toEqual(['/friends?signin=cancelled', ''])
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const broken = { ...pretend(() => ''), person: () => Promise.reject(new Error('no')) }
  expect(await callback(`code=x&state=${state}`, undefined, { google: broken })).toEqual(['/friends?signin=failed', ''])
  quiet.mockRestore()
  expect(await everything()).toEqual([])
  for (const to of ['//evil.com', '/\\evil.com', '/friends/../x', '/join/short', '/join/abcdefghjk?x=1']) expect((await signIn('someone', `?to=${encodeURIComponent(to)}`)).to).toBe('/friends?signin=ok')
  const loud = vi.spyOn(console, 'error').mockImplementation(() => {})
  const down = { google: { ...pretend(() => ''), page: () => { throw new Error('down') } } }
  expect((await raw('GET', '/auth/google', {}, undefined, down)).headers.get('location')).toBe('/friends?signin=failed')
  loud.mockRestore()
  // Another address of the same site moves over to the main one first, and cannot loop.
  expect((await raw('GET', '/auth/google?to=/friends', { host: 'other.test' })).headers.get('location')).toBe(`${ORIGIN}/api/auth/google?moved=1&to=%2Ffriends`)
  expect((await raw('GET', '/auth/google?moved=1', { host: 'other.test' })).headers.get('location')).toContain('/auth/callback')
})

test('Google and Firebase are asked in the right way', async () => {
  const asked: { url: string; body: URLSearchParams | Record<string, unknown> }[] = []
  let fine = true
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    asked.push({ url, body: typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : (init.body as URLSearchParams) })
    if (!fine) return Response.json({ error: { message: 'USER_DISABLED' } }, { status: 400 })
    return Response.json(url.includes('oauth2') ? { id_token: 'a.b+c' } : { localId: 'Uid123456', displayName: 'Faris' })
  })
  const google = createGoogle({ clientId: 'id', clientSecret: 'hush', apiKey: 'k' }, () => Promise.reject(new Error('unused')))
  const page = new URL(google.page({ state: 's', challenge: 'c', back: `${ORIGIN}/api/auth/callback` }))
  expect(Object.fromEntries(page.searchParams)).toMatchObject({ client_id: 'id', response_type: 'code', scope: 'openid email profile', state: 's', code_challenge: 'c', code_challenge_method: 'S256' })
  expect(page.href).not.toContain('hush')
  expect(await google.person('code', 'verifier', 'back')).toEqual({ id: 'Uid123456', name: 'Faris' })
  expect(Object.fromEntries(asked[0].body as URLSearchParams)).toEqual({ grant_type: 'authorization_code', code: 'code', code_verifier: 'verifier', redirect_uri: 'back', client_id: 'id', client_secret: 'hush' })
  expect(asked[1].url).toBe('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=k')
  expect(asked[1].body).toMatchObject({ postBody: 'id_token=a.b%2Bc&providerId=google.com', returnSecureToken: true })
  fine = false
  await expect(google.person('code', 'verifier', 'back')).rejects.toThrow('USER_DISABLED')
})

test('a forged cookie never reaches the database, and other sites cannot act for anyone', async () => {
  const { a, B } = await friends()
  const deaf = { db: new Proxy({} as Firestore, { get: () => { throw new Error('asked') } }) }
  const [uid, device, mac] = a.token.split('=')[1].split('.')
  for (const c of [`${B}.${device}.${mac}`, `${uid}.${randomCode(24)}.${mac}`, `${uid}.${device}.`, `${uid}.${device}`, '', '..', `${uid}.${device}.${'é'.repeat(43)}`])
    expect((await raw('GET', '/state', { cookie: `__Host-hidaya=${encodeURI(c)}` }, undefined, deaf)).status).toBe(401)
  const post = (origin: string) => raw('POST', '/send', { cookie: a.token, origin, 'content-type': 'application/json' }, JSON.stringify({ ref: 'h:3053', to: [{ id: randomUUID(), friend: B }] }))
  expect((await post('https://evil.com')).status).toBe(403)
  expect((await post('null')).status).toBe(403)
  expect((await post(ORIGIN)).status).toBe(201)
  expect((await raw('POST', '/send', { cookie: a.token, 'content-type': 'text/plain' }, '{}')).status).toBe(400)
})

test('news: the same stamp until something changes, for both', async () => {
  const { a, b, A, B } = await friends()
  const news = async (token: string, stamp: string) => (await call('GET', `/state?stamp=${stamp}`, token)).data as State & { same?: true }
  const [x, y] = [await get(a.token), await get(b.token)]
  expect(await news(a.token, x.stamp)).toEqual({ same: true })
  const id = randomUUID()
  await send(a.token, B, 'h:3053', id)
  const got = await news(b.token, y.stamp)
  expect(got.friends[0].unread).toBe(1)
  expect(got.friends[0].version).not.toBe(y.friends[0].version)
  const mine = await get(a.token)
  await call('POST', `/friends/${A}/seen`, b.token, {})
  const read = await news(a.token, mine.stamp)
  expect(read.friends[0].version).not.toBe(mine.friends[0].version)
  await call('POST', `/friends/${A}/seen`, b.token, {}) // nothing left to read, so nothing is written
  expect(await news(a.token, read.stamp)).toEqual({ same: true })
  await call('POST', `/friends/${A}/messages/${id}/react`, b.token, { reaction: 'amin' })
  expect((await news(a.token, read.stamp)).friends[0].version).not.toBe(read.friends[0].version)
  const quiet = await get(a.token)
  now = new Date(now.getTime() + 900_000)
  expect((await news(a.token, quiet.stamp)).me).toBeDefined()
})

test('things that happen at the same moment', async () => {
  const [a, b] = [await register('فارس'), await register('سيف')]
  const [A, B] = [a.state.me.id, b.state.me.id]
  // Two taps on join, and both joining each other.
  const joins = await Promise.all([call('POST', '/join', b.token, { code: a.state.me.invite }), call('POST', '/join', b.token, { code: a.state.me.invite }), call('POST', '/join', a.token, { code: b.state.me.invite })])
  expect(joins.map((j) => j.status)).toEqual([200, 200, 200])
  expect(notes).toHaveLength(1)
  expect((await get(a.token)).friends).toHaveLength(1)
  // Six gifts at once, one of them sent twice by a retry.
  const same = randomUUID()
  const sent = await Promise.all([send(a.token, B, 'h:3053', same), send(a.token, B, 'h:3053', same), send(a.token, B), send(a.token, B), send(b.token, A), send(b.token, A), send(b.token, A)])
  expect(sent.map((s) => s.status)).toEqual(Array(7).fill(201))
  const [x, y] = [await get(a.token), await get(b.token)]
  expect([x.friends[0].unread, y.friends[0].unread]).toEqual([3, 3])
  expect(x.friends[0].streak.count).toBe(1)
  const list = await thread(a.token, B)
  expect(list).toHaveLength(6)
  expect(new Set(list.map((m) => m.at)).size).toBe(6)
  expect(x.friends[0].last?.at).toBe(list.at(-1)!.at)
  const today = dayIn('Asia/Amman', now)
  expect((await db.collection('users').doc(A).get()).get('days')).toEqual({ [today]: 3 })
  // A rename while a gift arrives loses neither.
  await Promise.all([call('PATCH', '/me', a.token, { name: 'جديد' }), send(b.token, A)])
  const z = await get(b.token)
  expect(z.friends[0].name).toBe('جديد')
  expect((await get(a.token)).friends[0].unread).toBe(4)
})

test('undo puts back the day, the last gift, the unread count and the streak', async () => {
  const { a, b, A, B } = await friends()
  await send(b.token, A, 'h:3053')
  const before = await get(a.token)
  const [x, y] = [randomUUID(), randomUUID()]
  await send(a.token, B, 'q:1:1-7', x)
  expect((await get(a.token)).friends[0].streak.count).toBe(1)
  await send(a.token, B, 'q:112:1-4', y)
  await call('DELETE', `/friends/${B}/messages/${y}`, a.token)
  expect((await get(b.token)).friends[0]).toMatchObject({ unread: 1, last: { ref: 'q:1:1-7' }, streak: { count: 1 } })
  await call('DELETE', `/friends/${B}/messages/${x}`, a.token)
  const after = await get(a.token)
  expect(after.friends[0]).toMatchObject({ last: before.friends[0].last, streak: before.friends[0].streak })
  expect(after.me.streak).toBe(0)
  expect((await get(b.token)).friends[0].unread).toBe(0)
  // Taking back a gift that was already read does not make the count negative.
  const z = randomUUID()
  await send(a.token, B, 'q:1:1-7', z)
  await call('POST', `/friends/${A}/seen`, b.token, {})
  await call('DELETE', `/friends/${B}/messages/${z}`, a.token)
  expect((await get(b.token)).friends[0].unread).toBe(0)
  expect((await db.collection('pairs').get()).docs[0].get('done')).toBeNull()
})

test('long conversations open in pages with nothing missing or repeated', async () => {
  const { a, B } = await friends()
  const ids = Array.from({ length: 45 }, () => randomUUID())
  for (const id of ids) await send(a.token, B, 'h:3053', id)
  const three = await thread(a.token, B)
  const two = await thread(a.token, B, three[0].at)
  const one = await thread(a.token, B, two[0].at)
  expect([one.length, two.length, three.length]).toEqual([5, 20, 20])
  expect([...one, ...two, ...three].map((m) => m.id)).toEqual(ids)
})

test('one gift to several friends: all or none', async () => {
  const { a, B } = await friends()
  const c = await register('ثالث')
  const stranger = await register('غريب')
  await call('POST', '/join', c.token, { code: a.state.me.invite })
  const C = c.state.me.id
  const to = (list: string[]) => call('POST', '/send', a.token, { ref: 'h:3053', to: list.map((friend) => ({ id: randomUUID(), friend })) })
  expect((await to([B, C, stranger.state.me.id])).status).toBe(403)
  expect((await to([B, B])).status).toBe(400)
  expect((await to([a.state.me.id])).status).toBe(400)
  expect((await db.collectionGroup('messages').get()).size).toBe(0)
  notes = []
  const all = (await to([B, C])).data as State
  expect(all.friends.map((f) => f.streak.mine)).toEqual([true, true])
  expect(notes.map((n) => n.user)).toEqual([B, C])
})

test('deleting an account leaves nothing behind, also after stopping half way', async () => {
  const { a, b, A, B } = await friends()
  await send(a.token, B)
  await send(b.token, A)
  await call('POST', '/push', a.token, { endpoint: 'https://web.push.apple.com/a', keys: { p256dh: 'x'.repeat(20), auth: 'y'.repeat(20) } })
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const stuck = { google: { ...pretend(() => ''), forget: () => Promise.reject(new Error('offline')) } }
  expect((await raw('DELETE', '/me', { cookie: a.token }, undefined, stuck)).status).toBe(200)
  quiet.mockRestore()
  expect((await call('GET', '/state', a.token)).status).toBe(401)
  // Google could not be reached, so the evening run removes the sign-in record.
  expect((await db.collection('gone').get()).docs.map((d) => d.id)).toEqual([A])
  const forgotten: string[] = []
  const works = { google: { ...pretend(() => ''), forget: async (id: string) => void forgotten.push(id) } }
  await raw('GET', '/cron', { authorization: 'Bearer secret' }, undefined, works)
  expect(forgotten).toEqual([A])
  // Someone who came back before that run keeps their record.
  await db.collection('gone').doc(B).set({})
  await raw('GET', '/cron', { authorization: 'Bearer secret' }, undefined, works)
  expect(forgotten).toEqual([A])
  expect((await everything()).map((d) => d.ref.path).sort()).toEqual([`invites/${b.state.me.invite}`, `users/${B}`])
  expect((await get(b.token)).friends).toEqual([])
  expect((await send(b.token, A)).status).toBe(403)
  // The same Google account may start again, from zero.
  expect((await register('فارس')).state).toMatchObject({ me: { id: A, streak: 0 }, friends: [] })
})

test('a phone rings only for the person signed in on it, and dead addresses are dropped', async () => {
  const { a, b, A, B } = await friends()
  const phone = { endpoint: 'https://web.push.apple.com/one', keys: { p256dh: 'x'.repeat(20), auth: 'y'.repeat(20) } }
  expect((await call('POST', '/push', a.token, { ...phone, endpoint: 'https://evil.com/' })).status).toBe(400)
  await call('POST', '/push', a.token, phone)
  await call('POST', '/push', b.token, phone)
  const owners = async () => (await db.collection('push').get()).docs.map((d) => d.get('user') as string)
  expect(await owners()).toEqual([B])
  await call('DELETE', '/push', a.token, { endpoint: phone.endpoint })
  expect(await owners()).toEqual([B])
  await call('DELETE', '/push', b.token, { endpoint: phone.endpoint })
  expect(await owners()).toEqual([])
  await expect(createNotifier(db, null)(A, { title: '', body: '', url: '/', tag: '' })).resolves.toBeUndefined()
})

test('limits, and a cookie that is renewed while it is used', async () => {
  const { a, B } = await friends()
  const ref = db.collection('users').doc(a.state.me.id)
  const hour = Math.floor(now.getTime() / 3_600_000)
  await ref.update({ use: { send: [hour, 59] } })
  expect((await send(a.token, B)).status).toBe(201)
  expect((await send(a.token, B)).status).toBe(429)
  now = new Date(now.getTime() + 3_600_000)
  expect((await send(a.token, B)).status).toBe(201)
  const asked = []
  for (let i = 0; i < 61; i++) asked.push((await raw('GET', '/invite/zzz', { 'x-forwarded-for': '7.7.7.7' })).status)
  expect(asked.slice(-2)).toEqual([404, 429])
  expect((await raw('GET', '/state', { cookie: a.token })).headers.getSetCookie()).toEqual([])
  now = new Date(now.getTime() + 31 * 86_400_000)
  expect(jar(await raw('GET', '/state', { cookie: a.token }))).toBe(a.token)
  expect((await raw('GET', '/state', { cookie: a.token })).headers.getSetCookie()).toEqual([])
})

test('a friend in another country: each lantern follows its own midnight', async () => {
  const a = await register('فارس')
  const { token } = await signIn('في دبلن', '?tz=Europe/Dublin')
  await call('POST', '/join', token, { code: a.state.me.invite })
  now = new Date(`${now.toISOString().slice(0, 10)}T22:30:00Z`) // still today in Dublin, already tomorrow in Amman
  const id = randomUUID()
  const sent = (await send(token, a.state.me.id, 'h:3053', id)).data as State
  expect(sent.me).toMatchObject({ sentToday: true, streak: 1 })
  expect(sent.friends[0].streak.mine).toBe(true)
  const back = (await call('DELETE', `/friends/${a.state.me.id}/messages/${id}`, token)).data as State
  expect(back.me).toMatchObject({ sentToday: false, streak: 0 })
})

test('a gift that crosses with "seen" is still new, and a failed ring does not fail the gift', async () => {
  const { a, b, A, B } = await friends()
  await send(a.token, B, 'h:3053')
  const start = now
  now = new Date(start.getTime() + 500)
  await call('POST', `/friends/${A}/seen`, b.token, {})
  now = start
  await send(a.token, B, 'h:3053')
  const list = await thread(b.token, A)
  expect(list.map((m) => m.read)).toEqual([true, false])
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const broken = { collection: () => { throw new Error('down') } } as unknown as Firestore
  await expect(createNotifier(broken, { publicKey: '', privateKey: '', subject: '' })(B, { title: '', body: '', url: '/', tag: '' })).resolves.toBeUndefined()
  quiet.mockRestore()
})

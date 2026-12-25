import type { DocumentSnapshot, Firestore, Transaction } from 'firebase-admin/firestore'
import { Timestamp } from 'firebase-admin/firestore'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { PAGE, type ErrorCode, type Friend, type Message, type State } from '../shared/api.js'
import { isReaction, parseRef, REACTIONS, type Reaction, type Ref } from '../shared/ref.js'
import { addDays, dayIn, isTimeZone, pairStreak, soloStreak } from '../shared/streak.js'
import type { Google } from './google.js'
import { createNotifier, isPushEndpoint, type Notify, type PushConfig } from './push.js'
import { addDay, goneRef, inviteRef, lastDone, pairRef, pairsOf, touch, userRef, type MessageDoc, type PairDoc, type PushDoc, type UserDoc } from './store.js'

export interface Env {
  db: Firestore
  google: Google
  /** The one address that signs people in, without a slash at the end. */
  origin: string
  /** Signs the cookies, so a forged one is refused before the database is asked. */
  secret: string
  push: PushConfig | null
  cronSecret?: string
  now?: () => Date
  notify?: Notify
}

class ApiError extends Error {
  readonly status: number
  readonly code: ErrorCode
  constructor(status: number, code: ErrorCode) {
    super(code)
    this.status = status
    this.code = code
  }
}
const fail = (status: number, code: ErrorCode): never => {
  throw new ApiError(status, code)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const UID = /^[A-Za-z0-9]{6,128}$/
const isUid = (v: unknown): v is string => typeof v === 'string' && UID.test(v)
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

/** Letters and digits that cannot be confused when read aloud or typed. */
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'
const LIMIT = 256 - (256 % ALPHABET.length)
export function randomCode(length: number): string {
  let out = ''
  while (out.length < length) for (const b of randomBytes(length * 2)) if (b < LIMIT && out.length < length) out += ALPHABET[b % ALPHABET.length]
  return out
}
const INVITE = /^[2-9a-hjkmnp-z]{10}$/

/** Collapses spaces and removes control, invisible and direction-override characters. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()
  return name && [...name].length <= 24 ? name : null
}

type User = UserDoc & { id: string; stamp: string }
const userOf = (doc: DocumentSnapshot, now: Date): User => {
  const { seconds, nanoseconds } = doc.updateTime!
  // The quarter of an hour is part of it, because a new day changes the lanterns with no one writing.
  return { ...(doc.data() as UserDoc), id: doc.id, stamp: `${seconds}.${nanoseconds}.${Math.floor(now.getTime() / 900_000)}` }
}
const versionOf = (doc: DocumentSnapshot) => `${doc.updateTime!.seconds}.${doc.updateTime!.nanoseconds}`

const DEVICES = 10
const RENEW = 30
const YEAR = 400 * 86_400

/** Counts one more use of an action, kept in the user's own document. */
function spend(user: UserDoc, action: string, max: number, now: Date): Pick<UserDoc, 'use'> {
  const hour = Math.floor(now.getTime() / 3_600_000)
  const [then, hits] = user.use[action] ?? [0, 0]
  const next = then === hour ? hits + 1 : 1
  if (next > max) fail(429, 'too_many')
  return { use: { ...user.use, [action]: [hour, next] } }
}

/** For pages open to strangers. Kept in memory, so it shields the database without costing it anything. */
const visits = new Map<string, number>()
let visitsAt = 0
function visit(who: string, max: number, now: Date) {
  const slot = Math.floor(now.getTime() / 600_000)
  if (slot !== visitsAt) visits.clear()
  visitsAt = slot
  const n = (visits.get(who) ?? 0) + 1
  visits.set(who, n)
  if (n > max) fail(429, 'too_many')
}

const cookies = (req: Request) =>
  new Map((req.headers.get('cookie') ?? '').split(';').map((c) => [c.slice(0, c.indexOf('=')).trim(), c.slice(c.indexOf('=') + 1).trim()] as const))
/** The only screens a sign-in may come back to. */
const isScreen = (v: unknown): v is string => typeof v === 'string' && /^\/(friends|join\/[2-9a-hjkmnp-z]{10})$/.test(v)

const SET_NAMES: Record<string, string> = {
  morning: 'أذكار الصباح',
  evening: 'أذكار المساء',
  prayer: 'أذكار بعد الصلاة',
  sleep: 'أذكار النوم',
  duas: 'أدعية اليوم',
}
function describe(ref: Ref): string {
  if (ref.kind === 'ayah') return ref.from === ref.to ? 'هدية لك: آية من القرآن الكريم' : 'هدية لك: آيات من القرآن الكريم'
  if (ref.kind === 'set') return `تذكير لك: ${SET_NAMES[ref.set]}`
  return ref.kind === 'hadith' ? 'هدية لك: حديث نبوي' : 'هدية لك: ذكر'
}

export async function handle(req: Request, env: Env): Promise<Response> {
  const now = env.now?.() ?? new Date()
  const { db } = env
  const notify = env.notify ?? createNotifier(db, env.push)
  const url = new URL(req.url)
  const path = `/${(url.searchParams.get('path') ?? url.pathname).replace(/^\/?(api\/)?/, '').replace(/\/$/, '')}`
  const [, , one = '', , two = ''] = path.split('/')
  const route = `${req.method} ${path.replace(/^\/friends\/[^/]+/, '/friends/:id').replace(/\/messages\/[^/]+/, '/messages/:id').replace(/^\/invite\/.+/, '/invite/:code')}`

  const secure = env.origin.startsWith('https:')
  const SESSION = secure ? '__Host-hidaya' : 'hidaya'
  const FLOW = secure ? '__Host-hidaya-in' : 'hidaya-in'
  const cookie = (name: string, value: string, age: number) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`
  const set: string[] = []

  const reply = (body: string | null, status: number, headers: Record<string, string>) => {
    const h = new Headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers })
    for (const c of set) h.append('set-cookie', c)
    return new Response(body, { status, headers: h })
  }
  const json = (data: unknown, status = 200) => reply(JSON.stringify(data), status, { 'content-type': 'application/json; charset=utf-8' })
  const go = (to: string) => reply(null, 302, { location: to })

  const body = async (): Promise<Record<string, unknown>> => {
    if (!req.headers.get('content-type')?.startsWith('application/json')) return fail(400, 'bad_request')
    const text = await req.text()
    if (text.length > 8000) return fail(400, 'bad_request')
    try {
      const v: unknown = JSON.parse(text)
      if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>
    } catch {
      /* handled below */
    }
    return fail(400, 'bad_request')
  }
  // Vercel overwrites this header, so a client cannot forge it.
  const ip = () => (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim()

  const sign = (id: string, device: string) => createHmac('sha256', env.secret).update(`${id}.${device}`).digest('base64url')
  /** Who the cookie names, if this server wrote it. */
  const session = (): { id: string; device: string } | null => {
    const [id = '', device = '', mac = ''] = (cookies(req).get(SESSION) ?? '').split('.')
    const [given, expected] = [Buffer.from(mac), Buffer.from(sign(id, device))]
    return isUid(id) && given.length === expected.length && timingSafeEqual(given, expected) ? { id, device } : null
  }
  const giveSession = (id: string, device: string) => set.push(cookie(SESSION, `${id}.${device}.${sign(id, device)}`, YEAR))

  const auth = async (): Promise<User> => {
    const s = session() ?? fail(401, 'unauthorized')
    const doc = await userRef(db, s.id).get()
    if (!doc.exists || !(doc.data() as UserDoc).sessions[s.device]) return fail(401, 'unauthorized')
    return userOf(doc, now)
  }
  /** The person again, inside a transaction, so two changes at once cannot lose one another. */
  const fresh = async (tx: Transaction, id: string): Promise<UserDoc> => {
    const doc = await tx.get(userRef(db, id))
    return doc.exists ? (doc.data() as UserDoc) : fail(401, 'unauthorized')
  }
  const friendId = (v: unknown, me: string): string => (isUid(v) && v !== me ? v : fail(400, 'bad_request'))
  const asPair = (doc: DocumentSnapshot): PairDoc => (doc.exists ? (doc.data() as PairDoc) : fail(403, 'not_friends'))

  const state = async (id: string): Promise<State> => {
    // The person first: if something changes in between, the stamp is the older one and the next check asks again.
    const doc = await userRef(db, id).get()
    if (!doc.exists) return fail(401, 'unauthorized')
    const me = userOf(doc, now)
    const pairs = (await pairsOf(db, id).get()).docs.sort((x, y) => (x.data() as PairDoc).at.toMillis() - (y.data() as PairDoc).at.toMillis())
    const sent = new Set(Object.keys(me.days))
    const today = dayIn(me.tz, now)
    return {
      me: { id, name: me.name, hue: me.hue, invite: me.invite, streak: soloStreak(sent, today), sentToday: sent.has(today) },
      friends: pairs.map((d): Friend => {
        const p = d.data() as PairDoc
        const other = p.members[0] === id ? p.members[1] : p.members[0]
        return {
          id: other,
          ...p.people[other],
          streak: pairStreak(new Set(Object.keys(p.days[id])), new Set(Object.keys(p.days[other])), dayIn(p.tz, now)),
          unread: p.unread[id],
          last: p.last && { ref: p.last.ref, mine: p.last.from === id, at: p.last.at.toDate().toISOString() },
          version: versionOf(d),
        }
      }),
      pushKey: env.push?.publicKey ?? null,
      stamp: me.stamp,
    }
  }

  /** Ends a friendship and everything sent in it, for both. Safe to repeat if it stops half way. */
  const part = async (me: string, other: string) => {
    const ref = pairRef(db, me, other)
    await db.recursiveDelete(ref.collection('messages'))
    await db.runTransaction(async (tx) => {
      const [mine, theirs] = await tx.getAll(userRef(db, me), userRef(db, other))
      tx.delete(ref)
      for (const u of [mine, theirs]) if (u.exists) tx.update(u.ref, touch())
    })
    // A gift that was on its way while the first pass ran.
    await db.recursiveDelete(ref.collection('messages'))
  }

  try {
    // Cookies travel by themselves, so a change must come from our own pages.
    const from = req.headers.get('origin')
    if (req.method !== 'GET' && from !== null && from !== env.origin) return fail(403, 'bad_request')

    switch (route) {
      case 'GET /auth/google': {
        visit(`in:${ip()}`, 40, now)
        const to = url.searchParams.get('to')
        const tz = url.searchParams.get('tz')
        // The cookie set here must reach the callback, so it has to start on the address that signs in.
        if (req.headers.get('host') !== new URL(env.origin).host && !url.searchParams.has('moved'))
          return go(`${env.origin}/api/auth/google?${new URLSearchParams({ moved: '1', ...(to && { to }), ...(tz && { tz }) })}`)
        const flow = { state: randomCode(32), verifier: randomBytes(32).toString('base64url'), to: isScreen(to) ? to : '/friends', tz: isTimeZone(tz) ? tz : 'Asia/Amman' }
        set.push(cookie(FLOW, Buffer.from(JSON.stringify(flow)).toString('base64url'), 600))
        return go(env.google.page({ state: flow.state, challenge: createHash('sha256').update(flow.verifier).digest('base64url'), back: `${env.origin}/api/auth/callback` }))
      }

      case 'GET /auth/callback': {
        visit(`in:${ip()}`, 40, now)
        set.push(cookie(FLOW, '', 0))
        let flow: Record<string, unknown> = {}
        try {
          flow = JSON.parse(Buffer.from(cookies(req).get(FLOW) ?? '', 'base64url').toString()) as Record<string, unknown>
        } catch {
          /* An old page opened again: answered below. */
        }
        const back = isScreen(flow.to) ? flow.to : '/friends'
        const code = url.searchParams.get('code')
        if (typeof flow.state !== 'string' || flow.state !== url.searchParams.get('state')) return go(session() ? `${back}?signin=ok` : `${back}?signin=failed`)
        if (!code || typeof flow.verifier !== 'string') return go(`${back}?signin=${url.searchParams.get('error') === 'access_denied' ? 'cancelled' : 'failed'}`)
        try {
          const person = await env.google.person(code, flow.verifier, `${env.origin}/api/auth/callback`)
          if (!isUid(person.id)) throw new Error('unexpected account id')
          const device = randomCode(24)
          const ref = userRef(db, person.id)
          await db.runTransaction(async (tx) => {
            const doc = await tx.get(ref)
            const today = now.toISOString().slice(0, 10)
            if (doc.exists) {
              const kept = Object.entries((doc.data() as UserDoc).sessions).sort(([, x], [, y]) => y.localeCompare(x)).slice(0, DEVICES - 1)
              tx.update(ref, { sessions: { ...Object.fromEntries(kept), [device]: today } })
              return
            }
            const invite = randomCode(10)
            tx.create(inviteRef(db, invite), { user: person.id })
            tx.create(ref, {
              name: cleanName([...person.name.normalize('NFC')].slice(0, 24).join('')) ?? 'صاحب',
              hue: randomBytes(2).readUInt16BE() % 360,
              invite,
              tz: isTimeZone(flow.tz) ? flow.tz : 'Asia/Amman',
              at: Timestamp.fromDate(now),
              days: {},
              sessions: { [device]: today },
              use: {},
            } satisfies UserDoc)
          })
          giveSession(person.id, device)
          return go(`${back}?signin=ok`)
        } catch (error) {
          console.error('sign-in failed:', (error as Error).message)
          return go(`${back}?signin=failed`)
        }
      }

      case 'POST /auth/out': {
        const s = session()
        set.push(cookie(SESSION, '', 0))
        if (s)
          await db.runTransaction(async (tx) => {
            const doc = await tx.get(userRef(db, s.id))
            if (!doc.exists) return
            const { [s.device]: _, ...sessions } = (doc.data() as UserDoc).sessions
            tx.update(doc.ref, { sessions })
          })
        return json({ ok: true })
      }

      case 'GET /state': {
        const user = await auth()
        const { device } = session()!
        if (user.sessions[device] < addDays(now.toISOString().slice(0, 10), -RENEW)) {
          await db.runTransaction(async (tx) => {
            const { sessions } = await fresh(tx, user.id)
            if (sessions[device]) tx.update(userRef(db, user.id), { sessions: { ...sessions, [device]: now.toISOString().slice(0, 10) } })
          })
          giveSession(user.id, device)
        }
        return json(url.searchParams.get('stamp') === user.stamp ? { same: true } : await state(user.id))
      }

      case 'PATCH /me': {
        const user = await auth()
        const b = await body()
        const change: Partial<UserDoc> = {}
        if (b.name !== undefined) change.name = cleanName(b.name) ?? fail(400, 'bad_request')
        if (b.hue !== undefined) change.hue = Number.isInteger(b.hue) && (b.hue as number) >= 0 && (b.hue as number) < 360 ? (b.hue as number) : fail(400, 'bad_request')
        if (b.tz !== undefined) change.tz = isTimeZone(b.tz) ? b.tz : fail(400, 'bad_request')
        await db.runTransaction(async (tx) => {
          const me = await fresh(tx, user.id)
          const used = spend(me, 'me', 60, now)
          const face = { name: change.name ?? me.name, hue: change.hue ?? me.hue }
          const pairs = face.name === me.name && face.hue === me.hue ? [] : (await tx.get(pairsOf(db, user.id))).docs
          const invite = b.newInvite === true ? randomCode(10) : me.invite
          if (invite !== me.invite) {
            tx.delete(inviteRef(db, me.invite))
            tx.create(inviteRef(db, invite), { user: user.id })
          }
          tx.update(userRef(db, user.id), { ...change, invite, ...used })
          // Friends keep a copy of the name and colour, so their list opens without asking for each person.
          for (const p of pairs) {
            const { people, members } = p.data() as PairDoc
            tx.update(p.ref, { people: { ...people, [user.id]: face } })
            tx.update(userRef(db, members[0] === user.id ? members[1] : members[0]), touch())
          }
        })
        return json(await state(user.id))
      }

      case 'DELETE /me': {
        const user = await auth()
        for (const p of (await pairsOf(db, user.id).get()).docs) {
          const { members } = p.data() as PairDoc
          await part(user.id, members[0] === user.id ? members[1] : members[0])
        }
        for (const d of (await db.collection('push').where('user', '==', user.id).get()).docs) await d.ref.delete()
        await db.runTransaction(async (tx) => {
          const me = await fresh(tx, user.id)
          // Someone joined in the meantime. The account is still whole, so asking again finishes the job.
          if (!(await tx.get(pairsOf(db, user.id).limit(1))).empty) throw new Error('a friend joined during the deletion')
          tx.delete(inviteRef(db, me.invite))
          tx.delete(userRef(db, user.id))
          tx.set(goneRef(db, user.id), touch())
        })
        // If Google's side cannot be reached now, the evening run finishes it.
        await forgetGone(db, env.google, user.id).catch((error: unknown) => console.error('account left for later:', (error as Error).message))
        set.push(cookie(SESSION, '', 0))
        return json({ ok: true })
      }

      case 'GET /invite/:code': {
        visit(`invite:${ip()}`, 60, now)
        if (!INVITE.test(one)) return fail(404, 'not_found')
        const owner = (await inviteRef(db, one).get()).data() as { user: string } | undefined
        const host = owner && ((await userRef(db, owner.user).get()).data() as UserDoc | undefined)
        return host ? json({ name: host.name, hue: host.hue }) : fail(404, 'not_found')
      }

      case 'POST /join': {
        const user = await auth()
        const { code } = await body()
        if (typeof code !== 'string' || !INVITE.test(code)) return fail(404, 'not_found')
        const joined = await db.runTransaction(async (tx) => {
          const me = await fresh(tx, user.id)
          const owner = (await tx.get(inviteRef(db, code))).data() as { user: string } | undefined
          if (!owner) return fail(404, 'not_found')
          if (owner.user === user.id) return fail(400, 'own_invite')
          const ref = pairRef(db, user.id, owner.user)
          const [host, pair] = await tx.getAll(userRef(db, owner.user), ref)
          if (!host.exists) return fail(404, 'not_found')
          if (pair.exists) return null
          const them = host.data() as UserDoc
          tx.create(ref, {
            members: user.id < host.id ? [user.id, host.id] : [host.id, user.id],
            tz: them.tz,
            at: Timestamp.fromDate(now),
            people: { [user.id]: { name: me.name, hue: me.hue }, [host.id]: { name: them.name, hue: them.hue } },
            days: { [user.id]: {}, [host.id]: {} },
            unread: { [user.id]: 0, [host.id]: 0 },
            seen: { [user.id]: null, [host.id]: null },
            last: null,
            done: null,
          } satisfies PairDoc)
          tx.update(userRef(db, user.id), spend(me, 'join', 30, now))
          tx.update(host.ref, touch())
          return { host: host.id, name: me.name }
        })
        if (joined) await notify(joined.host, { title: joined.name, body: 'صحبتك في هداية كبرت', url: '/friends', tag: `join-${user.id}` })
        return json(await state(user.id))
      }

      case 'DELETE /friends/:id': {
        const user = await auth()
        const other = friendId(one, user.id)
        asPair(await pairRef(db, user.id, other).get())
        await part(user.id, other)
        return json(await state(user.id))
      }

      case 'GET /friends/:id/messages': {
        const user = await auth()
        const other = friendId(one, user.id)
        const ref = pairRef(db, user.id, other)
        const pair = asPair(await ref.get())
        const before = url.searchParams.get('before')
        let page = ref.collection('messages').orderBy('at', 'desc').limit(PAGE)
        if (before && !Number.isNaN(Date.parse(before))) page = page.where('at', '<', Timestamp.fromDate(new Date(before)))
        const { docs } = await page.get()
        return json({
          messages: docs.reverse().map((d): Message => {
            const m = d.data() as MessageDoc
            const seen = pair.seen[m.from === user.id ? other : user.id]
            return { id: d.id, mine: m.from === user.id, ref: m.ref, at: m.at.toDate().toISOString(), read: !!seen && m.at.toMillis() <= seen.toMillis(), reaction: m.reaction as Reaction | null }
          }),
        })
      }

      case 'POST /friends/:id/seen': {
        const user = await auth()
        const other = friendId(one, user.id)
        const ref = pairRef(db, user.id, other)
        await db.runTransaction(async (tx) => {
          const pair = asPair(await tx.get(ref))
          if (!pair.unread[user.id]) return
          const at = Math.max(now.getTime(), pair.last?.at.toMillis() ?? 0)
          tx.update(ref, { unread: { ...pair.unread, [user.id]: 0 }, seen: { ...pair.seen, [user.id]: Timestamp.fromMillis(at) } })
          for (const id of pair.members) tx.update(userRef(db, id), touch())
        })
        return json({ ok: true })
      }

      case 'POST /send': {
        const user = await auth()
        const b = await body()
        const ref = parseRef(b.ref) ?? fail(400, 'bad_request')
        const to = (Array.isArray(b.to) && b.to.length > 0 && b.to.length <= 30 ? b.to : fail(400, 'bad_request')) as { id?: unknown; friend?: unknown }[]
        const list = to.map((t) => ({ id: isUuid(t?.id) ? t.id : fail(400, 'bad_request'), friend: friendId(t.friend, user.id) }))
        if (new Set(list.map((t) => t.friend)).size !== list.length) return fail(400, 'bad_request')
        const arrived = await db.runTransaction(async (tx) => {
          const me = await fresh(tx, user.id)
          const refs = list.map((t) => pairRef(db, user.id, t.friend))
          const docs = await tx.getAll(...refs, ...list.map((t, i) => refs[i].collection('messages').doc(t.id)))
          const pairs = docs.slice(0, list.length).map(asPair)
          let { days } = me
          const done: string[] = []
          for (const [i, t] of list.entries()) {
            // The client picks the id, so a retry after a lost reply cannot send twice.
            const message = docs[list.length + i]
            if (message.exists) continue
            const p = pairs[i]
            const day = dayIn(p.tz, now)
            // Never at or before the gift that came first, so their order is always plain.
            // And never inside what the friend has already seen, if they looked while this was on its way.
            const at = Timestamp.fromMillis(Math.max(now.getTime(), (p.last?.at.toMillis() ?? 0) + 1, (p.seen[t.friend]?.toMillis() ?? 0) + 1))
            const sent = { ...p.days, [user.id]: addDay(p.days[user.id], day, 1) }
            tx.create(message.ref, { from: user.id, ref: b.ref as string, day, reaction: null, at } satisfies MessageDoc)
            tx.update(refs[i], { days: sent, done: lastDone(sent, p.members), last: { ref: b.ref, from: user.id, at }, unread: { ...p.unread, [t.friend]: p.unread[t.friend] + 1 } })
            tx.update(userRef(db, t.friend), touch())
            // The person's own lantern follows their own midnight.
            days = addDay(days, dayIn(me.tz, at.toDate()), 1)
            done.push(t.friend)
          }
          if (done.length) tx.update(userRef(db, user.id), { days, ...spend(me, 'send', 60, now) })
          return done
        })
        await Promise.all(arrived.map((id) => notify(id, { title: user.name, body: describe(ref), url: `/friends/${user.id}`, tag: `msg-${user.id}` })))
        return json(await state(user.id), 201)
      }

      case 'DELETE /friends/:id/messages/:id': {
        const user = await auth()
        const other = friendId(one, user.id)
        if (!isUuid(two)) return fail(400, 'bad_request')
        const ref = pairRef(db, user.id, other)
        await db.runTransaction(async (tx) => {
          const me = await fresh(tx, user.id)
          const pair = asPair(await tx.get(ref))
          const doc = await tx.get(ref.collection('messages').doc(two))
          const m = doc.data() as MessageDoc | undefined
          if (m?.from !== user.id) return fail(404, 'not_found')
          if (now.getTime() - m.at.toMillis() > 120_000) return fail(409, 'too_late')
          const left = (await tx.get(ref.collection('messages').orderBy('at', 'desc').limit(2))).docs.find((d) => d.id !== two)?.data() as MessageDoc | undefined
          const days = { ...pair.days, [user.id]: addDay(pair.days[user.id], m.day, -1) }
          const seen = pair.seen[other]
          const waiting = !seen || m.at.toMillis() > seen.toMillis()
          tx.delete(doc.ref)
          tx.update(ref, {
            days,
            done: lastDone(days, pair.members),
            last: left ? { ref: left.ref, from: left.from, at: left.at } : null,
            unread: { ...pair.unread, [other]: Math.max(0, pair.unread[other] - (waiting ? 1 : 0)) },
          })
          tx.update(userRef(db, user.id), { days: addDay(me.days, dayIn(me.tz, m.at.toDate()), -1) })
          tx.update(userRef(db, other), touch())
        })
        return json(await state(user.id))
      }

      case 'POST /friends/:id/messages/:id/react': {
        const user = await auth()
        const other = friendId(one, user.id)
        const { reaction } = await body()
        if (!isUuid(two) || (reaction !== null && !isReaction(reaction))) return fail(400, 'bad_request')
        const ref = pairRef(db, user.id, other)
        const changed = await db.runTransaction(async (tx) => {
          const me = await fresh(tx, user.id)
          asPair(await tx.get(ref))
          const doc = await tx.get(ref.collection('messages').doc(two))
          const m = doc.data() as MessageDoc | undefined
          if (m?.from !== other) return fail(404, 'not_found')
          if (m.reaction === reaction) return false
          tx.update(doc.ref, { reaction })
          // A new version of the friendship tells an open conversation to read again.
          tx.update(ref, touch())
          tx.update(userRef(db, user.id), spend(me, 'react', 120, now))
          tx.update(userRef(db, other), touch())
          return true
        })
        if (changed && reaction !== null) await notify(other, { title: user.name, body: REACTIONS[reaction as Reaction], url: `/friends/${user.id}`, tag: `react-${two}` })
        return json({ ok: true })
      }

      case 'POST /push': {
        const user = await auth()
        const b = await body()
        const keys = (b.keys ?? {}) as Record<string, unknown>
        const isKey = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{10,200}=*$/.test(v)
        if (!isPushEndpoint(b.endpoint) || !isKey(keys.p256dh) || !isKey(keys.auth)) return fail(400, 'bad_request')
        // Named by the address, so a phone that changes hands stops ringing for the last person.
        const doc: PushDoc = { user: user.id, endpoint: b.endpoint, p256dh: keys.p256dh, auth: keys.auth }
        await db.runTransaction(async (tx) => {
          const me = await fresh(tx, user.id)
          tx.update(userRef(db, user.id), spend(me, 'push', 20, now))
          tx.set(db.collection('push').doc(sha256(doc.endpoint)), doc)
        })
        return json({ ok: true }, 201)
      }

      case 'DELETE /push': {
        const user = await auth()
        const { endpoint } = await body()
        const ref = db.collection('push').doc(sha256(String(endpoint)))
        if (((await ref.get()).data() as PushDoc | undefined)?.user === user.id) await ref.delete()
        return json({ ok: true })
      }

      case 'GET /cron': {
        const given = Buffer.from(sha256(req.headers.get('authorization') ?? ''))
        const expected = Buffer.from(sha256(`Bearer ${env.cronSecret ?? randomCode(32)}`))
        if (!timingSafeEqual(given, expected)) return fail(401, 'unauthorized')
        for (const d of (await db.collection('gone').get()).docs) await forgetGone(db, env.google, d.id).catch((error: unknown) => console.error('account left for later:', (error as Error).message))
        return json({ reminded: await remindAtRisk(db, notify, now) })
      }

      default:
        return fail(404, 'not_found')
    }
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error)
    // Signing in is a page, not a request from the app, so trouble there must end on a screen.
    if (route.startsWith('GET /auth/')) return go('/friends?signin=failed')
    if (error instanceof ApiError) return json({ error: error.code }, error.status)
    return json({ error: 'unavailable' satisfies ErrorCode }, 500)
  }
}

/** Removes the name and email that Firebase keeps for a deleted account, unless the person has come back since. */
async function forgetGone(db: Firestore, google: Google, id: string): Promise<void> {
  if (!(await userRef(db, id).get()).exists) await google.forget(id)
  await goneRef(db, id).delete()
}

/** One evening nudge for people whose streak would end tonight. */
async function remindAtRisk(db: Firestore, notify: Notify, now: Date): Promise<number> {
  const recent = await db.collection('pairs').where('done', '>=', addDays(now.toISOString().slice(0, 10), -2)).get()
  const waiting = new Map<string, string[]>()
  for (const doc of recent.docs) {
    const p = doc.data() as PairDoc
    const today = dayIn(p.tz, now)
    // Finished yesterday and not yet today: tonight it ends.
    if (p.done !== addDays(today, -1)) continue
    const [a, b] = p.members
    for (const [me, other] of [[a, b], [b, a]]) if (!p.days[me][today]) waiting.set(me, [...(waiting.get(me) ?? []), p.people[other].name])
  }
  await Promise.all(
    [...waiting].map(([user, names]) =>
      notify(user, {
        title: 'فانوسكم ما زال ينتظر',
        body: names.length === 1 ? `أرسل آية إلى ${names[0]} قبل منتصف الليل` : `أرسل آية إلى ${names[0]} وآخرين قبل منتصف الليل`,
        url: '/friends',
        tag: 'streak',
      }),
    ),
  )
  return waiting.size
}

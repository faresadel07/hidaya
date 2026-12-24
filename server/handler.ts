import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { ErrorCode, Friend, Message, State } from '../shared/api.js'
import { isReaction, parseRef, REACTIONS, type Reaction, type Ref } from '../shared/ref.js'
import { addDays, dayIn, isTimeZone, pairStreak, soloStreak } from '../shared/streak.js'
import type { Db } from './db.js'
import { createNotifier, isPushEndpoint, type Notify, type PushConfig } from './push.js'

export interface Env {
  db: Db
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
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

/** Letters and digits that cannot be confused when read aloud or typed. */
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'
const LIMIT = 256 - (256 % ALPHABET.length)
export function randomCode(length: number): string {
  let out = ''
  while (out.length < length) for (const b of randomBytes(length * 2)) if (b < LIMIT && out.length < length) out += ALPHABET[b % ALPHABET.length]
  return out
}
const TOKEN = /^[2-9a-hjkmnp-z]{32}$/
const INVITE = /^[2-9a-hjkmnp-z]{10}$/

/** Collapses spaces and removes control, invisible and direction-override characters. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()
  return name && [...name].length <= 24 ? name : null
}

interface UserRow extends Record<string, unknown> {
  id: string
  name: string
  hue: number
  invite: string
  tz: string
}
const iso = (v: unknown) => new Date(v as string).toISOString()
const pair = (x: string, y: string) => (x < y ? [x, y] : [y, x])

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
  const route = `${req.method} ${path.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}/, '/:id').replace(/^\/invite\/.+/, '/invite/:code')}`
  const segment = path.split('/')[2] ?? ''

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
    })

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

  const limit = async (key: string, max: number, seconds: number) => {
    const bucket = Math.floor(now.getTime() / 1000 / seconds)
    const [row] = await db.query<{ hits: number }>(
      `insert into rate_limits (key, bucket) values ($1, $2)
       on conflict (key, bucket) do update set hits = rate_limits.hits + 1 returning hits`,
      [`${key}:${seconds}`, bucket],
    )
    if (Number(row.hits) > max) fail(429, 'too_many')
  }
  // Vercel overwrites this header, so a client cannot forge it. Only a hash is stored.
  const ip = () => sha256(`ip:${(req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim()}`).slice(0, 24)

  const auth = async (): Promise<UserRow> => {
    const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1] ?? ''
    if (!TOKEN.test(token)) fail(401, 'unauthorized')
    const [user] = await db.query<UserRow>('select id, name, hue, invite, tz from users where token_hash = $1', [sha256(token)])
    return user ?? fail(401, 'unauthorized')
  }

  const friendship = async (me: string, other: string): Promise<string> => {
    if (!isUuid(other)) return fail(400, 'bad_request')
    const [row] = await db.query<{ tz: string }>('select tz from friendships where a = $1 and b = $2', pair(me, other))
    return row?.tz ?? fail(403, 'not_friends')
  }

  const state = async (user: UserRow): Promise<State> => {
    const [friends, days, lasts, unread] = await Promise.all([
      db.query<{ id: string; name: string; hue: number; tz: string }>(
        `select u.id, u.name, u.hue, f.tz from friendships f
         join users u on u.id = case when f.a = $1 then f.b else f.a end
         where f.a = $1 or f.b = $1 order by f.created_at`,
        [user.id],
      ),
      db.query<{ sender: string; recipient: string; day: string }>(
        'select distinct sender, recipient, day from messages where sender = $1 or recipient = $1',
        [user.id],
      ),
      db.query<{ other: string; ref: string; mine: boolean; at: string }>(
        `select distinct on (other) other, ref, mine, at from (
           select case when sender = $1 then recipient else sender end as other, ref, sender = $1 as mine, created_at as at
           from messages where sender = $1 or recipient = $1) m
         order by other, at desc`,
        [user.id],
      ),
      db.query<{ sender: string; n: number }>(
        'select sender, count(*)::int as n from messages where recipient = $1 and read_at is null group by sender',
        [user.id],
      ),
    ])
    const setOf = (from: string, to: string) => new Set(days.filter((d) => d.sender === from && d.recipient === to).map((d) => d.day))
    const mineAll = new Set(days.filter((d) => d.sender === user.id).map((d) => d.day))
    const today = dayIn(user.tz, now)
    return {
      me: { id: user.id, name: user.name, hue: user.hue, invite: user.invite, streak: soloStreak(mineAll, today), sentToday: mineAll.has(today) },
      friends: friends.map((f): Friend => {
        const last = lasts.find((l) => l.other === f.id)
        return {
          id: f.id,
          name: f.name,
          hue: f.hue,
          streak: pairStreak(setOf(user.id, f.id), setOf(f.id, user.id), dayIn(f.tz, now)),
          unread: unread.find((u) => u.sender === f.id)?.n ?? 0,
          last: last ? { ref: last.ref, mine: last.mine, at: iso(last.at) } : null,
        }
      }),
      pushKey: env.push?.publicKey ?? null,
    }
  }

  try {
    switch (route) {
      case 'POST /register': {
        await limit(`register:${ip()}`, 8, 3600)
        const b = await body()
        const name = cleanName(b.name) ?? fail(400, 'bad_request')
        const token = randomCode(32)
        const [user] = await db.query<UserRow>(
          'insert into users (name, hue, token_hash, invite, tz) values ($1, $2, $3, $4, $5) returning id, name, hue, invite, tz',
          [name, randomBytes(2).readUInt16BE() % 360, sha256(token), randomCode(10), isTimeZone(b.tz) ? b.tz : 'Asia/Amman'],
        )
        return json({ token, state: await state(user) }, 201)
      }

      case 'GET /state': {
        // Slows down guessing recovery codes without touching signed-in polling.
        const user = await auth().catch(async (e: unknown) => {
          await limit(`auth:${ip()}`, 30, 600)
          throw e
        })
        return json(await state(user))
      }

      case 'PATCH /me': {
        const user = await auth()
        const b = await body()
        const name = b.name === undefined ? user.name : (cleanName(b.name) ?? fail(400, 'bad_request'))
        const hue = b.hue === undefined ? user.hue : Number.isInteger(b.hue) && (b.hue as number) >= 0 && (b.hue as number) < 360 ? b.hue : fail(400, 'bad_request')
        const tz = b.tz === undefined ? user.tz : isTimeZone(b.tz) ? b.tz : fail(400, 'bad_request')
        const invite = b.newInvite === true ? randomCode(10) : user.invite
        const [next] = await db.query<UserRow>(
          'update users set name = $2, hue = $3, tz = $4, invite = $5 where id = $1 returning id, name, hue, invite, tz',
          [user.id, name, hue, tz, invite],
        )
        return json(await state(next))
      }

      case 'DELETE /me': {
        const user = await auth()
        await db.query('delete from users where id = $1', [user.id])
        return json({ ok: true })
      }

      case 'GET /invite/:code': {
        await limit(`invite:${ip()}`, 60, 600)
        if (!INVITE.test(segment)) return fail(404, 'not_found')
        const [host] = await db.query<{ name: string; hue: number }>('select name, hue from users where invite = $1', [segment])
        return json(host ?? fail(404, 'not_found'))
      }

      case 'POST /join': {
        const user = await auth()
        await limit(`join:${user.id}`, 30, 3600)
        const { code } = await body()
        if (typeof code !== 'string' || !INVITE.test(code)) return fail(404, 'not_found')
        const [host] = await db.query<UserRow>('select id, name, hue, invite, tz from users where invite = $1', [code])
        if (!host) return fail(404, 'not_found')
        if (host.id === user.id) return fail(400, 'own_invite')
        const added = await db.query(
          'insert into friendships (a, b, tz) values ($1, $2, $3) on conflict do nothing returning a',
          [...pair(user.id, host.id), host.tz],
        )
        if (added.length) await notify(host.id, { title: user.name, body: 'صحبتك في هداية كبرت', url: '/friends', tag: `join-${user.id}` })
        return json(await state(user))
      }

      case 'DELETE /friends/:id': {
        const user = await auth()
        await friendship(user.id, segment)
        await db.query('delete from friendships where a = $1 and b = $2', pair(user.id, segment))
        await db.query('delete from messages where (sender = $1 and recipient = $2) or (sender = $2 and recipient = $1)', [user.id, segment])
        return json(await state(user))
      }

      case 'GET /friends/:id/messages': {
        const user = await auth()
        await friendship(user.id, segment)
        const before = url.searchParams.get('before')
        const cursor = before && !Number.isNaN(Date.parse(before)) ? new Date(before).toISOString() : new Date(now.getTime() + 86_400_000).toISOString()
        const rows = await db.query(
          `select id, sender, ref, reaction, read_at, created_at from messages
           where ((sender = $1 and recipient = $2) or (sender = $2 and recipient = $1)) and created_at < $3
           order by created_at desc limit 40`,
          [user.id, segment, cursor],
        )
        return json({
          messages: rows.reverse().map((r): Message => ({
            id: r.id as string,
            mine: r.sender === user.id,
            ref: r.ref as string,
            at: iso(r.created_at),
            read: r.read_at !== null,
            reaction: r.reaction as Reaction | null,
          })),
        })
      }

      case 'POST /friends/:id/seen': {
        const user = await auth()
        await friendship(user.id, segment)
        await db.query('update messages set read_at = now() where recipient = $1 and sender = $2 and read_at is null', [user.id, segment])
        return json({ ok: true })
      }

      case 'POST /send': {
        const user = await auth()
        await limit(`send:${user.id}`, 60, 3600)
        const b = await body()
        const ref = parseRef(b.ref) ?? fail(400, 'bad_request')
        const to = Array.isArray(b.to) && b.to.length > 0 && b.to.length <= 30 ? (b.to as { id?: unknown; friend?: unknown }[]) : fail(400, 'bad_request')
        if (!to.every((t) => isUuid(t?.id) && isUuid(t?.friend))) return fail(400, 'bad_request')
        const zones = await Promise.all(to.map((t) => friendship(user.id, t.friend as string)))
        const arrived: string[] = []
        for (const [i, t] of to.entries()) {
          // The client picks the id, so a retry after a lost reply cannot send twice.
          const fresh = await db.query(
            `insert into messages (id, sender, recipient, ref, day, created_at) values ($1, $2, $3, $4, $5, $6)
             on conflict (id) do nothing returning id`,
            [t.id, user.id, t.friend, b.ref, dayIn(zones[i], now), now.toISOString()],
          )
          if (fresh.length) arrived.push(t.friend as string)
        }
        await Promise.all(arrived.map((id) => notify(id, { title: user.name, body: describe(ref), url: `/friends/${user.id}`, tag: `msg-${user.id}` })))
        return json(await state(user), 201)
      }

      case 'DELETE /messages/:id': {
        const user = await auth()
        if (!isUuid(segment)) return fail(400, 'bad_request')
        const [row] = await db.query<{ created_at: string }>('select created_at from messages where id = $1 and sender = $2', [segment, user.id])
        if (!row) return fail(404, 'not_found')
        if (now.getTime() - new Date(row.created_at).getTime() > 120_000) return fail(409, 'too_late')
        await db.query('delete from messages where id = $1 and sender = $2', [segment, user.id])
        return json(await state(user))
      }

      case 'POST /messages/:id/react': {
        const user = await auth()
        await limit(`react:${user.id}`, 120, 3600)
        const { reaction } = await body()
        if (!isUuid(segment) || (reaction !== null && !isReaction(reaction))) return fail(400, 'bad_request')
        const [row] = await db.query<{ sender: string }>(
          'update messages set reaction = $3 where id = $1 and recipient = $2 returning sender',
          [segment, user.id, reaction],
        )
        if (!row) return fail(404, 'not_found')
        if (reaction !== null)
          await notify(row.sender, { title: user.name, body: REACTIONS[reaction as Reaction], url: `/friends/${user.id}`, tag: `react-${segment}` })
        return json({ ok: true })
      }

      case 'POST /push': {
        const user = await auth()
        await limit(`push:${user.id}`, 20, 3600)
        const b = await body()
        const keys = (b.keys ?? {}) as Record<string, unknown>
        const isKey = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{10,200}=*$/.test(v)
        if (!isPushEndpoint(b.endpoint) || !isKey(keys.p256dh) || !isKey(keys.auth)) return fail(400, 'bad_request')
        await db.query(
          `insert into push_subscriptions (endpoint, user_id, p256dh, auth) values ($1, $2, $3, $4)
           on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
          [b.endpoint, user.id, keys.p256dh, keys.auth],
        )
        return json({ ok: true }, 201)
      }

      case 'DELETE /push': {
        const user = await auth()
        const { endpoint } = await body()
        await db.query('delete from push_subscriptions where endpoint = $1 and user_id = $2', [String(endpoint), user.id])
        return json({ ok: true })
      }

      case 'GET /cron': {
        const given = Buffer.from(sha256(req.headers.get('authorization') ?? ''))
        const expected = Buffer.from(sha256(`Bearer ${env.cronSecret ?? randomCode(32)}`))
        if (!timingSafeEqual(given, expected)) return fail(401, 'unauthorized')
        // Buckets count windows, so each window length has its own cut-off.
        for (const seconds of [600, 3600])
          await db.query('delete from rate_limits where key like $1 and bucket < $2', [`%:${seconds}`, Math.floor(now.getTime() / 1000 / seconds) - 48])
        return json({ reminded: await remindAtRisk(db, notify, now) })
      }

      default:
        return fail(404, 'not_found')
    }
  } catch (error) {
    if (error instanceof ApiError) return json({ error: error.code }, error.status)
    console.error(error)
    return json({ error: 'unavailable' satisfies ErrorCode }, 500)
  }
}

/** One evening nudge for people whose streak would end tonight. */
async function remindAtRisk(db: Db, notify: Notify, now: Date): Promise<number> {
  const since = addDays(now.toISOString().slice(0, 10), -3)
  const [pairs, sent] = await Promise.all([
    db.query<{ a: string; b: string; tz: string; an: string; bn: string }>(
      `select f.a, f.b, f.tz, ua.name as an, ub.name as bn from friendships f
       join users ua on ua.id = f.a join users ub on ub.id = f.b
       where exists (select 1 from messages m where m.day >= $1 and m.sender in (f.a, f.b) and m.recipient in (f.a, f.b))`,
      [since],
    ),
    db.query<{ k: string }>(`select distinct sender::text || recipient::text || day as k from messages where day >= $1`, [since]),
  ])
  const keys = new Set(sent.map((s) => s.k))
  const waiting = new Map<string, string[]>()
  for (const p of pairs) {
    const today = dayIn(p.tz, now)
    const yesterday = addDays(today, -1)
    if (!keys.has(p.a + p.b + yesterday) || !keys.has(p.b + p.a + yesterday)) continue
    if (!keys.has(p.a + p.b + today)) waiting.set(p.a, [...(waiting.get(p.a) ?? []), p.bn])
    if (!keys.has(p.b + p.a + today)) waiting.set(p.b, [...(waiting.get(p.b) ?? []), p.an])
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

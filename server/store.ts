import { FieldValue, type Firestore, type Timestamp } from 'firebase-admin/firestore'

/**
 * What Firestore holds. Only this server reads or writes it: firestore.rules refuses everyone else.
 *
 *   users/{uid}                       one person, with the devices they are signed in on
 *   invites/{code}                    who an invite link belongs to
 *   pairs/{a}_{b}                     one friendship: its days, what is unread, and its last gift
 *   pairs/{a}_{b}/messages/{id}       the gifts; the sender's phone picks the id, so a retry cannot send twice
 *   push/{hash of the address}        the devices that asked for notifications
 *   gone/{uid}                        a deleted account whose sign-in record is still to be removed
 *
 * Every change a person should see also writes their own user document. Its update time is therefore
 * all a waiting screen has to compare, and checking for news costs a single read.
 */
export type Days = Record<string, number>

export interface UserDoc {
  name: string
  hue: number
  invite: string
  tz: string
  at: Timestamp
  /** How many gifts were sent on each day. */
  days: Days
  /** Signed-in devices, with the day each one's cookie was last renewed. */
  sessions: Record<string, string>
  /** Action to [window, hits], for the limits. */
  use: Record<string, [number, number]>
  touched?: Timestamp
}
export interface PairDoc {
  members: [string, string]
  /** The day of a friendship turns at midnight here. Set once, so a trip cannot break a streak. */
  tz: string
  at: Timestamp
  people: Record<string, { name: string; hue: number }>
  days: Record<string, Days>
  unread: Record<string, number>
  seen: Record<string, Timestamp | null>
  last: { ref: string; from: string; at: Timestamp } | null
  /** The latest day on which both sent. The evening reminder looks it up. */
  done: string | null
}
export interface MessageDoc {
  from: string
  ref: string
  day: string
  reaction: string | null
  at: Timestamp
}
export interface PushDoc {
  user: string
  endpoint: string
  p256dh: string
  auth: string
}

export const userRef = (db: Firestore, id: string) => db.collection('users').doc(id)
export const inviteRef = (db: Firestore, code: string) => db.collection('invites').doc(code)
export const goneRef = (db: Firestore, id: string) => db.collection('gone').doc(id)
export const pairRef = (db: Firestore, x: string, y: string) => db.collection('pairs').doc(x < y ? `${x}_${y}` : `${y}_${x}`)
export const pairsOf = (db: Firestore, id: string) => db.collection('pairs').where('members', 'array-contains', id)
export const touch = () => ({ touched: FieldValue.serverTimestamp() })

export function addDay(days: Days, day: string, n: 1 | -1): Days {
  const { [day]: had = 0, ...rest } = days
  return had + n > 0 ? { ...rest, [day]: had + n } : rest
}
export function lastDone(days: PairDoc['days'], [a, b]: PairDoc['members']): string | null {
  const both = Object.keys(days[a] ?? {}).filter((d) => (days[b] ?? {})[d])
  return both.length ? both.reduce((x, y) => (x > y ? x : y)) : null
}

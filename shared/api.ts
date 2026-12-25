import type { Reaction } from './ref.js'
import type { Streak } from './streak.js'

export interface Me {
  id: string
  name: string
  hue: number
  invite: string
  streak: number
  sentToday: boolean
}
export interface Friend {
  id: string
  name: string
  hue: number
  streak: Streak
  unread: number
  last: { ref: string; mine: boolean; at: string } | null
  /** Changes whenever anything between the two does. */
  version: string
}
/** Gifts shown at a time. */
export const PAGE = 20
export interface Message {
  id: string
  mine: boolean
  ref: string
  at: string
  read: boolean
  reaction: Reaction | null
}
export interface State {
  me: Me
  friends: Friend[]
  pushKey: string | null
  /** Sent back when asking for news. The same stamp means nothing changed. */
  stamp: string
}
export type ErrorCode =
  | 'unauthorized'
  | 'bad_request'
  | 'not_found'
  | 'too_many'
  | 'own_invite'
  | 'not_friends'
  | 'too_late'
  | 'unavailable'

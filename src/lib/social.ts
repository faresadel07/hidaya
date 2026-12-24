import { t } from './i18n'
import type { ErrorCode, Friend, Message, State } from '../../shared/api'
import { createSaved, createStore, isRecord } from './store'

/** The only key to the account. It doubles as the recovery code and never appears in a link. */
export const account = createSaved<string | null>('account', null, (v): v is string | null => v === null || (typeof v === 'string' && /^[2-9a-z]{32}$/.test(v)))

export interface Social {
  state: State | null
  status: 'idle' | 'loading' | 'ready' | 'offline'
}
export const social = createStore<Social>({ state: null, status: 'idle' })

export class ApiFailure extends Error {
  readonly code: ErrorCode | 'offline'
  constructor(code: ErrorCode | 'offline') {
    super(code)
    this.code = code
  }
}
export const MESSAGES: Record<ErrorCode | 'offline', string> = {
  offline: t('لا يوجد اتصال بالإنترنت'),
  unavailable: t('الخدمة غير متاحة الآن، حاول بعد قليل'),
  unauthorized: t('رمز الاستعادة غير صحيح'),
  bad_request: t('تعذّر إتمام الطلب'),
  not_found: t('هذا الرابط لم يعد صالحا'),
  too_many: t('محاولات كثيرة، انتظر قليلا'),
  own_invite: t('هذا رابط دعوتك أنت، أرسله إلى صاحبك'),
  not_friends: t('لم تعودا في الصحبة نفسها'),
  too_late: t('مضى وقت التراجع'),
}
export const explain = (e: unknown) => MESSAGES[e instanceof ApiFailure ? e.code : 'unavailable']

async function request<T>(method: string, path: string, body?: unknown, token = account.get()): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new ApiFailure('offline')
  }
  const data: unknown = await res.json().catch(() => null)
  if (res.ok && data !== null) return data as T
  throw new ApiFailure(isRecord(data) && typeof data.error === 'string' && data.error in MESSAGES ? (data.error as ErrorCode) : 'unavailable')
}

/** Drops replies that arrive after a newer one, so an old poll cannot undo a fresh send. */
let latest = 0
async function sync(run: () => Promise<State>): Promise<State> {
  const mine = ++latest
  const owner = account.get()
  const state = await run()
  if (mine === latest && account.get() === owner) social.set({ state, status: 'ready' })
  return state
}

export async function refresh(): Promise<void> {
  if (!account.get()) return
  if (!social.get().state) social.set({ state: null, status: 'loading' })
  try {
    await sync(() => request<State>('GET', '/state'))
  } catch (e) {
    if (e instanceof ApiFailure && e.code === 'unauthorized') signOut()
    else social.set((s) => ({ ...s, status: 'offline' }))
  }
}
const adopt = (token: string, state: State) => {
  latest++
  account.set(token)
  social.set({ state, status: 'ready' })
}
export async function register(name: string) {
  const { token, state } = await request<{ token: string; state: State }>('POST', '/register', { name, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, null)
  adopt(token, state)
}
export async function recover(raw: string) {
  const token = raw.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (token.length !== 32) throw new ApiFailure('unauthorized')
  adopt(token, await request<State>('GET', '/state', undefined, token))
}
export function signOut() {
  latest++
  account.set(null)
  social.set({ state: null, status: 'idle' })
}
export const updateMe = (patch: { name?: string; hue?: number; newInvite?: true }) => sync(() => request<State>('PATCH', '/me', patch))
export async function deleteAccount() {
  await request('DELETE', '/me')
  signOut()
}
export const lookInvite = (code: string) => request<{ name: string; hue: number }>('GET', `/invite/${encodeURIComponent(code)}`)
export const join = (code: string) => sync(() => request<State>('POST', '/join', { code }))
export const removeFriend = (id: string) => sync(() => request<State>('DELETE', `/friends/${id}`))
export const loadMessages = (friend: string, before?: string) =>
  request<{ messages: Message[] }>('GET', `/friends/${friend}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`).then((r) => r.messages)
export async function markSeen(friend: string) {
  social.set((s) => (s.state ? { ...s, state: { ...s.state, friends: s.state.friends.map((f) => (f.id === friend ? { ...f, unread: 0 } : f)) } } : s))
  await request('POST', `/friends/${friend}/seen`, {})
}
export const react = (message: string, reaction: string | null) => request('POST', `/messages/${message}/react`, { reaction })

/** Sends to one or more friends and returns the message ids, for undo. */
export async function send(ref: string, friends: Pick<Friend, 'id'>[]): Promise<string[]> {
  const to = friends.map((f) => ({ id: crypto.randomUUID(), friend: f.id }))
  const post = () => sync(() => request<State>('POST', '/send', { ref, to }))
  try {
    await post()
  } catch (e) {
    // The ids make a second try safe even if the first one did arrive.
    if (!(e instanceof ApiFailure) || e.code !== 'offline' || !navigator.onLine) throw e
    await post()
  }
  return to.map((t) => t.id)
}
export async function unsend(ids: string[]) {
  for (const id of ids) await sync(() => request<State>('DELETE', `/messages/${id}`))
}
export const inviteLink = (code: string) => `${location.origin}/join/${code}`

const LETTERS = (key: string) => {
  const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export async function pushOn(): Promise<boolean> {
  if (!pushSupported() || Notification.permission !== 'granted') return false
  const reg = await navigator.serviceWorker.getRegistration()
  return !!(await reg?.pushManager.getSubscription())
}
export async function enablePush(): Promise<'on' | 'denied' | 'unsupported'> {
  const key = social.get().state?.pushKey
  if (!pushSupported() || !key) return 'unsupported'
  if ((await Notification.requestPermission()) !== 'granted') return 'denied'
  if (!(await navigator.serviceWorker.getRegistration())) return 'unsupported'
  const reg = await navigator.serviceWorker.ready
  const wanted = LETTERS(key)
  let sub = await reg.pushManager.getSubscription()
  const current = sub?.options.applicationServerKey
  if (sub && current && new Uint8Array(current).some((b, i) => b !== wanted[i])) {
    await sub.unsubscribe()
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted })
  await request('POST', '/push', sub.toJSON())
  return 'on'
}
export async function disablePush() {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (!sub) return
  await request('DELETE', '/push', { endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe()
}

/** Checks for news while the app is on screen: often in the friends tab, rarely elsewhere. */
export function keepFresh(seconds: number): () => void {
  let timer = 0
  let stopped = false
  const tick = () => {
    window.clearTimeout(timer)
    if (document.visibilityState !== 'visible' || !account.get()) return
    void refresh().finally(() => {
      window.clearTimeout(timer)
      if (!stopped) timer = window.setTimeout(tick, seconds * 1000)
    })
  }
  const wake = () => document.visibilityState === 'visible' && tick()
  tick()
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  return () => {
    stopped = true
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', wake)
    window.removeEventListener('online', wake)
  }
}

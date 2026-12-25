import { t } from './i18n'
import type { ErrorCode, Friend, Message, State } from '../../shared/api'
import { createSaved, createStore, isRecord } from './store'

/** Whether someone is signed in here. The key itself is in a cookie that no script can read. */
export const account = createSaved<boolean>('signed', false, (v): v is boolean => typeof v === 'boolean')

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
  unauthorized: t('انتهى دخولك على هذا الجهاز، ادخل من جديد'),
  bad_request: t('تعذّر إتمام الطلب'),
  not_found: t('هذا الرابط لم يعد صالحا'),
  too_many: t('محاولات كثيرة، انتظر قليلا'),
  own_invite: t('هذا رابط دعوتك أنت، أرسله إلى صاحبك'),
  not_friends: t('لم تعودا في الصحبة نفسها'),
  too_late: t('مضى وقت التراجع'),
}
export const explain = (e: unknown) => MESSAGES[e instanceof ApiFailure ? e.code : 'unavailable']

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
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
/** Changes on their way. Looking for news waits for them, because their reply is the news. */
let writing = 0
async function sync(run: () => Promise<State | { same: true }>): Promise<void> {
  const mine = ++latest
  const owner = account.get()
  const state = await run()
  if (mine !== latest || account.get() !== owner) return
  if (!('same' in state)) social.set({ state, status: 'ready' })
  // Nothing new, but the connection is back.
  else if (social.get().status !== 'ready') social.set((s) => ({ ...s, status: 'ready' }))
}

async function write(run: () => Promise<State>): Promise<void> {
  writing++
  const before = latest + 1
  try {
    await sync(run)
  } finally {
    writing--
    // Two changes crossed, and the reply that was kept may not know of the other.
    if (latest !== before && !writing) void refresh()
  }
}

export async function refresh(): Promise<void> {
  if (!account.get() || writing) return
  if (!social.get().state) social.set({ state: null, status: 'loading' })
  try {
    const stamp = social.get().state?.stamp
    await sync(() => request<State | { same: true }>('GET', stamp ? `/state?stamp=${stamp}` : '/state'))
  } catch (e) {
    if (e instanceof ApiFailure && e.code === 'unauthorized') leave()
    else social.set((s) => ({ ...s, status: 'offline' }))
  }
}

/** How the last visit to Google ended, for the screen that comes after it. */
export const signInNote = createStore<'cancelled' | 'failed' | null>(null)
/** Leaves for Google. The server brings the person back to `to`. */
export function signIn(to: string) {
  if (!navigator.onLine) throw new ApiFailure('offline')
  location.assign(`/api/auth/google?${new URLSearchParams({ to, tz: Intl.DateTimeFormat().resolvedOptions().timeZone })}`)
}
/** Reads the answer left in the address and cleans it. Runs before the first screen is drawn. */
export function comeBack() {
  const url = new URL(location.href)
  const said = url.searchParams.get('signin')
  if (said === null) return
  url.searchParams.delete('signin')
  history.replaceState(history.state, '', url)
  if (said === 'ok') account.set(true)
  else signInNote.set(said === 'cancelled' ? 'cancelled' : 'failed')
}
function leave() {
  latest++
  account.set(false)
  social.set({ state: null, status: 'idle' })
  // Nobody is signed in here any more, so nobody's gifts may ring here.
  void unsubscribe().catch(() => {})
}
export async function signOut() {
  await disablePush().catch(() => {})
  await request('POST', '/auth/out', {})
  leave()
}
export const updateMe = (patch: { name?: string; hue?: number; newInvite?: true }) => write(() => request<State>('PATCH', '/me', patch))
export async function deleteAccount() {
  await disablePush().catch(() => {})
  await request('DELETE', '/me')
  leave()
}
export const lookInvite = (code: string) => request<{ name: string; hue: number }>('GET', `/invite/${encodeURIComponent(code)}`)
export const join = (code: string) => write(() => request<State>('POST', '/join', { code }))
export const removeFriend = (id: string) => write(() => request<State>('DELETE', `/friends/${id}`))
export const loadMessages = (friend: string, before?: string) =>
  request<{ messages: Message[] }>('GET', `/friends/${friend}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`).then((r) => r.messages)
export async function markSeen(friend: string) {
  social.set((s) => (s.state ? { ...s, state: { ...s.state, friends: s.state.friends.map((f) => (f.id === friend ? { ...f, unread: 0 } : f)) } } : s))
  await request('POST', `/friends/${friend}/seen`, {})
}
export const react = (friend: string, message: string, reaction: string | null) => request('POST', `/friends/${friend}/messages/${message}/react`, { reaction })

export interface Sent {
  id: string
  friend: string
}
/** Sends to one or more friends and returns what was sent, for undo. */
export async function send(ref: string, friends: Pick<Friend, 'id'>[]): Promise<Sent[]> {
  const to = friends.map((f) => ({ id: crypto.randomUUID(), friend: f.id }))
  const post = () => write(() => request<State>('POST', '/send', { ref, to }))
  try {
    await post()
  } catch (e) {
    // The ids make a second try safe even if the first one did arrive.
    if (!(e instanceof ApiFailure) || e.code !== 'offline' || !navigator.onLine) throw e
    await post()
  }
  return to
}
export async function unsend(sent: Sent[]) {
  for (const { id, friend } of sent) await write(() => request<State>('DELETE', `/friends/${friend}/messages/${id}`))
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
  try {
    await request('POST', '/push', sub.toJSON())
  } catch (e) {
    // The server does not know this phone, so it must not look as if it did.
    await unsubscribe().catch(() => {})
    throw e
  }
  return 'on'
}
const subscription = async () => (pushSupported() ? (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) : null)
async function unsubscribe() {
  await (await subscription())?.unsubscribe()
}
export async function disablePush() {
  const sub = await subscription()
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
  // A notification reached this phone while the app is open: what it is about can be shown at once.
  const told = (e: MessageEvent<{ type?: string }>) => e.data?.type === 'news' && tick()
  tick()
  navigator.serviceWorker?.addEventListener('message', told)
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  return () => {
    stopped = true
    window.clearTimeout(timer)
    navigator.serviceWorker?.removeEventListener('message', told)
    document.removeEventListener('visibilitychange', wake)
    window.removeEventListener('online', wake)
  }
}

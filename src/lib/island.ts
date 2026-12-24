import type { ReactNode } from 'react'
import { createStore } from './store'

export interface Notice {
  key: number
  icon?: ReactNode
  title: string
  detail?: string
  action?: { label: string; run: () => void }
}
export const notice = createStore<Notice | null>(null)
let timer = 0
let key = 0
/** One message at a time, shown in the capsule at the top of the screen. */
export function tell(n: Omit<Notice, 'key'>, ms = n.action ? 6000 : 3200) {
  window.clearTimeout(timer)
  const next = { ...n, key: ++key }
  notice.set(next)
  timer = window.setTimeout(() => notice.set((c) => (c?.key === next.key ? null : c)), ms)
}
export const hush = () => notice.set(null)

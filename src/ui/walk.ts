import { useState } from 'react'
import type { Location, NavigationType } from 'react-router-dom'
import { isTab, native, screenOf } from './nav'

export interface Move {
  /** 1 goes deeper, -1 comes back, 0 changes tabs. */
  dir: number
  /** The finger, or the browser, has already moved the screens. */
  still: boolean
}
export interface Walk {
  location: Location
  list: Location[]
  move: Move
  /** The screen showing from underneath while the top one is swiped away. */
  under: Location | null
}

const depth = (path: string) => (isTab(path) ? 0 : path.split('/').filter(Boolean).length)
export function walk(w: Walk, to: Location, type: NavigationType): Walk {
  const from = screenOf(w.location.pathname)
  const path = screenOf(to.pathname)
  const found = type === 'POP' ? w.list.findLastIndex((l) => l.key === to.key) : -1
  const list = type === 'PUSH' ? [...w.list, to] : type === 'REPLACE' ? [...w.list.slice(0, -1), to] : found >= 0 ? w.list.slice(0, found + 1) : [to]
  const step = type === 'PUSH' ? 1 : found >= 0 ? -1 : Math.sign(depth(path) - depth(from))
  return { location: to, list, under: null, move: { dir: from === path || (isTab(from) && isTab(path)) ? 0 : step, still: native.moved || native.swiped } }
}

/** Keeps the walk through the screens, animates it, and lets a finger swipe back from anywhere. */
export function useWalk(location: Location, type: NavigationType) {
  const [state, setState] = useState<Walk>(() => ({ location, list: [location], under: null, move: { dir: 0, still: false } }))
  if (state.location !== location) setState(walk(state, location, type))
  return [state, setState] as const
}


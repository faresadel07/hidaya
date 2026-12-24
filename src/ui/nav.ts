import { createContext } from 'react'
import { useNavigate, type Location } from 'react-router-dom'
import { createStore } from '../lib/store'

/** Every page of the mushaf is one screen, so turning a page never remounts it. */
export const screenOf = (path: string) => (/^\/mushaf(\/|$)/.test(path) ? '/mushaf' : path)
export const TAB_PATHS: readonly string[] = ['/', '/mushaf', '/adhkar', '/friends']
export const isTab = (path: string) => TAB_PATHS.includes(screenOf(path))

/** The screen above this one, for whoever opened it straight from a link. */
export function parentOf(path: string): string {
  if (path === '/about' || path === '/install') return '/settings'
  const up = path.slice(0, path.lastIndexOf('/'))
  return up && up !== '/join' ? up : '/'
}

/** The screens walked through in this visit, the last one on show. */
export const trail: { list: Location[] } = { list: [] }

/** Goes back when there is somewhere to go, otherwise to the parent screen. */
export function useBack(parent: string) {
  const navigate = useNavigate()
  return () => (trail.list.length > 1 ? navigate(-1) : navigate(parent, { replace: true }))
}

/** The browser may already have played its own swipe back; a second animation would repeat it. */
export const native = { moved: false, swiped: false }
if (typeof window !== 'undefined')
  window.addEventListener('popstate', (e) => {
    native.moved = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true
  })

/** False for a screen that only shows from underneath while the one above is being swiped away. */
export const Front = createContext(true)

/** The bars around the mushaf step aside while reading. */
export const chrome = createStore(true)

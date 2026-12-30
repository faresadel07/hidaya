import { registerSW } from 'virtual:pwa-register'
import { t } from './i18n'
import { notice, tell } from './island'

/**
 * A new version downloads in the background and waits. It takes over when nobody is in the middle of something:
 * right after opening, on a tap on its notice, or once the app is put away. Reading is never interrupted.
 */
let swap: ((reload?: boolean) => Promise<void>) | undefined
let worker: ServiceWorkerRegistration | undefined
let waiting = false
/** Set when the person asked for the update, so it is used the moment it is here. */
let wanted = false
let touched = false
let checked = 0

/** Something that must not be cut off, such as a recitation. The app adds its own. */
const busy: (() => boolean)[] = [() => !!document.querySelector('.sheet, input:focus')]
export const keepWhile = (fn: () => boolean) => void busy.push(fn)
const take = () => void swap?.(true)
/** Told once nothing else is being said, so that it covers neither an undo nor the controls of a recitation. */
function offer() {
  if (notice.get() || busy.some((b) => b())) window.setTimeout(offer, 1000)
  else tell({ title: t('وصلت نسخة جديدة'), detail: t('أو تُحدَّث وحدها حين تخرج من التطبيق'), action: { label: t('حدّث'), run: take } }, 9000)
}

export function keepUpToDate() {
  if (!('serviceWorker' in navigator)) return
  // Tells the service worker that this version looks after its own updates. See push-sw.js.
  if ('caches' in window) caches.open('own-updates').catch(() => {})
  window.addEventListener('pointerdown', () => (touched = true), { once: true, passive: true })
  swap = registerSW({
    immediate: true,
    onRegisteredSW: (_, r) => (worker = r),
    onNeedRefresh() {
      // The very first download, met halfway by a second page, is not an update: there is nothing older to replace.
      if (worker && !(worker.active && worker.waiting)) return
      waiting = true
      if (wanted || (!touched && performance.now() < 5000) || (document.hidden && !busy.some((b) => b()))) take()
      else offer()
    },
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (waiting && !busy.some((b) => b())) take()
    } else if (Date.now() - checked > 5 * 60_000) {
      checked = Date.now()
      worker?.update().catch(() => {})
    }
  })
}

/** Looks for a new version now. One that is found is used as soon as it is downloaded. */
export async function lookForUpdate(): Promise<'new' | 'latest' | 'offline'> {
  if (!worker) return navigator.onLine ? 'latest' : 'offline'
  wanted = true
  if (waiting) {
    take()
    return 'new'
  }
  try {
    await worker.update()
  } catch {
    wanted = false
    return 'offline'
  }
  if (worker.installing || worker.waiting) return 'new'
  wanted = false
  return 'latest'
}

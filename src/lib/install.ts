import { createStore } from './store'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
/** Chrome, Edge and Samsung Internet hand over a real install, with the app's own icon and no store. It must be caught early. */
export const installer = createStore<InstallPrompt | null>(null)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installer.set(e as InstallPrompt)
})
window.addEventListener('appinstalled', () => installer.set(null))

export async function install(): Promise<boolean> {
  const p = installer.get()
  if (!p) return false
  await p.prompt()
  const { outcome } = await p.userChoice
  // One prompt can be shown only once.
  installer.set(null)
  return outcome === 'accepted'
}
/** Instagram, Facebook and the like open links in a window that cannot install anything. */
export const insideAnotherApp = () => /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Line\/|; wv\)/i.test(navigator.userAgent)

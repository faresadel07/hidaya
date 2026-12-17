import { haptic } from './storage'

/** Share text via the Web Share API, falling back to clipboard copy. */
export async function shareText(text: string, title = 'هداية'): Promise<'shared' | 'copied' | 'failed'> {
  haptic()
  const payload = `${text}\n\nعبر تطبيق هداية`
  try {
    if (navigator.share) {
      await navigator.share({ title, text: payload })
      return 'shared'
    }
  } catch {
    return 'failed'
  }
  try {
    await navigator.clipboard.writeText(payload)
    return 'copied'
  } catch {
    return 'failed'
  }
}

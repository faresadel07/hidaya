import { t } from '../lib/i18n'
import { Check } from 'lucide-react'
import { tell } from '../lib/island'
import { copy } from '../lib/share'
import { inviteLink } from '../lib/social'
import { createSaved } from '../lib/store'

/** An invitation opened before the account existed is accepted right after it is made. */
export const pending = createSaved<string | null>('invite', null, (v): v is string | null => v === null || typeof v === 'string')

export async function invite(code: string) {
  const url = inviteLink(code)
  if (navigator.share) {
    try {
      await navigator.share({ title: t('هداية'), text: t('انضم إلى صحبتي في هداية، نتبادل آية كل يوم'), url })
      return
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return
    }
  }
  tell((await copy(url)) ? { icon: <Check size={22} color="var(--good)" />, title: t('نُسخ رابط الدعوة'), detail: t('أرسله إلى صاحبك') } : { title: t('انسخ الرابط من صفحة الصحبة') })
}

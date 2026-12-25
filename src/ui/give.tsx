import { t } from '../lib/i18n'
import { Check, CircleAlert } from 'lucide-react'
import { useState } from 'react'
import type { Friend } from '../../shared/api'
import { plain, resolve } from '../lib/content'
import { days } from '../lib/format'
import { tell } from '../lib/island'
import { copy, drawCard, shareFile } from '../lib/share'
import { explain, send, social, unsend } from '../lib/social'
import { buzz } from '../lib/state'
import { createStore } from '../lib/store'
import { Lantern } from './bits'

/** Friends who still need something today come first. */
export function byNeed(list: readonly Friend[]): Friend[] {
  const rank = (f: Friend) => (f.streak.mine ? 2 : f.streak.atRisk || f.streak.theirs ? 0 : 1)
  return [...list].sort((a, b) => rank(a) - rank(b) || b.streak.count - a.streak.count)
}

export const sparks = createStore<{ id: number; x: number; y: number; land: () => void } | null>(null)
let sparkId = 0
const fly = (from: DOMRect) =>
  new Promise<void>((land) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return land()
    sparks.set({ id: ++sparkId, x: from.left + from.width / 2, y: from.top + from.height / 2, land })
  })

/** Sends in one touch, tells what happened, and allows taking it back. */
export async function give(ref: string, to: Friend[], from?: DOMRect): Promise<boolean> {
  buzz()
  const before = new Map(to.map((f) => [f.id, f.streak.count]))
  const sending = send(ref, to)
  sending.catch(() => {})
  if (from) await fly(from)
  try {
    const sent = await sending
    const now = social.get().state?.friends.filter((f) => before.has(f.id)) ?? []
    const grown = now.find((f) => f.streak.mine && f.streak.theirs && f.streak.count > (before.get(f.id) ?? 0))
    const name = to.length === 1 ? to[0].name : t('{0} وآخرين', to[0].name)
    buzz([10, 40, 16])
    tell({
      icon: grown ? <Lantern lit size={26} /> : <Check size={22} color="var(--good)" strokeWidth={3} />,
      title: t('وصلت إلى {0}', name),
      detail: grown ? t('أضاء فانوسكما: {0}', days(grown.streak.count)) : undefined,
      action: {
        label: t('تراجع'),
        run: () =>
          void unsend(sent).then(
            () => tell({ title: t('تم التراجع عن الإرسال') }),
            (e: unknown) => tell({ icon: <CircleAlert size={20} color="var(--bad)" />, title: explain(e) }),
          ),
      },
    })
    return true
  } catch (e) {
    tell({ icon: <CircleAlert size={22} color="var(--bad)" />, title: t('لم تصل'), detail: explain(e) })
    return false
  }
}

export const gift = createStore<string | null>(null)
export const openGift = (ref: string) => gift.set(ref)

export function useShareImage() {
  const [busy, setBusy] = useState(false)
  const run = async (ref: string) => {
    if (busy) return
    setBusy(true)
    try {
      if ((await shareFile(await drawCard(await resolve(ref)), 'hidaya.png')) === 'saved') tell({ icon: <Check size={22} color="var(--good)" />, title: t('حُفظت الصورة في التنزيلات') })
    } catch {
      tell({ icon: <CircleAlert size={22} color="var(--bad)" />, title: t('تعذّر إنشاء الصورة') })
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}
export async function copyRef(ref: string) {
  const ok = await resolve(ref).then((c) => copy(plain(c)), () => false)
  tell(ok ? { icon: <Check size={22} color="var(--good)" />, title: t('نُسخ النص') } : { icon: <CircleAlert size={22} color="var(--bad)" />, title: t('تعذّر النسخ') })
}

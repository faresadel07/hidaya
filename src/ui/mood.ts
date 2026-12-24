import { useContext, useEffect } from 'react'
import { sky } from '../lib/sky'
import { createStore } from '../lib/store'
import { Front } from './nav'

/** A screen can ask for its own hour (dawn for the morning adhkar) and for a dimmer sky. */
export const mood = createStore<{ at: { alt: number; evening: boolean } | null; shade: number; hidden: boolean }>({ at: null, shade: 0, hidden: false })
/** While the sun is being dragged on the Today screen it drives the sky itself. */
export const scrubbing = createStore(false)

export function useMood(at: { alt: number; evening: boolean } | null, shade: number, hidden = false) {
  const alt = at?.alt
  const evening = at?.evening ?? false
  const front = useContext(Front)
  useEffect(() => {
    if (!front) return
    mood.set({ at: alt === undefined ? null : { alt, evening }, shade, hidden })
    // Away from the Today screen the sun rests on the ridge, clear of the text.
    if (at || shade > 0) sky.set((s) => ({ ...s, x: 0.2, y: 0.8 }))
    // The mood is described by its parts; a new object alone is not a change.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [alt, evening, shade, hidden, front])
}

/** What the scene behind the page needs to know about it: how far it is scrolled, and where its open space lies. */
export const stageView = createStore({ scroll: 0, centre: 0 })

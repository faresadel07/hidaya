import { prayerState } from '../lib/prayer'
import { settings, type Mode, type Settings } from '../lib/state'
import { useStore } from '../lib/store'
import { useNow } from './hooks'

/** The mode in force now. The automatic and the light one may turn warm between isha and fajr. */
export function lookOf(s: Settings, now: Date): Mode {
  if ((s.mode !== 'auto' && s.mode !== 'light') || !s.comfortAtNight) return s.mode
  const { today } = prayerState(now, s.place, s)
  return now >= today.isha || now < today.fajr ? 'comfort' : s.mode
}
export function useLook(): Mode {
  const now = useNow(60_000)
  return lookOf(useStore(settings), now)
}

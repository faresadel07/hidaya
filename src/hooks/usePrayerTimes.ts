import { useEffect, useState } from 'react'
import { useLocation } from '../lib/location'
import { usePersistentState } from '../lib/storage'
import { getTimings, type TimingsResult } from '../lib/aladhan'

interface State {
  data: TimingsResult | null
  loading: boolean
  error: string | null
}

/** Loads today's prayer times for the active location + method. */
export function usePrayerTimes() {
  const { coords, status, locate } = useLocation()
  const [method] = usePersistentState('prayer:method', 3)
  const [state, setState] = useState<State>({ data: null, loading: true, error: null })

  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    getTimings(coords, method)
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((e) =>
        alive && setState({ data: null, loading: false, error: e.message ?? 'خطأ' }),
      )
    return () => {
      alive = false
    }
  }, [coords.lat, coords.lng, method])

  return { ...state, coords, status, locate, city: coords.city }
}

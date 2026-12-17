import { useEffect, useState } from 'react'
import { readStore, writeStore } from './storage'

export interface Coords {
  lat: number
  lng: number
  city?: string
}

// Sensible default: Amman, Jordan. Used until the user grants location.
export const DEFAULT_COORDS: Coords = { lat: 31.9539, lng: 35.9106, city: 'عمّان' }

const KEY = 'location'

export function getSavedLocation(): Coords {
  return readStore<Coords>(KEY, DEFAULT_COORDS)
}

export function saveLocation(c: Coords) {
  writeStore(KEY, c)
}

/** Best-effort reverse geocode to an Arabic city name (no key, graceful). */
async function reverseGeocode(lat: number, lng: number): Promise<string | undefined> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=ar&zoom=10`,
      { headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return undefined
    const data = await res.json()
    const a = data.address ?? {}
    return a.city || a.town || a.village || a.state || a.county || undefined
  } catch {
    return undefined
  }
}

export type LocationStatus = 'idle' | 'loading' | 'granted' | 'denied' | 'unsupported'

/** Requests the device location; resolves coords (or null if denied/unsupported). */
export function requestLocation(): Promise<Coords | null> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        const city = await reverseGeocode(latitude, longitude)
        const coords: Coords = { lat: latitude, lng: longitude, city }
        saveLocation(coords)
        resolve(coords)
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 1000 * 60 * 30 },
    )
  })
}

/** Hook that exposes the active location and a way to (re)request a precise one. */
export function useLocation() {
  const [coords, setCoords] = useState<Coords>(getSavedLocation)
  const [status, setStatus] = useState<LocationStatus>('idle')

  const locate = async () => {
    if (!('geolocation' in navigator)) {
      setStatus('unsupported')
      return
    }
    setStatus('loading')
    const c = await requestLocation()
    if (c) {
      setCoords(c)
      setStatus('granted')
    } else {
      setStatus('denied')
    }
  }

  // Try once on mount if the user hasn't been located before.
  useEffect(() => {
    const saved = getSavedLocation()
    if (saved === DEFAULT_COORDS || saved.city === DEFAULT_COORDS.city) {
      // keep default but silently attempt to upgrade
      void locate()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { coords, status, locate }
}

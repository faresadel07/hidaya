import { num } from './format'
import { t } from './i18n'
import { AYAT, loadTiming, placeOf, surahTitle, type Surah } from './quran'
import { reciterName, reciterOf } from './reciters'
import { settings } from './state'
import { createStore } from './store'

/**
 * Two ways to recite, behind one player.
 *
 * A whole surah plays from one file, as music apps play a song: it goes on with the screen off, and the lock screen shows
 * the surah, its cover, its length and a slider. The times of its ayat, shipped with the app, tell which one is being heard.
 *
 * Separate ayat play one file after another. They serve what a single file cannot do exactly: stopping at the end of a page
 * or of some ayat, and hearing each ayah several times.
 */

/** Opens the list of reciters from anywhere: with an ayah to begin a recitation, or `change` for the one being heard. */
export const listening = createStore<{ from: number; reach?: 'surah' } | 'change' | null>(null)

export interface AudioState {
  /** Ayah being recited, or null when the player is closed. */
  id: number | null
  /** Last ayah of the request. */
  until: number
  from: number
  playing: boolean
  loading: boolean
  error: boolean
  repeat: boolean
  /** Which hearing of this ayah it is, from 1, when each ayah is repeated. */
  turn: number
  /** True when a whole surah plays from one file. */
  surah: boolean
  /** 0 to 1 within the surah, or within the ayah when ayat play one by one. */
  at: number
  /** Seconds of the surah, or 0 while unknown. */
  length: number
}
const idle: AudioState = { id: null, until: 0, from: 0, playing: false, loading: false, error: false, repeat: false, turn: 1, surah: false, at: 0, length: 0 }
export const audio = createStore<AudioState>(idle)
const patch = (p: Partial<AudioState>) => audio.set((s) => ({ ...s, ...p }))

/** When to stop by itself: a moment in time, the end of the surah, or never. */
export const sleep = createStore<number | 'surah' | null>(null)

const pad = (n: number) => String(n).padStart(3, '0')
const lastOf = (s: Surah) => s.first + s.ayat - 1
const ayahUrl = (id: number) => {
  const { surah, ayah } = placeOf(id)
  return `https://everyayah.com/data/${reciterOf(settings.get().reciter).id}/${pad(surah.n)}${pad(ayah)}.mp3`
}
const surahUrl = (whole: string, n: number) => `https://cdn.mp3quran.net/audio/${whole}/${pad(n)}.mp3`

let player: HTMLAudioElement | null = null
let ahead: HTMLAudioElement | null = null
/** True while the opening basmala of a surah is heard before its first ayah. */
let opening = false
let retried = false
/** Start of every ayah of the surah being heard, in milliseconds, once known. */
let marks: number[] | null = null
/** The ayah to begin from, while the file or its times are still on their way. */
let pending = 0
/** The second the sound is to begin at, until it is there, and how often it was found elsewhere. */
let landing = 0
let astray = 0
/** Where the file was a moment ago, to notice that it has begun again. */
let last = 0
/** Raised with every new file, so that late answers for an older one are dropped. */
let ticket = 0
/** The file whose name has been told to the phone. */
let named = 0
/** Reciters whose whole surahs could not be reached in this visit. */
const unreachable = new Set<string>()
/** The times of the ayat already here, by recording, so that a tap can begin at its ayah without waiting. */
const times = new Map<string, (number[] | null)[]>()
/** Gives up on a whole surah that is too slow to be heard. */
let patience = 0

/** Fetches the times of a reciter ahead of the tap that needs them. */
export async function readyTimes(reciter = settings.get().reciter) {
  const { whole } = reciterOf(reciter)
  if (!whole || times.has(whole)) return
  try {
    times.set(whole, await loadTiming(whole))
  } catch {
    /* Asked for again when a recitation begins. */
  }
}

/** Called whenever sound can really be heard. The phone shows no card for a sound that is muted, or for a name told too early. */
function heard() {
  const { id } = audio.get()
  if (id === null || pending || element().muted) return
  window.clearTimeout(patience)
  patch({ playing: true, loading: false, error: false })
  if (named !== ticket) {
    named = ticket
    announce(id)
  } else controls()
  position()
}

function element(): HTMLAudioElement {
  if (player) return player
  const el = new Audio()
  player = el
  el.preload = 'auto'
  // On iPhone this makes it a recitation, not a sound effect: it plays with the silent switch on and with the screen off.
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'playback'
  el.addEventListener('playing', () => {
    el.playbackRate = settings.get().rate
    // Muted, it is still on its way to the wanted ayah.
    if (el.muted || pending) patch({ playing: true, loading: true, error: false })
    else heard()
  })
  el.addEventListener('waiting', () => patch({ loading: true }))
  el.addEventListener('pause', () => {
    if (!el.ended) patch({ playing: false })
  })
  el.addEventListener('loadedmetadata', begin)
  el.addEventListener('seeked', () => {
    last = el.currentTime
    if (!pending && el.muted) {
      el.muted = false
      if (!el.paused) heard()
    }
    position()
  })
  el.addEventListener('timeupdate', () => (audio.get().surah ? followSurah() : followAyah()))
  el.addEventListener('ended', () => {
    const { id, turn, surah } = audio.get()
    if (id === null) return
    if (surah) finishSurah()
    else if (opening) startAyah(id, false)
    else if (turn < settings.get().each) again(turn + 1)
    else if (!due()) step(1)
  })
  el.addEventListener('error', () => {
    const { id, surah } = audio.get()
    if (id === null || !el.getAttribute('src')) return
    if (!retried) {
      retried = true
      const mine = ticket
      window.setTimeout(() => {
        if (ticket !== mine) return
        if (surah) startSurah(id)
        else startAyah(id, opening)
      }, 1200)
    } else if (surah && navigator.onLine) {
      // The other source has the same reciter, ayah by ayah.
      unreachable.add(reciterOf(settings.get().reciter).whole ?? '')
      startAyah(id, false)
    } else patch({ playing: false, loading: false, error: true })
  })
  return el
}

const load = (el: HTMLAudioElement, url: string, at = 0) => {
  el.src = url
  // Set before the file is here, this is where it opens. Always set: the place asked of a file that never came would stay.
  el.currentTime = at
  // A new source starts at the default speed, so the chosen one is made the default.
  el.defaultPlaybackRate = el.playbackRate = settings.get().rate
  sound(el)
}
const sound = (el: HTMLAudioElement) =>
  el.play().catch((e: unknown) => {
    // Superseded by a newer request, which reports for itself.
    if ((e as DOMException).name === 'AbortError') return
    if ((e as DOMException).name === 'NotAllowedError') patch({ playing: false, loading: false })
  })

/** Picks the way to recite from this ayah on. */
function open(id: number) {
  const { whole } = reciterOf(settings.get().reciter)
  const { surah } = placeOf(id)
  if (whole && !unreachable.has(whole) && settings.get().each === 1 && audio.get().until >= lastOf(surah)) startSurah(id)
  else startAyah(id)
}

/* ---------- a whole surah ---------- */

function startSurah(id: number) {
  const el = element()
  const { surah, ayah } = placeOf(id)
  const whole = reciterOf(settings.get().reciter).whole ?? ''
  const { until, repeat, id: was, surah: before } = audio.get()
  if (was !== id || !before) retried = false
  const mine = ++ticket
  opening = false
  marks = times.get(whole)?.[surah.n - 1] ?? null
  last = 0
  pending = ayah > 1 ? ayah : 0
  landing = astray = 0
  patch({ id, surah: true, loading: true, error: false, turn: 1, at: 0, length: 0 })
  // A slow or a silent source is left for the separate ayat, which are small and begin at once.
  window.clearTimeout(patience)
  patience = window.setTimeout(() => {
    if (ticket === mine && audio.get().loading && !el.paused && navigator.onLine) startAyah(id, false)
  }, 9000)
  if (!marks)
    void readyTimes().then(() => {
      if (ticket !== mine) return
      marks = times.get(whole)?.[surah.n - 1] ?? null
      if (marks || !pending) begin()
      // Without the times the surah is still heard from its start, but it cannot begin in the middle.
      else startAyah(id)
    })
  // With the times here the file itself opens at the ayah. Without them nothing is heard until they come, yet the sound
  // must start now, while the tap still counts.
  el.muted = pending > 0 && !marks
  // iPhone gives the sound away for good when a file ends with the screen off. A file that loops never ends:
  // the next one takes its place just before.
  el.loop = until > lastOf(surah) || repeat
  load(el, surahUrl(whole, surah.n), pending && marks ? marks[pending - 1] / 1000 : 0)
}

/** Goes to the wanted ayah as soon as both the file and the times are here. */
function begin() {
  const el = element()
  if (pending && marks && el.readyState >= 1) {
    const to = marks[pending - 1] / 1000
    pending = 0
    landing = to
    // Usually the file has opened there by itself. If not, nothing is heard on the way.
    if (el.muted || Math.abs(el.currentTime - to) > 0.5) {
      el.muted = true
      el.currentTime = to
    }
  }
  position()
}

function followSurah() {
  const el = element()
  const { id } = audio.get()
  const { currentTime: t, duration: d } = el
  if (id === null || pending || el.seeking || !(d > 0)) return
  if (landing) {
    // Safari may name the start of the file for a moment: the page must not turn there and back.
    if (t < landing - 2) {
      if (++astray === 2) {
        el.muted = true
        el.currentTime = landing
      } else if (astray > 6) startAyah(id, false)
      return
    }
    // A hair before the ayah is still the ayah before.
    if (t < landing - 0.06) return
    landing = 0
  }
  const wrapped = last > d - 2.5 && t < last - 2
  // Some browsers go on after a wait without saying so.
  if (audio.get().loading && !el.paused && t > last && t - last < 2) heard()
  last = t
  if (wrapped || (el.loop && d - t < 0.28)) return finishSurah()
  const { surah } = placeOf(id)
  let now = id
  if (marks) {
    let k = 0
    while (k + 1 < surah.ayat && marks[k + 1] <= t * 1000 + 60) k++
    now = surah.first + k
  }
  if (now !== id && due()) return
  patch({ id: now, at: t / d, length: d })
}

function finishSurah() {
  const { id, until, from, repeat } = audio.get()
  if (id === null) return
  const end = lastOf(placeOf(id).surah)
  if (sleep.get() === 'surah') {
    sleep.set(null)
    player$.stop()
  } else if (due()) return
  else if (until > end) open(end + 1)
  else if (repeat) open(from)
  else player$.stop()
}

/** To the surah after or before this one, for the lock screen and headphones. */
function hop(by: 1 | -1) {
  const { id } = audio.get()
  if (id === null) return
  const el = element()
  const { surah } = placeOf(id)
  // As with songs, the first step back returns to the beginning.
  if (by < 0 && el.currentTime > 6) {
    landing = 0
    el.currentTime = 0
    return
  }
  const to = by > 0 ? lastOf(surah) + 1 : placeOf(Math.max(1, surah.first - 1)).surah.first
  if (to > AYAT) return
  const { until, from } = audio.get()
  patch({ until: Math.max(until, lastOf(placeOf(to).surah)), from: Math.min(from, to) })
  open(to)
}

/* ---------- ayah by ayah ---------- */

/** Hears the same ayah once more, from the file already here. */
function again(turn: number) {
  const el = element()
  patch({ turn, at: 0 })
  el.currentTime = 0
  void sound(el)
}

/** Every surah but the first (where it is an ayah) and at-Tawbah (which has none) opens with the basmala. */
const opensWithBasmala = (id: number) => {
  const { surah, ayah } = placeOf(id)
  return ayah === 1 && surah.n !== 1 && surah.n !== 9
}

function startAyah(id: number, basmala = opensWithBasmala(id)) {
  const el = element()
  ticket++
  window.clearTimeout(patience)
  if (audio.get().id !== id || audio.get().surah) retried = false
  opening = basmala
  pending = 0
  marks = null
  el.muted = el.loop = false
  patch({ id, surah: false, loading: true, error: false, turn: 1, at: 0, length: 0 })
  load(el, ayahUrl(basmala ? 1 : id))
  const next = basmala ? id : id + 1
  if (next <= audio.get().until) {
    ahead ??= new Audio()
    ahead.preload = 'auto'
    ahead.src = ayahUrl(next)
  }
}

function followAyah() {
  const el = element()
  if (!opening && el.duration > 0) patch({ at: el.currentTime / el.duration })
}

function step(by: 1 | -1, asked = false) {
  const { id, until, from, repeat } = audio.get()
  if (id === null) return
  const to = id + by
  if (asked) {
    if (to < 1 || to > AYAT) return
    // Skipping past the end carries on instead of stopping dead.
    patch({ until: Math.max(until, to), from: Math.min(from, to) })
    startAyah(to)
  } else if (to <= until) {
    if (placeOf(to).ayah === 1) open(to)
    else startAyah(to)
  } else if (repeat) open(from)
  else player$.stop()
}

/* ---------- both ---------- */

/** Ends for the night between two ayat, never in the middle of one. */
function due(): boolean {
  const at = sleep.get()
  if (typeof at !== 'number' || Date.now() < at) return false
  sleep.set(null)
  player$.pause()
  return true
}

export const player$ = {
  play(from: number, until = from) {
    patch({ from, until: Math.min(Math.max(until, from), AYAT) })
    open(from)
  },
  resume() {
    const s = audio.get()
    if (s.id === null) return
    if (s.error) open(s.id)
    else void sound(element())
  },
  pause() {
    if (audio.get().id !== null) element().pause()
  },
  toggle: () => (audio.get().playing ? player$.pause() : player$.resume()),
  /** To the ayah after or before. */
  step(by: 1 | -1) {
    const { id, surah: whole } = audio.get()
    if (id === null) return
    if (!whole) return step(by, true)
    const to = id + by
    if (to < 1 || to > AYAT) return
    const { surah, ayah } = placeOf(to)
    if (surah !== placeOf(id).surah || !marks) return hop(by)
    landing = 0
    element().currentTime = marks[ayah - 1] / 1000
    patch({ id: to })
  },
  /** To a place in the surah, 0 to 1. */
  seek(at: number) {
    const el = element()
    if (!audio.get().surah || !(el.duration > 0) || pending) return
    landing = 0
    // The very end belongs to the next surah.
    el.currentTime = Math.min(at * el.duration, el.duration - 1)
    patch({ at })
  },
  repeat() {
    const { repeat, surah, id, until } = audio.get()
    patch({ repeat: !repeat })
    if (surah && id !== null) element().loop = !repeat || until > lastOf(placeOf(id).surah)
  },
  /** Applies a newly chosen reciter from the current ayah on. */
  async reload() {
    const { reciter } = settings.get()
    // The voice being heard goes on until the times of the new one are here, but not for long.
    await Promise.race([readyTimes(reciter), new Promise((r) => window.setTimeout(r, 1200))])
    const { id } = audio.get()
    if (id !== null && settings.get().reciter === reciter) open(id)
  },
  stop() {
    ticket++
    window.clearTimeout(patience)
    pending = 0
    sleep.set(null)
    if (player) {
      player.pause()
      player.removeAttribute('src')
      player.load()
    }
    audio.set({ ...idle, repeat: audio.get().repeat })
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = 'none'
    }
  },
}

/** Puts the recitation on the lock screen, in the Dynamic Island and on headphones' controls: the surah, the reciter and the cover of the surah. */
function announce(id: number) {
  if (!('mediaSession' in navigator)) return
  const { surah, ayah } = placeOf(id)
  navigator.mediaSession.metadata = new MediaMetadata({
    title: audio.get().surah ? surahTitle(surah) : t('{0}، الآية {1}', surahTitle(surah), num(ayah)),
    artist: reciterName(settings.get().reciter),
    album: t('هداية'),
    artwork: [{ src: new URL(`/art/${pad(surah.n)}.jpg`, location.origin).href, sizes: '800x800', type: 'image/jpeg' }],
  })
  controls()
}
function controls() {
  if (!('mediaSession' in navigator)) return
  const { surah } = audio.get()
  const on = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
    try {
      navigator.mediaSession.setActionHandler(action, fn)
    } catch {
      /* Older browsers know fewer actions. */
    }
  }
  on('play', () => player$.resume())
  on('pause', () => player$.pause())
  on('stop', () => player$.stop())
  on('nexttrack', () => (surah ? hop(1) : step(1, true)))
  on('previoustrack', () => (surah ? hop(-1) : step(-1, true)))
  on('seekto', surah ? (e) => e.seekTime !== undefined && player$.seek(e.seekTime / element().duration) : null)
  // Left out on purpose: with these, phones show ten-second jumps in place of the next and the previous surah.
  on('seekbackward', null)
  on('seekforward', null)
}
/** The length and the place of the surah for the slider of the lock screen. */
function position() {
  if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return
  const el = element()
  try {
    if (audio.get().surah && Number.isFinite(el.duration) && el.duration > 0) navigator.mediaSession.setPositionState({ duration: el.duration, playbackRate: el.playbackRate, position: Math.min(el.currentTime, el.duration) })
    else navigator.mediaSession.setPositionState()
  } catch {
    /* Some browsers refuse a state between two files. */
  }
}

let each = settings.get().each
settings.subscribe(() => {
  const s = settings.get()
  if (player && player.playbackRate !== s.rate) {
    player.defaultPlaybackRate = player.playbackRate = s.rate
    position()
  }
  const more = s.each > 1 && each === 1
  each = s.each
  // Repeating each ayah needs the separate files.
  const { id, surah } = audio.get()
  if (more && surah && id !== null) startAyah(id, false)
})
audio.subscribe(() => {
  const { id, playing, loading } = audio.get()
  // While a file is on its way nothing is said: it is neither playing nor paused.
  if ('mediaSession' in navigator && id !== null && (playing || !loading)) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'
})

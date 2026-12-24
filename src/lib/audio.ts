import { t } from './i18n'
import { AYAT, placeOf, surahTitle } from './quran'
import { settings } from './state'
import { createStore } from './store'
import { num } from './format'

/** Every one of these has been checked: all 6236 ayat are there, and none is cut short. */
export const RECITERS: readonly { id: string; name: string; style?: string }[] = [
  { id: 'Alafasy_128kbps', name: t('مشاري العفاسي') },
  { id: 'Husary_128kbps', name: t('محمود خليل الحصري') },
  { id: 'Husary_128kbps_Mujawwad', name: t('محمود خليل الحصري'), style: t('مجوّد') },
  { id: 'Minshawy_Murattal_128kbps', name: t('محمد صديق المنشاوي') },
  { id: 'Minshawy_Mujawwad_192kbps', name: t('محمد صديق المنشاوي'), style: t('مجوّد') },
  { id: 'Abdul_Basit_Murattal_192kbps', name: t('عبد الباسط عبد الصمد') },
  { id: 'Abdul_Basit_Mujawwad_128kbps', name: t('عبد الباسط عبد الصمد'), style: t('مجوّد') },
  { id: 'Mohammad_al_Tablaway_128kbps', name: t('محمد الطبلاوي') },
  { id: 'MaherAlMuaiqly128kbps', name: t('ماهر المعيقلي') },
  { id: 'Abdurrahmaan_As-Sudais_192kbps', name: t('عبد الرحمن السديس') },
  { id: 'Saood_ash-Shuraym_128kbps', name: t('سعود الشريم') },
  { id: 'Yasser_Ad-Dussary_128kbps', name: t('ياسر الدوسري') },
  { id: 'Nasser_Alqatami_128kbps', name: t('ناصر القطامي') },
  { id: 'Abu_Bakr_Ash-Shaatree_128kbps', name: t('أبو بكر الشاطري') },
  { id: 'ahmed_ibn_ali_al_ajamy_128kbps', name: t('أحمد العجمي') },
  { id: 'Hudhaify_128kbps', name: t('علي الحذيفي') },
  { id: 'Muhammad_Ayyoub_128kbps', name: t('محمد أيوب') },
  { id: 'Ghamadi_40kbps', name: t('سعد الغامدي') },
  { id: 'Ali_Jaber_64kbps', name: t('علي جابر') },
  { id: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps', name: t('عبد الله الجهني') },
  { id: 'Salah_Al_Budair_128kbps', name: t('صلاح البدير') },
  { id: 'Muhsin_Al_Qasim_192kbps', name: t('عبد المحسن القاسم') },
  { id: 'Fares_Abbad_64kbps', name: t('فارس عباد') },
  { id: 'Hani_Rifai_192kbps', name: t('هاني الرفاعي') },
  { id: 'Abdullah_Basfar_192kbps', name: t('عبد الله بصفر') },
  { id: 'Muhammad_Jibreel_128kbps', name: t('محمد جبريل') },
  { id: 'Salaah_AbdulRahman_Bukhatir_128kbps', name: t('صلاح بو خاطر') },
  { id: 'Ibrahim_Akhdar_32kbps', name: t('إبراهيم الأخضر') },
  { id: 'Sahl_Yassin_128kbps', name: t('سهل ياسين') },
  { id: 'Yaser_Salamah_128kbps', name: t('ياسر سلامة') },
  { id: 'Akram_AlAlaqimy_128kbps', name: t('أكرم العلاقمي') },
  { id: 'Ali_Hajjaj_AlSuesy_128kbps', name: t('علي حجاج السويسي') },
  { id: 'Muhammad_AbdulKareem_128kbps', name: t('محمد عبد الكريم') },
  { id: 'Karim_Mansoori_40kbps', name: t('كريم منصوري') },
  { id: 'aziz_alili_128kbps', name: t('عزيز عليلي') },
  { id: 'Husary_Muallim_128kbps', name: t('محمود خليل الحصري'), style: t('معلّم') },
  { id: 'Ayman_Sowaid_64kbps', name: t('أيمن سويد'), style: t('معلّم') },
]
export const reciterOf = (id: string) => RECITERS.find((r) => r.id === id) ?? RECITERS[0]
export const reciterName = (id: string) => {
  const r = reciterOf(id)
  return r.style ? t('{0}، {1}', r.name, r.style) : r.name
}

/** Opens the list of reciters from anywhere: with an ayah to begin a recitation, or `change` for the one being heard. */
export const listening = createStore<{ from: number } | 'change' | null>(null)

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
  /** 0 to 1 within the current ayah. */
  at: number
}
const idle: AudioState = { id: null, until: 0, from: 0, playing: false, loading: false, error: false, repeat: false, at: 0 }
export const audio = createStore<AudioState>(idle)
const patch = (p: Partial<AudioState>) => audio.set((s) => ({ ...s, ...p }))

const pad = (n: number) => String(n).padStart(3, '0')
const urlOf = (id: number) => {
  const { surah, ayah } = placeOf(id)
  return `https://everyayah.com/data/${reciterOf(settings.get().reciter).id}/${pad(surah.n)}${pad(ayah)}.mp3`
}

let player: HTMLAudioElement | null = null
let ahead: HTMLAudioElement | null = null
/** True while the opening basmala of a surah is heard before its first ayah. */
let opening = false
let retried = false

function element(): HTMLAudioElement {
  if (player) return player
  const el = new Audio()
  player = el
  el.preload = 'auto'
  el.addEventListener('playing', () => patch({ playing: true, loading: false, error: false }))
  el.addEventListener('waiting', () => patch({ loading: true }))
  el.addEventListener('pause', () => {
    if (!el.ended) patch({ playing: false })
  })
  el.addEventListener('timeupdate', () => {
    if (!opening && el.duration > 0) patch({ at: el.currentTime / el.duration })
  })
  el.addEventListener('ended', () => {
    const { id } = audio.get()
    if (id === null) return
    if (opening) start(id, false)
    else step(1)
  })
  el.addEventListener('error', () => {
    const { id } = audio.get()
    if (id === null || !el.getAttribute('src')) return
    if (!retried) {
      retried = true
      window.setTimeout(() => {
        if (audio.get().id === id) start(id, opening)
      }, 1200)
    } else patch({ playing: false, loading: false, error: true })
  })
  return el
}

/** Every surah but the first (where it is an ayah) and at-Tawbah (which has none) opens with the basmala. */
const opensWithBasmala = (id: number) => {
  const { surah, ayah } = placeOf(id)
  return ayah === 1 && surah.n !== 1 && surah.n !== 9
}

function start(id: number, basmala = opensWithBasmala(id)) {
  const el = element()
  if (audio.get().id !== id) retried = false
  opening = basmala
  patch({ id, loading: true, error: false, at: 0 })
  el.src = urlOf(basmala ? 1 : id)
  el.play().catch((e: unknown) => {
    // Superseded by a newer request, which reports for itself.
    if ((e as DOMException).name === 'AbortError') return
    if ((e as DOMException).name === 'NotAllowedError') patch({ playing: false, loading: false })
  })
  const next = basmala ? id : id + 1
  if (next <= audio.get().until) {
    ahead ??= new Audio()
    ahead.preload = 'auto'
    ahead.src = urlOf(next)
  }
  announce(id)
}

export const player$ = {
  play(from: number, until = from) {
    patch({ from, until: Math.min(Math.max(until, from), AYAT), repeat: audio.get().repeat })
    start(from)
  },
  toggle() {
    const s = audio.get()
    if (s.id === null) return
    if (s.error) start(s.id)
    else if (s.playing) element().pause()
    else void element().play().catch(() => patch({ playing: false }))
  },
  next: () => step(1, true),
  previous: () => step(-1, true),
  repeat: () => patch({ repeat: !audio.get().repeat }),
  /** Applies a newly chosen reciter from the current ayah on. */
  reload() {
    const { id } = audio.get()
    if (id !== null) start(id, false)
  },
  stop() {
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

function step(by: 1 | -1, asked = false) {
  const { id, until, from, repeat } = audio.get()
  if (id === null) return
  const to = id + by
  if (asked) {
    if (to < 1 || to > AYAT) return
    // Skipping past the end carries on instead of stopping dead.
    patch({ until: Math.max(until, to), from: Math.min(from, to) })
    start(to)
  } else if (to <= until) start(to)
  else if (repeat) start(from)
  else player$.stop()
}

/** Puts the recitation on the lock screen, in the Dynamic Island and on headphones' controls. */
function announce(id: number) {
  if (!('mediaSession' in navigator)) return
  const { surah, ayah } = placeOf(id)
  const ms = navigator.mediaSession
  ms.metadata = new MediaMetadata({
    title: t('{0}، الآية {1}', surahTitle(surah), num(ayah)),
    artist: reciterName(settings.get().reciter),
    album: t('هداية'),
    artwork: [
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
  })
  const on = (action: MediaSessionAction, fn: () => void) => {
    try {
      ms.setActionHandler(action, fn)
    } catch {
      /* Older browsers know fewer actions. */
    }
  }
  on('play', () => player$.toggle())
  on('pause', () => player$.toggle())
  on('stop', () => player$.stop())
  on('nexttrack', () => player$.next())
  on('previoustrack', () => player$.previous())
}
audio.subscribe(() => {
  if ('mediaSession' in navigator && audio.get().id !== null) navigator.mediaSession.playbackState = audio.get().playing ? 'playing' : 'paused'
})

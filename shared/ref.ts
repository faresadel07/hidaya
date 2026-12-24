import { ADHKAR_IDS, HADITH_IDS, SURAH_AYAT } from './ids.js'

/**
 * Friends never exchange text. They exchange references to content that ships
 * with the app and was verified at build time, so nobody can send an altered
 * ayah or an invented hadith.
 *   q:2:255-257   ayat      s:morning          a whole adhkar set
 *   h:3053        hadith    d:morning/kursi    one dhikr
 */
export type Ref =
  | { kind: 'ayah'; surah: number; from: number; to: number }
  | { kind: 'dhikr'; set: string; id: string }
  | { kind: 'set'; set: string }
  | { kind: 'hadith'; id: number }

export const MAX_AYAT = 10

export function parseRef(raw: unknown): Ref | null {
  if (typeof raw !== 'string' || raw.length > 60) return null
  let m = /^q:(\d{1,3}):(\d{1,3})-(\d{1,3})$/.exec(raw)
  if (m) {
    const [surah, from, to] = [Number(m[1]), Number(m[2]), Number(m[3])]
    const count = SURAH_AYAT[surah - 1]
    if (!count || from < 1 || to < from || to > count || to - from >= MAX_AYAT) return null
    return { kind: 'ayah', surah, from, to }
  }
  m = /^d:([a-z]+)\/([a-z0-9-]+)$/.exec(raw)
  if (m) {
    const [, set, id] = m
    return Object.hasOwn(ADHKAR_IDS, set) && ADHKAR_IDS[set].includes(id) ? { kind: 'dhikr', set, id } : null
  }
  m = /^s:([a-z]+)$/.exec(raw)
  if (m) return Object.hasOwn(ADHKAR_IDS, m[1]) ? { kind: 'set', set: m[1] } : null
  m = /^h:(\d{1,7})$/.exec(raw)
  if (m) return HADITH_IDS.includes(Number(m[1])) ? { kind: 'hadith', id: Number(m[1]) } : null
  return null
}

export function formatRef(ref: Ref): string {
  switch (ref.kind) {
    case 'ayah':
      return `q:${ref.surah}:${ref.from}-${ref.to}`
    case 'dhikr':
      return `d:${ref.set}/${ref.id}`
    case 'set':
      return `s:${ref.set}`
    case 'hadith':
      return `h:${ref.id}`
  }
}

export const REACTIONS = {
  amin: 'آمين',
  jazak: 'جزاك الله خيرا',
  barak: 'بارك الله فيك',
  athar: 'لامست قلبي',
} as const
export type Reaction = keyof typeof REACTIONS
export const isReaction = (v: unknown): v is Reaction => typeof v === 'string' && Object.hasOwn(REACTIONS, v)

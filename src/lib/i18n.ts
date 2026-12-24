/**
 * Arabic is the language of the source: every phrase is written in Arabic and is its own key.
 * The English dictionary is a separate file that only the English interface downloads.
 * A change of language reloads the app, so EN never changes while it runs.
 */
export let EN = false
/** 1 when the next thing lies to the left, as in Arabic; -1 in English. */
export let DIR: 1 | -1 = 1
export let extra: { surahs: [name: string, meaning: string][]; cities: Record<string, string> } = { surahs: [], cities: {} }
let words: Record<string, string> = {}

export async function loadLanguage(lang: 'ar' | 'en'): Promise<void> {
  if (lang !== 'en') return
  const [en, surahs, cities] = await Promise.all([import('./en'), import('../data/surah-names-en.json'), import('../data/cities-en.json')])
  words = en.default
  extra = { surahs: surahs.default as [string, string][], cities: cities.default }
  EN = true
  DIR = -1
  document.documentElement.lang = 'en'
  document.documentElement.dir = 'ltr'
  document.title = 'Hidaya'
}
/** {0}, {1} stand for the values that follow. */
export function t(arabic: string, ...values: (string | number)[]): string {
  const s = EN ? (words[arabic] ?? arabic) : arabic
  return values.length ? s.replace(/\{(\d)\}/g, (_, i) => String(values[Number(i)])) : s
}
/** A place found by GPS is stored as «قرب» and the nearest city. */
export const cityName = (name: string): string => {
  if (!EN) return name
  return name.startsWith('قرب ') ? t('قرب {0}', cityName(name.slice(4))) : (extra.cities[name] ?? t(name))
}

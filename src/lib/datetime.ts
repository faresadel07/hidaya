// Date / Hijri helpers. Prayer times are static placeholders in Phase 1
// and will be wired to the Aladhan API in Phase 2.

const arDigits = (s: string | number) =>
  String(s).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

/** Hijri date in Arabic, e.g. "٢٢ ذو القعدة ١٤٤٥ هـ". */
export function hijriToday(): string {
  try {
    const fmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    return fmt.format(new Date()).replace('هـ', '').trim() + ' هـ'
  } catch {
    return ''
  }
}

/** Gregorian date in Arabic, e.g. "الخميس، ٢٦ يونيو". */
export function gregorianToday(): string {
  try {
    return new Intl.DateTimeFormat('ar', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date())
  } catch {
    return ''
  }
}

export interface Prayer {
  key: string
  name: string
  time: string // 24h "HH:MM"
}

// Placeholder schedule for Phase 1 (replaced by real location-based times in Phase 2).
export const placeholderPrayers: Prayer[] = [
  { key: 'fajr', name: 'الفجر', time: '04:32' },
  { key: 'sunrise', name: 'الشروق', time: '05:50' },
  { key: 'dhuhr', name: 'الظهر', time: '12:11' },
  { key: 'asr', name: 'العصر', time: '15:28' },
  { key: 'maghrib', name: 'المغرب', time: '19:38' },
  { key: 'isha', name: 'العشاء', time: '20:52' },
]

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** 12h Arabic-digit label, e.g. "٤:٣٢". */
export function prayerLabel(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const h12 = h % 12 === 0 ? 12 : h % 12
  return arDigits(`${h12}:${String(m).padStart(2, '0')}`)
}

/** Index of the next upcoming prayer relative to now. */
export function nextPrayerIndex(prayers: Prayer[]): number {
  const now = new Date()
  const mins = now.getHours() * 60 + now.getMinutes()
  const idx = prayers.findIndex((p) => toMinutes(p.time) > mins)
  return idx === -1 ? 0 : idx
}

export const toArabicNumber = arDigits

// Independent reference times from the Aladhan API, used by tests/prayer.test.ts.
import { writeFile } from 'node:fs/promises'
const cases = [
  ['jordan', 23, 31.955, 35.945, 'Asia/Amman'], ['jordan', 23, 32.556, 35.85, 'Asia/Amman'], ['jordan', 23, 29.527, 35.008, 'Asia/Amman'],
  ['makkah', 4, 21.427, 39.826, 'Asia/Riyadh'], ['egypt', 5, 30.063, 31.25, 'Africa/Cairo'], ['mwl', 3, 53.333, -6.249, 'Europe/Dublin'],
  ['turkey', 13, 41.014, 28.95, 'Europe/Istanbul'], ['isna', 2, 40.714, -74.006, 'America/New_York'], ['karachi', 1, 24.861, 67.01, 'Asia/Karachi'],
]
const dates = ['24-12-2026', '20-03-2027', '15-02-2027', '21-06-2027', '10-09-2027']
const out = []
// One request at a time: the public API is rate limited.
for (const [method, id, lat, lng, tz] of cases) for (const date of dates) {
  const u = `https://api.aladhan.com/v1/timings/${date}?latitude=${lat}&longitude=${lng}&method=${id}&timezonestring=${tz}&latitudeAdjustmentMethod=1&iso8601=true`
  let r = await fetch(u)
  for (let i = 0; r.status === 429 && i < 5; i++) { await new Promise((ok) => setTimeout(ok, 3000)); r = await fetch(u) }
  if (!r.ok) throw new Error(`${r.status} ${u}`)
  const { timings: t, date: d } = (await r.json()).data
  out.push({ method, lat, lng, tz, date, hijri: d.hijri.date, times: Object.fromEntries(['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((k) => [k.toLowerCase(), t[k]])) })
  await new Promise((ok) => setTimeout(ok, 400))
}
await writeFile('tests/fixtures/aladhan.json', JSON.stringify(out.sort((a, b) => (a.method + a.lat + a.date).localeCompare(b.method + b.lat + b.date)), null, 1))
console.log(out.length)

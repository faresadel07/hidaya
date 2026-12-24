// English for the interface language switch, from the same primary sources:
// the Rowwad Translation Center's Quran (QuranEnc), HadeethEnc and Hisn al-Muslim.
// Nothing here is written by hand. Run after build-content.mjs: node scripts/content/english.mjs
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { words } from './words.mjs'

const root = path.resolve(import.meta.dirname, '../..')
const cache = path.join(root, '.content-cache/en')
const out = path.join(root, 'static/data/en')
const read = async (f) => JSON.parse(await readFile(path.join(root, 'static/data', f), 'utf8'))
const problems = []
async function get(file, url, raw = false) {
  const p = path.join(cache, file)
  try {
    await access(p)
  } catch {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    await mkdir(path.dirname(p), { recursive: true })
    await writeFile(p, Buffer.from(await res.arrayBuffer()))
  }
  const text = (await readFile(p, 'utf8')).replace(/^\uFEFF/, '')
  return raw ? text : JSON.parse(text)
}
async function pool(items, n, fn) {
  const res = []
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const k = i++
      res[k] = await fn(items[k])
    }
  }))
  return res
}
const clean = (s) => s.replace(/[\u200b-\u200f]/g, '').replace(/\s+/g, ' ').trim()

// ---------- Quran ----------
const { surahs } = JSON.parse(await readFile(path.join(root, 'src/data/quran-index.json'), 'utf8'))
const editions = await get('list.json', 'https://quranenc.com/api/v1/translations/list/en')
const edition = editions.translations.find((t) => t.key === 'english_rwwad')
const quran = await pool(surahs.map((_, i) => i + 1), 6, (n) => get(`quran/${n}.json`, `https://quranenc.com/api/v1/translation/sura/english_rwwad/${n}`))
quran.forEach((q, i) => {
  if (q.result.length !== surahs[i][1]) problems.push(`surah ${i + 1}: ${q.result.length} ayat`)
  q.result.forEach((a, k) => (Number(a.aya) !== k + 1 || !a.translation.trim()) && problems.push(`surah ${i + 1}: ayah ${k + 1}`))
})
const chapters = (await get('chapters.json', 'https://api.quran.com/api/v4/chapters?language=en')).chapters

// ---------- hadith ----------
const hadith = (await read('hadith.json')).items
const missing = []
const enHadith = (await pool(hadith, 6, async (h) => {
  const e = await get(`hadith/${h.id}.json`, `https://hadeethenc.com/api/v1/hadeeths/one/?language=en&id=${h.id}`).catch(() => null)
  if (!e) return missing.push(h.id), null
  if (!e.hadeeth || !e.explanation) problems.push(`hadith ${h.id} has no English`)
  if (!/authentic/i.test(e.grade)) problems.push(`hadith ${h.id}: grade ${e.grade}`)
  return { id: h.id, title: clean(e.title), text: clean(e.hadeeth), explain: clean(e.explanation), benefits: e.hints.map(clean).filter(Boolean), takhrij: clean(e.attribution), grade: clean(e.grade) }
})).filter(Boolean)

// ---------- adhkar: matched by their Arabic wording ----------
const grams = (s) => {
  const w = words(s)
  return new Set(w.length < 3 ? w : w.slice(1).map((_, i) => `${w[i]} ${w[i + 1]}`))
}
const like = (a, b) => {
  const [x, y] = [grams(a), grams(b)]
  const same = [...x].filter((g) => y.has(g)).length
  return same / Math.max(1, Math.min(x.size, y.size)) * 0.5 + same / Math.max(1, Math.max(x.size, y.size)) * 0.5
}
const index = await get('hisn/index.json', 'https://www.hisnmuslim.com/api/en/husn_en.json')
// These files are not always valid JSON (raw line breaks, bare quotes), so the fields are read by their names.
const field = (block, name, next) => clean(new RegExp(`"${name}"\\s*:\\s*"([\\s\\S]*?)"\\s*,\\s*"${next}"`).exec(block)?.[1] ?? '')
const hisn = (await pool(index.English, 6, async (c) => (await get(`hisn/${c.ID}.json`, `https://www.hisnmuslim.com/api/en/${c.ID}.json`, true)).split(/"ID"\s*:/).slice(1).map((b) => ({
  id: Number.parseInt(b, 10), ar: field(b, 'ARABIC_TEXT', 'LANGUAGE_ARABIC_TRANSLATED_TEXT'), en: field(b, 'TRANSLATED_TEXT', 'REPEAT') || field(b, 'TRANSLATED_TEXT', 'AUDIO'),
})))).flat()
const sets = await read('adhkar.json')
/** Where Hisn al-Muslim words a dhikr differently, the translation is cut from its own hadith: [first words, last words]. */
const CUTS = {
  'evening/amsayna': [['The evening has reached', 'without any partner.'], ['To Him belongs the dominion', 'torment in the grave.']],
  'morning/bika-asbahna': [['O Allah, by You we have reached the morning', 'to You is the Resurrection.']],
  'evening/bika-amsayna': [['By You we have reached the evening', 'by You we die'], ['And to You is the final destination', '.']],
  // Hisn al-Muslim's English says "All-Seeing" here; the Arabic is as-Sami', the All-Hearing.
  'morning/bismillah': [['In the name of Allah, with Whose name nothing', 'the All-Hearing, the All-Knowing']],
  'evening/bismillah': [['In the name of Allah, with Whose name nothing', 'the All-Hearing, the All-Knowing']],
  'morning/sayyid': [['O Allah, You are my Lord. You created me', 'none can forgive sins but You']],
  'evening/sayyid': [['O Allah, You are my Lord. You created me', 'none can forgive sins but You']],
  'evening/kalimat': [['I seek refuge in the perfect words of Allah', 'He has created']],
  'duas/karb': [['There is no god but Allah, the Most Great', 'the Lord of the Noble Throne.']],
  'prayer/istighfar-3': [['I seek forgiveness from Allah', '']],
  'prayer/salam': [['O Allah, You are As-Sal', 'Glory and Honor']],
  'duas/mosque-in': [['O Allah, open for me', 'mercy']],
  'duas/mosque-out': [['O Allah, I ask You of Your bounty', '']],
  'duas/shifa': [['Remove the harm', 'leaves behind no illness']],
  'duas/huda': [['O Allah, I ask You for guidance', 'self-sufficiency']],
  'duas/zawal': [['O Allah, I seek refuge with You from the removal', 'all of Your wrath.']],
  'duas/aslih': [['O Allah, set right for me my religion', 'from every evil.']],
  'duas/travel': [['O Allah, we ask You during this journey', 'evil turns in property and family.']],
}
/** A phrase that stands alone in Arabic but only inside a longer line in the English book. */
const PHRASE = { 'prayer/tahmid-33': 'All praise is for Allah' }
const NONE = ['evening/fitrah-pm']
const cut = (text, [from, to]) => {
  const i = text.indexOf(from)
  const j = i < 0 ? -1 : text.indexOf(to, i + (to ? from.length : 0))
  if (i < 0 || j < 0) throw new Error(`cannot cut "${from}"`)
  return text.slice(i, to ? j + to.length : i + from.length)
}
/** Drops the brackets, repeat counts and footnotes the site prints around a translation. */
const unwrap = (s) => {
  let t = s.replace(/\(\s*(?:three|ten|one hundred|thirty[- ]three|seven|four)[^()]*times?\s*\)/gi, '').trim()
  if (t.startsWith('(')) {
    let depth = 0
    const end = [...t].findIndex((c) => (depth += c === '(' ? 1 : c === ')' ? -1 : 0) === 0)
    t = t.slice(1, end < 0 ? undefined : end)
  }
  return clean(t.replace(/^[‘'“"]+|[’'”"]+$/g, '').replace(/Allaah/g, 'Allah').replace(/\s+,/g, ',').replace(/\bit’s\b/g, 'its').replace(/\.(?=[A-Z])/g, '. '))
}
const adhkar = {}
const report = []
for (const set of sets)
  for (const d of set.items) {
    const key = `${set.id}/${d.id}`
    if (d.ayat || NONE.includes(key)) continue
    if (CUTS[key]) {
      const e = await get(`hadith/${d.enc}.json`, `https://hadeethenc.com/api/v1/hadeeths/one/?language=en&id=${d.enc}`)
      try {
        const text = CUTS[key].map((c) => cut(clean(e.hadeeth), c)).join(' ').replace(/by You we die And/, 'by You we die, and').replace(/([^.!])$/, '$1.')
        adhkar[key] = text[0].toUpperCase() + text.slice(1)
      } catch (x) {
        problems.push(`${key}: ${x.message}`)
      }
      continue
    }
    if (PHRASE[key]) {
      if (!hisn.some((h) => h.en.toLowerCase().includes(PHRASE[key].toLowerCase()))) problems.push(`${key}: phrase not in Hisn al-Muslim`)
      adhkar[key] = `${PHRASE[key]}.`
      continue
    }
    const best = hisn.filter((h) => h.en).map((h) => ({ h, s: like(d.text, h.ar) })).sort((x, y) => y.s - x.s)[0]
    report.push([key, best.s.toFixed(2)])
    if (best.s < 0.75) problems.push(`${key}: no close match (${best.s.toFixed(2)})`)
    adhkar[key] = unwrap(best.h.en)
  }
if (process.argv.includes('--report')) console.log(report.map((r) => r.join(' ')).join(', '), adhkar)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
await mkdir(path.join(out, 'quran'), { recursive: true })
const write = (f, d) => writeFile(path.join(out, f), JSON.stringify(d))
for (const [i, q] of quran.entries()) await write(`quran/${i + 1}.json`, q.result.map((a) => a.translation.trim()))
await write('hadith.json', { items: enHadith })
await write('adhkar.json', adhkar)
await writeFile(path.join(root, 'src/data/surah-names-en.json'), JSON.stringify(chapters.map((c) => [c.name_simple, c.translated_name.name])))
console.log(`Quran ${edition.title} v${edition.version}, hadith ${enHadith.length}, without English ${missing}, adhkar ${Object.keys(adhkar).length}`)

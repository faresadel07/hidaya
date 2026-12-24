// Builds static/data from primary sources and refuses to write anything that
// does not match them. Run: node scripts/content/build-content.mjs
import { mkdir, readFile, writeFile, access } from 'node:fs/promises'
import path from 'node:path'
import { SETS, HADITH_IDS } from './adhkar.spec.mjs'
import { words } from './words.mjs'

const root = path.resolve(import.meta.dirname, '../..')
const cache = path.join(root, '.content-cache')
const out = path.join(root, 'static/data')
const problems = []
const fail = (m) => problems.push(m)

async function source(file, url) {
  const p = path.join(cache, file)
  try {
    await access(p)
  } catch {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    await mkdir(path.dirname(p), { recursive: true })
    await writeFile(p, Buffer.from(await res.arrayBuffer()))
  }
  return (await readFile(p, 'utf8')).replace(/^\uFEFF/, '')
}
const json = async (f, u) => JSON.parse(await source(f, u))
async function pool(items, n, fn) {
  const res = []
  let i = 0
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++
        res[k] = await fn(items[k])
      }
    }),
  )
  return res
}
const range = (n) => Array.from({ length: n }, (_, i) => i + 1)

// ---------- text comparison ----------
const skel = (s) => words(s).join('')
const grams = (w) => new Set(w.length < 3 ? [w.join(' ')] : w.slice(2).map((_, i) => w.slice(i, i + 3).join(' ')))
const coverage = (text, src) => {
  const w = words(text)
  if (w.length < 3) return ` ${words(src).join(' ')} `.includes(` ${w.join(' ')} `) ? 1 : 0
  const g = grams(w)
  const h = grams(words(src))
  return [...g].filter((x) => h.has(x)).length / g.size
}

// ---------- Quran: three independent editions ----------
const pages = await pool(range(604), 8, (p) =>
  json(
    `m19/${p}.json`,
    `https://api.quran.com/api/v4/verses/by_page/${p}?words=true&mushaf=19&word_fields=code_v2,line_number,v2_page&fields=text_uthmani,text_qpc_hafs,text_imlaei_simple&per_page=50`,
  ),
)
const tanzil = await json('tanzil.json', 'https://api.alquran.cloud/v1/quran/quran-uthmani')
const tafsir = await pool(range(114), 6, (n) =>
  json(`tafsir/${n}.json`, `https://quranenc.com/api/v1/translation/sura/arabic_moyassar/${n}`),
)
const chapters = (await json('chapters.json', 'https://api.quran.com/api/v4/chapters?language=ar')).chapters

const verses = pages.flatMap((p) => p.verses)
if (verses.length !== 6236) fail(`expected 6236 ayat, got ${verses.length}`)
const tz = new Map(tanzil.data.surahs.flatMap((s) => s.ayahs.map((a) => [`${s.number}:${a.numberInSurah}`, a.text])))
const enc = new Map(tafsir.flatMap((t) => t.result.map((a) => [`${a.sura}:${a.aya}`, a])))
const basmala = skel(tz.get('1:1'))
let threeWay = 0
const spellingOnly = []
verses.forEach((v, i) => {
  if (v.id !== i + 1) fail(`order broken at ${v.verse_key}`)
  const a = skel(v.text_qpc_hafs)
  if (a !== skel(enc.get(v.verse_key)?.arabic_text ?? '')) fail(`KFGQPC and QuranEnc differ at ${v.verse_key}`)
  if (a !== skel(v.text_uthmani)) fail(`KFGQPC and Quran.com differ at ${v.verse_key}`)
  let t = skel(tz.get(v.verse_key) ?? '')
  if (v.verse_number === 1 && v.id !== 1 && t.startsWith(basmala)) t = t.slice(basmala.length)
  if (t === a) threeWay++
  // Tanzil writes an extra alif maqsura under the dagger alif in this one word (12:39, 12:41)
  else if (t.replaceAll('يصيحبي', 'يصحبي') === a) spellingOnly.push(v.verse_key)
  else fail(`Tanzil differs at ${v.verse_key}`)
})
chapters.forEach((c) => {
  const n = verses.filter((v) => v.verse_key.startsWith(`${c.id}:`)).length
  if (n !== c.verses_count) fail(`surah ${c.id}: ${n} ayat`)
})

const ayahText = verses.map((v) => v.text_qpc_hafs.replace(/[\s\u00a0]*[٠-٩]+$/, '').trim())
const byKey = new Map(verses.map((v, i) => [v.verse_key, i]))
const ayatText = (s, a, b) => range(b - a + 1).map((k) => ayahText[byKey.get(`${s}:${a + k - 1}`)])

// ---------- mushaf layout (15-line Madani pages) ----------
// line: [ayahId, glyphs, ayahId, glyphs...] | "s<n>" surah header | "b" basmala
let headers = 0
let basmalas = 0
// The API pages follow an older print; every word says which page of this print it is on.
const layout = range(604).map(() => ({}))
for (const v of verses)
  for (const w of v.words) {
    const l = (layout[w.v2_page - 1][w.line_number] ??= [])
    if (l.at(-2) === v.id) l[l.length - 1] += w.code_v2
    else l.push(v.id, w.code_v2)
  }
for (const v of verses.filter((x) => x.verse_number === 1)) {
  const s = Number(v.verse_key.split(':')[0])
  let page = v.words[0].v2_page - 1
  let at = v.words[0].line_number
  for (const item of s === 1 || s === 9 ? [`s${s}`] : ['b', `s${s}`]) {
    if (--at < 1) {
      page--
      at = 15
    }
    if (layout[page][at]) {
      fail(`no room for ${item} before ${v.verse_key}`)
      break
    }
    layout[page][at] = item
    if (item === 'b') basmalas++
    else headers++
  }
}
if (headers !== 114 || basmalas !== 112) fail(`headers ${headers}, basmalas ${basmalas}`)
const layoutOut = layout.map((lines, pi) => {
  const nums = Object.keys(lines).map(Number).sort((a, b) => a - b)
  if (nums.length !== nums.at(-1) - nums[0] + 1) fail(`gap in page ${pi + 1}`)
  if (pi > 1 && nums.length !== 15) fail(`page ${pi + 1} has ${nums.length} lines`)
  return nums.map((n) => lines[n])
})

// ---------- hadith ----------
function parseCsv(t) {
  const rows = [[]]
  let f = ''
  let q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          f += '"'
          i++
        } else q = false
      } else f += c
    } else if (c === '"') q = true
    else if (c === ',') {
      rows.at(-1).push(f)
      f = ''
    } else if (c === '\n') {
      rows.at(-1).push(f.replace(/\r$/, ''))
      f = ''
      rows.push([])
    } else f += c
  }
  return rows
}
const csv = parseCsv(await source('hadith.csv', 'https://hadeethenc.com/en/browse/download/ar/csv'))
const version = /\((v[\d.]+)\)/.exec(csv[0][0])?.[1]
const head = csv.findIndex((r) => r[0] === 'id')
const hadith = new Map(csv.slice(head + 1).filter((r) => r.length > 5).map((r) => [r[0], Object.fromEntries(csv[head].map((k, i) => [k, r[i]]))]))
const clean = (s) => s.replace(/[\u200b-\u200f]/g, '').replace(/\s+/g, ' ').trim()
const hadithOut = HADITH_IDS.map((id) => {
  const h = hadith.get(id)
  if (!h) return fail(`hadith ${id} missing`)
  if (h.grade !== 'صحيح' || !/متفق عليه|البخاري|مسلم/.test(h.takhrij)) fail(`hadith ${id} is ${h.grade}, ${h.takhrij}`)
  return { id: Number(id), title: clean(h.title), text: clean(h.hadith_text), explain: clean(h.explanation), benefits: h.benefits.split('\n').map(clean).filter(Boolean), takhrij: clean(h.takhrij), grade: h.grade }
})

// ---------- adhkar ----------
const db = JSON.parse(await source('adhkar-db.json', 'https://raw.githubusercontent.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB/main/ar.json'))
const hisnItem = async ([ch, id]) => {
  const d = JSON.parse(await source(`hisn/${ch}.json`, `https://www.hisnmuslim.com/api/ar/${ch}.json`))
  return Object.values(d)[0].find((x) => x.ID === id).ARABIC_TEXT
}
const tidy = (s) =>
  clean(s.replace(/\[[^\]]*\]/g, ' ').replace(/\([^()]*(?:مر|ثلاث|أربع)[^()]*\)/g, ' ').replace(/[()«»"]/g, ' '))
    .replace(/ـ+/g, '')
    .replace(/صلى الله عليه وسلم/g, 'ﷺ')
    .replace(/,/g, '،')
    .replace(/\s+([،.:؛])/g, '$1')
    .replace(/[\s.،:؛]+$/, '')
/** Slice the vocalised text from the first to the last given words. */
function cutText(s, [from, to]) {
  const tok = s.split(' ')
  const W = tok.map((t) => words(t).join(''))
  const find = (phrase, start) => {
    const p = words(phrase)
    for (let i = start; i <= W.length - p.length; i++) if (p.every((x, k) => W[i + k] === x)) return [i, i + p.length]
    return null
  }
  const a = find(from, 0)
  const b = a && find(to, a[1])
  if (!b) throw new Error(`cannot cut "${from}..${to}"`)
  return tok.slice(a[0], b[1]).join(' ').replace(/[\s.،:؛«»]+$/, '').replace(/[«»]/g, '')
}
const report = []
const sets = []
for (const set of SETS) {
  const items = []
  for (const d of set.items) {
    const tag = `${set.id}/${d.id}`
    const e = d.enc && hadith.get(d.enc)
    if (d.enc && !e) fail(`${tag}: hadith ${d.enc} missing`)
    const item = { id: d.id, repeat: d.repeat }
    if (d.when) item.when = d.when
    if (d.fadl) item.fadl = d.fadl
    if (d.ayat) {
      item.ayat = d.ayat
      const n = d.verify.db === 4 ? 4 + ['ikhlas', 'falaq', 'nas'].indexOf(d.id) : d.verify.db
      const src = skel(n ? db.find((x) => x.order === n).content : await hisnItem(d.verify.hisn))
      const first = skel(ayatText(d.ayat[0], d.ayat[1], d.ayat[1])[0])
      if (!src.includes(first.slice(0, 12))) fail(`${tag}: source does not mention this ayah`)
    } else {
      const raw = d.db ? db.find((x) => x.order === d.db).content : d.hisn ? await hisnItem(d.hisn) : e.hadith_text
      const base = d.db || d.hisn ? tidy(raw) : clean(raw)
      try {
        item.text = d.text ?? (d.cut ? cutText(base, d.cut) : base)
        // Same letters, vocalised the way HadeethEnc has it.
        if (d.reading) {
          const [was, now] = d.reading
          if (!item.text.includes(was) || skel(was) !== skel(now) || !e.hadith_text.includes(now.replace(/^وَ/, 'و'))) throw new Error('reading does not match its source')
          item.text = item.text.replace(was, now)
        }
      } catch (x) {
        fail(`${tag}: ${x.message} in ${base}`)
        continue
      }
      // editors' repeat counts sit in square brackets inside the source text
      if (!skel(raw.replace(/\[[^\]]*\]/g, ' ')).includes(skel(item.text))) fail(`${tag}: wording is not in its source\n   ${item.text}\n   ${raw}`)
      if (e) {
        const c = coverage(item.text, e.hadith_text)
        report.push([tag, d.enc, c.toFixed(2)])
        if (c < 0.6 && !d.tally) fail(`${tag}: only ${c.toFixed(2)} of the wording is in hadith ${d.enc}\n   ${item.text}\n   ${e.hadith_text}`)
      }
      const letters = (item.text.match(/[ء-ي]/g) ?? []).length
      const marks = (item.text.match(/[\u064b-\u0652]/g) ?? []).length
      if (marks / letters < 0.5) fail(`${tag}: not fully vocalised`)
    }
    item.takhrij = d.takhrij ?? clean(e.takhrij.split('\n')[0])
    item.grade = d.grade ?? e.grade
    if (d.enc) item.enc = Number(d.enc)
    if (!/صحيح|حسن|حسّن|صحح/.test(item.grade)) fail(`${tag}: grade ${item.grade}`)
    items.push(item)
  }
  sets.push({ id: set.id, title: set.title, hint: set.hint, items })
}

console.table(report)
if (problems.length) {
  console.error(`\n${problems.length} problem(s), nothing written:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}

// ---------- write ----------
await mkdir(path.join(out, 'tafsir'), { recursive: true })
const write = (f, d) => writeFile(path.join(out, f), JSON.stringify(d))
await write('layout.json', layoutOut)
await write('quran.json', ayahText)
await write('search.json', verses.map((v) => words(v.text_imlaei_simple).join(' ')))
for (const [i, t] of tafsir.entries()) await write(`tafsir/${i + 1}.json`, t.result.map((a) => a.translation.trim()))
await write('hadith.json', { version, items: hadithOut })
await write('adhkar.json', sets)
const pageOf = (v) => v.words[0].v2_page
const firstOnPage = range(604).map((p) => layoutOut[p - 1].find((l) => Array.isArray(l))[0])
const surahPage = (n) => pageOf(verses.find((v) => v.verse_key === `${n}:1`))
const juz = range(30).map((j) => verses.find((v) => v.juz_number === j).id)
await writeFile(
  path.join(root, 'src/data/quran-index.json'),
  JSON.stringify({ surahs: chapters.map((c) => [c.name_arabic, c.verses_count, surahPage(c.id), c.revelation_place === 'makkah' ? 1 : 0]), firstOnPage, juz }),
)
await writeFile(
  path.join(root, 'shared/ids.ts'),
  `// Generated by scripts/content/build-content.mjs. The server only accepts references to content listed here.
export const SURAH_AYAT: readonly number[] = ${JSON.stringify(chapters.map((c) => c.verses_count))}
export const ADHKAR_IDS: Readonly<Record<string, readonly string[]>> = ${JSON.stringify(Object.fromEntries(sets.map((s) => [s.id, s.items.map((i) => i.id)])), null, 2)}
export const HADITH_IDS: readonly number[] = ${JSON.stringify(hadithOut.map((h) => h.id))}
`,
)
console.log(`Quran: ${threeWay} ayat identical in all editions, ${spellingOnly.length} differ only in Tanzil spelling (${spellingOnly})`)
console.log(`Hadith: ${hadithOut.length} (HadeethEnc ${version}). Adhkar: ${sets.map((s) => `${s.id} ${s.items.length}`).join(', ')}`)

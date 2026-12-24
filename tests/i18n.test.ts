import { globSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { CITIES } from '../src/data/cities'
import words from '../src/lib/en'
import { HIJRI_MONTHS, OCCASIONS } from '../src/lib/hijri'
import { METHODS, PRAYER_NAMES } from '../src/lib/prayer'

const ARABIC = /[\u0621-\u064A]/
const files = globSync(['src/**/*.tsx', 'src/lib/*.ts']).filter((f) => !/en\.ts$/.test(f))

/** Phrases that stay Arabic in both languages, or are translated where they are shown. */
const KEPT = [
  /src.lib.(prayer|hijri).ts: /, // names, passed through t() by the screens and listed below
  /src.lib.quran.ts: (سورة$|[اويه]$)/, // the Arabic branch of a title, and the search folding
  /src.lib.state.ts: (قرب|موقعي الحالي)$/, // the stored name of a GPS place, translated by cityName()
  /src.lib.i18n.ts: قرب$/,
  /src.lib.format.ts: /, // Arabic grammar of counting
  /سُبْحَانَ اللَّهِ/,
  /Appearance.tsx: العربية$/,
  /About.tsx: (أُنشئ هذا العمل|اللهم اجعله|ربّنا تقبّل)/,
  /Tasbih.tsx: /,
]

function read(file: string) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const keys: { key: string; values: number }[] = []
  const counted: string[] = []
  const loose: string[] = []
  const walk = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const [first, ...rest] = n.arguments
      if (n.expression.text === 't' && first && ts.isStringLiteralLike(first)) {
        keys.push({ key: first.text, values: rest.length })
        return rest.forEach(walk)
      }
      if (n.expression.text === 'count') {
        const one = n.arguments[1]
        if (one && ts.isStringLiteralLike(one)) counted.push(one.text)
        return walk(first)
      }
    }
    if ((ts.isStringLiteralLike(n) || ts.isJsxText(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && ARABIC.test(n.text)) loose.push(`${file}: ${n.text.trim()}`)
    ts.forEachChild(n, walk)
  }
  walk(source)
  return { keys, counted, loose }
}
const all = files.map(read)

describe('English interface', () => {
  it('has every phrase of the screens', () => {
    const missing = all.flatMap((f) => f.keys).filter(({ key }) => ARABIC.test(key) && !Object.hasOwn(words, key))
    expect(missing.map((m) => m.key)).toEqual([])
  })
  it('leaves no Arabic phrase outside the dictionary', () => {
    expect(all.flatMap((f) => f.loose).filter((l) => !KEPT.some((k) => k.test(l)))).toEqual([])
  })
  it('keeps the values of every phrase', () => {
    const places = (s: string) => [...s.matchAll(/\{\d\}/g)].map((m) => m[0]).sort().join()
    for (const [ar, en] of Object.entries(words)) expect(places(en), ar).toBe(places(ar))
    for (const { key, values } of all.flatMap((f) => f.keys)) expect(new Set(key.match(/\{\d\}/g) ?? []).size, key).toBe(values)
  })
  it('has one and many for everything that is counted', () => {
    for (const one of all.flatMap((f) => f.counted)) expect(words[one], one).toMatch(/^\w+\|\w+$/)
  })
  it('names months, occasions, prayers, methods and cities', () => {
    for (const n of [...HIJRI_MONTHS, ...OCCASIONS.map((o) => o.name), ...Object.values(PRAYER_NAMES), ...Object.values(METHODS).map((m) => m.name)]) expect(words, n).toHaveProperty([n])
    const cities = JSON.parse(readFileSync('src/data/cities-en.json', 'utf8')) as Record<string, string>
    for (const c of CITIES) expect(cities[c[0]], c[0]).toBeTruthy()
  })
  it('names everything in the adhkar', () => {
    const sets = JSON.parse(readFileSync('static/data/adhkar.json', 'utf8')) as { title: string; hint: string; items: Record<string, string>[] }[]
    for (const s of sets) for (const v of [s.title, s.hint, ...s.items.flatMap((d) => [d.when, d.fadl, d.takhrij, d.grade])]) if (v) expect(words, v).toHaveProperty([v])
  })
  it('writes like the rest of the app', () => {
    for (const en of Object.values(words)) expect(en).not.toMatch(/[\u2013\u2014]|\p{Extended_Pictographic}/u)
  })
})

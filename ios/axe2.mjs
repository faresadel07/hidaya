import { open } from './open.mjs'; import { readFileSync } from 'node:fs'
const src = readFileSync('axe.min.js', 'utf8'); const [,, mode, lang] = process.argv
const b = await open(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar', timezoneId: 'Asia/Amman' })
await c.addInitScript((s) => localStorage.setItem('hidaya2:settings', s), JSON.stringify({ placeChosen: true, livingSky: false, mode, lang }))
let n = 0; const p = await c.newPage()
for (const u of ['/', '/mushaf', '/mushaf/50', '/adhkar', '/adhkar/morning', '/friends', '/prayer', '/qibla', '/tasbih', '/calendar', '/hadith', '/settings', '/install', '/about']) { await p.goto('http://localhost:5180' + u); await p.waitForTimeout(700); await p.evaluate(src)
  const r = await p.evaluate(() => axe.run(document)); if (r.violations.length) { n++; console.log(mode, lang, u, r.violations.map((v) => `${v.id}(${v.nodes.length}) ${v.nodes[0].html.slice(0, 120)} :: ${v.nodes[0].any[0]?.message?.slice(0, 140) ?? ''}`).join('\n    ')) } }
console.log(mode, lang, 'screens with findings', n); await c.close(); process.exit()

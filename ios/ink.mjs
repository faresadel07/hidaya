// Contrast of the words that lie on the scene itself, measured from the picture: node ios/ink.mjs day|eve|night mode
import { open } from './open.mjs'
const b = await open(), B = process.env.BASE ?? 'http://localhost:5180', [, , when = 'day', mode = 'light'] = process.argv
const at = { day: '09:30', eve: '14:30', night: '19:00' }[when]
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'Asia/Amman' })
await c.addInitScript((s) => localStorage.setItem('hidaya2:settings', s), JSON.stringify({ placeChosen: true, edition: 2, mode }))
await c.addInitScript((t) => { const R = Date, off = t - R.now(); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } } }, Date.parse(`2026-12-24T${at}:00Z`))
const p = await c.newPage()
for (const u of ['/', '/adhkar', '/friends', '/settings', '/prayer', '/qibla', '/tasbih', '/calendar', '/hadith', '/adhkar/morning', '/about']) {
  await p.goto(B + u); await p.waitForTimeout(6500)
  await p.screenshot({ path: `shots/${mode}-${when}${u.replaceAll('/', '_')}.png` })
  const spots = await p.evaluate(() => {
    const out = []
    for (const e of document.querySelectorAll('#root *')) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      if (e.closest('.glass,.liquid,.sheet,.island,.widget,.btn,.chip,.folio-card,[aria-hidden=true],svg,.sr,.tabs')) continue
      const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (r.width < 8 || r.top < 0 || r.bottom > innerHeight - 90) continue
      out.push({ w: e.textContent.trim().slice(0, 22), x: r.x, y: r.y, W: r.width, H: r.height, c: getComputedStyle(e).color, s: parseFloat(getComputedStyle(e).fontSize) })
    }
    return out
  })
  await p.addStyleTag({ content: '#root *{color:transparent !important; text-shadow:none !important}' }); await p.waitForTimeout(250)
  const img = (await p.screenshot()).toString('base64')
  const res = await p.evaluate(async ([img, spots]) => {
    const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + img)).blob()); const k = i.width / innerWidth
    const v = new OffscreenCanvas(i.width, i.height).getContext('2d'); v.drawImage(i, 0, 0)
    const L = (c) => { const [r, g, b] = c.map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    return spots.map((s) => {
      const d = v.getImageData(s.x * k, s.y * k, Math.max(1, s.W * k), Math.max(1, s.H * k)).data, m = s.c.match(/[\d.]+/g).map(Number), a = m[3] ?? 1, all = []
      for (let q = 0; q < d.length; q += 4 * 7) { const bg = [d[q], d[q + 1], d[q + 2]], fg = bg.map((x, z) => m[z] * a + x * (1 - a)); const [x, y] = [L(fg), L(bg)]; all.push((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) }
      all.sort((x, y) => x - y); return { w: s.w, s: s.s, low: +all[Math.floor(all.length * 0.1)].toFixed(2) }
    })
  }, [img, spots])
  console.log(mode, when, u, res.sort((x, y) => x.low - y.low).slice(0, 4).map((r) => `${r.low} (${r.s}px ${r.w})`).join(' | '))
}
process.exit()

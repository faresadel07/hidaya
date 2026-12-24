import { open } from './open.mjs'
const b = await open()
for (const url of [process.env.BASE + '/mushaf/50', process.env.BASE + '/mushaf/300']) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
  await c.addInitScript(() => localStorage.setItem('hidaya2:settings', JSON.stringify({ placeChosen: true, paper: 'dark' })))
  const p = await c.newPage(); const t = Date.now(); const at = (...x) => console.log(((Date.now() - t) / 1000).toFixed(1), ...x)
  p.on('request', (r) => /woff2/.test(r.url()) && /quran/.test(r.url()) && at('ask', r.url().includes('jsdelivr') ? 'mirror' : 'home', r.url().split('/').pop()))
  await p.route((u) => /verses\.quran/.test(u.href), () => new Promise(() => {}))
  await p.goto(url); at('open')
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(1000); const s = await p.evaluate(() => [...document.querySelectorAll('.spread:not([inert]) :is(.fit,.fallback,.waiting)')].map((x) => x.className + getComputedStyle(x).opacity).join()); at(s); if (/fit inverted1/.test(s)) break }
  await c.close()
}
await b.close()

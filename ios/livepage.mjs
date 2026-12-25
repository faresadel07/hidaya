import { open } from './open.mjs'
const B = process.env.BASE
const b = await open()
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ar', timezoneId: 'Asia/Amman' })
const p = await c.newPage()
const bad = []
p.on('pageerror', (e) => bad.push('error ' + e.message))
p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) })
for (const [n, u] of [['home', '/'], ['page', '/mushaf/50'], ['quran', '/mushaf']]) {
  await p.goto(B + u); await p.waitForTimeout(6000)
  await p.screenshot({ path: `shots/${n}.png` })
  console.log(n, p.url(), JSON.stringify((await p.innerText('body')).slice(0, 220)))
}
const css = await p.evaluate(async () => (await Promise.all([...document.querySelectorAll('link[rel=stylesheet]')].map((l) => fetch(l.href).then((r) => r.text())))).join(''))
console.log('new css', css.includes('glass-lens'), 'now in Amman', new Date().toLocaleTimeString('en', { timeZone: 'Asia/Amman' }))
console.log('problems', bad.length, bad.join(' | '))
await b.close()

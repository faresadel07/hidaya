import { writeFileSync } from 'node:fs'
import { open } from './open.mjs'
const b = await open(), base = 'http://localhost:5180'
const at = { day: '09:30', eve: '14:50', night: '19:00' }
const run = async (name, path, set, when, f) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true, timezoneId: 'Asia/Amman' })
  await c.addInitScript((s) => localStorage.setItem('hidaya2:settings', s), JSON.stringify({ placeChosen: true, ...set }))
  await c.addInitScript((t) => { const R = Date, off = t - R.now(); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } } }, Date.parse(`2026-12-24T${at[when]}:00Z`))
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => console.log(name, 'ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(name, m.text().slice(0, 200)))
  const cdp = await c.newCDPSession(p); const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  try { await p.goto(base + path); await p.waitForTimeout(9000); if (f) await f(p, T); writeFileSync(`shots/${name}.png`, Buffer.from((await Promise.race([cdp.send('Page.captureScreenshot'), new Promise((_, no) => setTimeout(() => no(new Error('no picture')), 25000))])).data, 'base64')); console.log('shot', name) } catch (e) { console.log(name, 'FAIL', e.message.split('\n')[0]) }
  await c.close()
}
const lens = (sel, i) => async (p, T) => { const r = await p.locator(sel).nth(i).boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2; await T('touchStart', x, y); await p.waitForTimeout(80); await T('touchMove', x - 25, y); await T('touchMove', x - 48, y); await p.waitForTimeout(900) }
const listen = async (p) => { await p.locator('.tools-bar button').nth(1).tap(); await p.waitForTimeout(1500) }
const L = [
  ['a1', '/', {}, 'night'], ['a2', '/', {}, 'day'], ['a3', '/', {}, 'eve', lens('.tabs a', 1)], ['a4', '/', { mode: 'light' }, 'day', lens('.tabs a', 1)], ['a5', '/', { mode: 'night' }, 'night'], ['a6', '/', { mode: 'comfort' }, 'night'],
  ['b1', '/mushaf/50', { paper: 'dark' }, 'night', lens('.tabs a', 1)], ['b2', '/mushaf/50', { paper: 'light' }, 'day', lens('.tools-bar button', 1)], ['b3', '/mushaf/50', {}, 'night', listen], ['b4', '/mushaf/50', { mode: 'light' }, 'day', listen],
  ['b5', '/mushaf/50', { paper: 'dark' }, 'night', async (p) => { await listen(p); await p.locator('.sheet .btn').tap(); await p.waitForTimeout(3500); await p.locator('.island .compact').tap(); await p.waitForTimeout(1200) }],
  ['b6', '/mushaf/50', { lang: 'en', paper: 'sepia' }, 'day', async (p) => { await listen(p); await p.locator('.sheet .search').fill('ali'); await p.waitForTimeout(500) }],
  ['c1', '/adhkar', {}, 'night'], ['c2', '/settings', {}, 'eve'], ['c3', '/tasbih', {}, 'night'], ['c4', '/prayer', {}, 'day'],
]
const [k, of] = (process.argv[2] ?? '0/1').split('/').map(Number)
for (const x of L.filter((_, i) => i % of === k)) await run(...x)
process.exit()

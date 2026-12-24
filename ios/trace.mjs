// what the browser was busy with while the lens moved
import { open } from './open.mjs'
const b = await open(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Asia/Amman' })
await c.addInitScript(() => localStorage.setItem('hidaya2:settings', JSON.stringify({ placeChosen: true })))
const p = await c.newPage(), cdp = await c.newCDPSession(p), w = (ms) => p.waitForTimeout(ms)
const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
await p.goto(process.env.BASE + '/'); await w(12000)
const box = await p.locator('.tabs').boundingBox(), y = box.y + 31
const slide = async () => { await T('touchStart', box.x + box.width - 45, y); for (let k = 0; k < 40; k++) { await T('touchMove', box.x + box.width - 45 - k * 7, y); await w(12) } for (let k = 40; k--; ) { await T('touchMove', box.x + box.width - 45 - k * 7, y); await w(12) } await T('touchEnd'); await w(700) }
for (const n of ['first', 'second']) {
  await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'gpu', 'viz', 'cc', 'blink', 'v8'] }); await p.evaluate(() => { window.__g = []; let l = performance.now(); const k = (t) => { __g.push(Math.round(t - l)); l = t; requestAnimationFrame(k) }; requestAnimationFrame(k) })
  await slide(); const g = await p.evaluate(() => __g); const t = JSON.parse((await b.stopTracing()).toString()).traceEvents
  const names = {}; for (const e of t) if (e.name === 'thread_name') names[e.pid + ':' + e.tid] = e.args.name
  const sum = {}; for (const e of t) if (e.ph === 'X' && e.dur > 3000) { const k = (names[e.pid + ':' + e.tid] ?? '?') + ' | ' + e.name; const s = (sum[k] ??= [0, 0, 0]); s[0]++; s[1] += e.dur / 1000; s[2] = Math.max(s[2], e.dur / 1000) }
  console.log(process.env.BASE, n, 'frames', g.length, 'gaps over 60:', g.filter((x) => x > 60).join()); for (const [k, v] of Object.entries(sum).sort((a, b) => b[1][1] - a[1][1]).slice(0, 16)) console.log('  ', k, v[0], v[1].toFixed(0) + 'ms', 'max', v[2].toFixed(0))
}
process.exit()

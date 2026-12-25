import { open } from './open.mjs'
const b = await open(), B = process.env.BASE ?? 'http://localhost:5180'
const run = async (name, path, set, sel) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, timezoneId: 'Asia/Amman' })
  await c.addInitScript((s) => localStorage.setItem('hidaya2:settings', s), JSON.stringify({ placeChosen: true, skyTried: true, edition: 2, ...set }))
  const p = await c.newPage(); p.on('pageerror', (e) => console.log(name, 'ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(name, m.text().slice(0, 200)))
  const cdp = await c.newCDPSession(p); const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await p.goto(B + path); await p.waitForTimeout(8000)
  const bar = await p.locator(sel).boundingBox(); const clip = { x: 0, y: bar.y - 30, width: 390, height: Math.min(844 - bar.y + 30, bar.height + 60) }
  const shot = async (n) => { await p.screenshot({ path: `shots/${name}-${n}.png`, clip }).catch((e) => console.log(name, n, e.message.split('\n')[0])) }
  const n = sel === '.tabs' ? 4 : 4, x = (i) => bar.x + (bar.width / n) * (i + 0.5), y = bar.y + bar.height / 2
  await shot('0rest'); await T('touchStart', x(1), y); await p.waitForTimeout(700); await shot('1hold')
  console.log(name, 'glass', await p.locator(sel).getAttribute('data-glass'), 'canvas', await p.locator(sel + ' .glass-lens').count(), 'scene in worker', await p.evaluate(() => { try { return !document.querySelector('.sky canvas').getContext('2d') } catch { return true } }))
  for (let k = 1; k <= 12; k++) { await T('touchMove', x(1) + (x(2) - x(1)) * k / 24, y); await p.waitForTimeout(12) }
  await p.waitForTimeout(500); await shot('2between'); await T('touchMove', x(1), y); await p.waitForTimeout(300); await T('touchEnd'); await p.waitForTimeout(1800); await shot('3after')
  console.log(name, 'glass gone', (await p.locator(sel).getAttribute('data-glass').catch(() => 'closed')) === null, new URL(p.url()).pathname); await c.close()
}
await Promise.all([run('light', '/', {}, '.tabs'), run('auto', '/', { mode: 'auto' }, '.tabs')])
await Promise.all([run('tools', '/mushaf/50', {}, '.tools-bar'), run('night', '/adhkar', { mode: 'night', lang: 'en' }, '.tabs')])
process.exit()

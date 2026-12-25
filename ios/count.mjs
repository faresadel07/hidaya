// Counting adhkar anywhere on the screen: node ios/count.mjs chromium|webkit|firefox
import { mkdirSync, readFileSync } from 'node:fs'; import * as pw from 'playwright-core'
mkdirSync('shots', { recursive: true }); const kind = process.argv[2] ?? 'chromium', B = process.env.BASE ?? 'http://localhost:5180'
const b = await pw[kind].launch(kind === 'chromium' ? { channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {})
const set = JSON.parse(readFileSync('static/data/adhkar.json', 'utf8')).find((s) => s.id === 'prayer'), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0
const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', kind, n, x) }
const start = async (view = { width: 390, height: 844 }, more = {}) => {
  const c = await b.newContext({ viewport: view, timezoneId: 'Asia/Amman', ...(kind === 'firefox' ? {} : { hasTouch: true, isMobile: true }) })
  await c.addInitScript((s) => localStorage.getItem('hidaya2:settings') || localStorage.setItem('hidaya2:settings', s), JSON.stringify({ placeChosen: true, livingSky: false, ...more }))
  const p = await c.newPage(); p.on('pageerror', (e) => ok('no page error', false, e.message)); p.setDefaultTimeout(8000)
  // The count kept on the phone, for every dhikr of the set.
  p.all = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.includes('progress'))))
  p.left = () => p.locator('.counter').getAttribute('aria-label').catch(() => 'end')
  const cdp = kind === 'chromium' ? await c.newCDPSession(p) : null
  p.T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) })
  p.tap = async (x, y) => (cdp ? (await p.T('touchStart', [[x, y]]), await p.T('touchEnd', [])) : kind === 'webkit' ? p.touchscreen.tap(x, y) : p.mouse.click(x, y))
  return [c, p]
}
const k = set.items.findIndex((d) => d.repeat >= 10), big = set.items[k]; console.log('  set', set.items.map((d) => d.repeat).join(','), 'uses', k + 1)
const n = async (p) => +((await p.left()).match(/[٠-٩]+/)?.[0] ?? '-1').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
{
  const [c, p] = await start(); await p.goto(`${B}/adhkar/prayer?at=${k + 1}`); await wait(2000); await p.screenshot({ path: `shots/${kind}-1.png` })
  ok('hint shows', (await p.innerText('.count')).includes('المس أي مكان'))
  const spots = [[195, 300], [40, 250], [350, 500], [60, 640], [195, 150], [20, 830], [375, 700]]
  for (let i = 0; i < spots.length; i++) { await p.tap(...spots[i]); await wait(130); if (await n(p) !== i + 1) ok('spot ' + spots[i], false, await p.left()) }
  ok('every corner counts once', await n(p) === spots.length, await p.left()); ok('hint gone', !(await p.innerText('.count')).includes('المس أي مكان'))
  const r = await p.locator('.counter').boundingBox(); await p.tap(r.x + 66, r.y + 66); await wait(600); ok('the ring counts once', await n(p) === 8, await p.left())
  await p.getByRole('button', { name: 'تراجع' }).click(); await wait(200); ok('undo', await n(p) === 7, await p.left())
  await p.locator('.counter').focus(); await p.keyboard.press('Enter'); await wait(500); ok('keyboard', await n(p) === 8, await p.left())
  await p.locator('.counter').evaluate((e) => e.click()); await wait(500); ok('screen reader', await n(p) === 9, await p.left())
  await p.getByRole('button', { name: 'حفظ في محفوظاتك' }).click(); await p.locator('.count .chip').first().click(); await wait(800); const s = await n(p); await p.screenshot({ path: `shots/${kind}-sheet.png` }); await p.tap(195, 120); await wait(900); ok('sheet closed', !(await p.locator('.sheet').count())); ok('buttons and the sheet do not count', s === 9 && await n(p) === 9, await p.left());
  if (kind === 'chromium') {
    for (let i = 0; i < 3; i++) { await p.T('touchStart', [[195, 400]]); for (let y = 390; y > 300; y -= 10) await p.T('touchMove', [[195, y]]); await p.T('touchEnd', []); await wait(150) } ok('scrolling does not count', await n(p) === 9, await p.left())
    await p.T('touchStart', [[195, 400]]); await wait(900); await p.T('touchEnd', []); await wait(200); ok('holding does not count', await n(p) === 9, await p.left())
    const was = await n(p); for (let i = 0; i < 5; i++) { await p.T('touchStart', [[80, 600, 1]]); await wait(60); await p.T('touchStart', [[80, 600, 1], [310, 600, 2]]); await wait(30); await p.T('touchEnd', [[310, 600, 2]]); await wait(60); await p.T('touchEnd', []); await wait(60) } ok('two thumbs, overlapping', await n(p) === was + 10, await p.left()); await p.screenshot({ path: `shots/${kind}-2.png` })
  }
  // Quick taps run on past the end: the next dhikr stays untouched.
  for (let g = 0; g < 40 && await n(p) < big.repeat - 5; g++) { await p.tap(195, 380); await wait(70) }
  for (let i = 0; i < 14; i++) { await p.tap(195, 380); await wait(110) } await wait(900)
  ok('the next one waits to be read', await n(p) === 0, await p.left()); await p.screenshot({ path: `shots/${kind}-3.png` })
  await p.tap(195, 380); await wait(150); ok('and counts on the next tap', (await n(p)) === 1 || (await p.left()) === 'end', await p.left()); await c.close()
}
{
  const [c, p] = await start(); await p.goto(`${B}/adhkar/prayer?at=${set.items.length}`); await wait(1800); const last = set.items.at(-1).repeat
  for (let i = 0; i < last + 12; i++) { await p.tap(195, 520); await wait(100) } await wait(900); ok('stays on the last screen', p.url().includes('/adhkar/prayer') && !(await p.locator('.sheet').count()), p.url()); await p.screenshot({ path: `shots/${kind}-4.png` })
  await p.getByRole('button', { name: 'تم' }).click(); await wait(900); ok('its buttons work', new URL(p.url()).pathname === '/adhkar'); await c.close()
}
{
  const [c, p] = await start(); await p.goto(`${B}/adhkar/duas`); await wait(1800); const was = await p.locator('.text').first().innerText(); await p.tap(195, 350); await wait(900); ok('duas: a tap turns to the next', (await p.locator('.text').first().innerText()) !== was); await c.close()
}
for (const [w, h] of [[320, 568], [844, 390], [820, 1180]]) { const [c, p] = await start({ width: w, height: h }); await p.goto(`${B}/adhkar/prayer?at=${k + 1}`); await wait(1800); await p.tap(w * 0.3, h * 0.45); await wait(200); ok(`${w}x${h}`, await n(p) === 1, await p.left()); ok('  nothing cut', await p.evaluate(() => [...document.querySelectorAll('.count button')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }))); await p.screenshot({ path: `shots/${kind}-${w}.png` }); await c.close() }
console.log(kind, 'BAD', bad); process.exit()

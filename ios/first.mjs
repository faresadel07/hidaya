import { open } from './open.mjs'
const b = await open(), B = process.env.BASE ?? 'http://localhost:5180'
const at = { day: '09:30', night: '19:00' }
const go = async (name, path, when, saved, dark = true) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true, timezoneId: 'Asia/Amman', colorScheme: dark ? 'dark' : 'light' })
  if (saved) await c.addInitScript((s) => { if (!localStorage.getItem('hidaya2:settings')) localStorage.setItem('hidaya2:settings', s) }, JSON.stringify(saved))
  await c.addInitScript((t) => { const R = Date, off = t - R.now(); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off) } static now() { return R.now() + off } } }, Date.parse(`2026-12-24T${at[when]}:00Z`))
  const p = await c.newPage(); p.on('pageerror', (e) => console.log(name, 'ERR', e.message))
  await p.goto(B + path); await p.waitForTimeout(6000)
  const r = await p.evaluate(() => [document.documentElement.dataset.mode, getComputedStyle(document.documentElement).backgroundColor, localStorage.getItem('hidaya2:settings')?.match(/"mode":"\w+"|"edition":\d/g)?.join()])
  await p.screenshot({ path: `shots/${name}.png` }).catch((e) => console.log(name, e.message.split('\n')[0])); console.log(name, r.join(' ')); await c.close()
}
await Promise.all([go('new-night', '/', 'night'), go('new-mushaf', '/mushaf/50', 'night')])
await Promise.all([go('new-adhkar', '/adhkar', 'night'), go('new-day', '/', 'day')])
await Promise.all([go('old-auto', '/settings', 'night', { placeChosen: true, mode: 'auto' }), go('old-night', '/', 'night', { placeChosen: true, mode: 'night' })])
await Promise.all([go('old-warm', '/', 'night', { mode: 'auto', comfortAtNight: true }), go('chosen-auto', '/', 'night', { mode: 'auto', edition: 2 })])
process.exit()

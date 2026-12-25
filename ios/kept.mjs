// Taking things out of the saved list: node ios/kept.mjs chromium|webkit|firefox
import { mkdirSync } from 'node:fs'; import * as pw from 'playwright-core'
mkdirSync('shots', { recursive: true }); const kind = process.argv[2] ?? 'chromium', B = process.env.BASE ?? 'http://localhost:5180'
const b = await pw[kind].launch(kind === 'chromium' ? { channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {})
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', kind, n, x) }
for (const [lang, w, h, look] of [['ar', 390, 844, 'light'], ['en', 320, 568, 'dark']]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: look, ...(kind === 'firefox' ? {} : { hasTouch: true, isMobile: true }) })
  await c.addInitScript(([s, m]) => { if (!localStorage.getItem('hidaya2:settings')) { localStorage.setItem('hidaya2:settings', s); localStorage.setItem('hidaya2:bookmarks', m) } }, [JSON.stringify({ placeChosen: true, livingSky: false, lang, look, theme: look }), JSON.stringify([{ id: 262, at: 3 }, { id: 1, at: 2 }, { id: 6236, at: 1 }])])
  const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => ok('no page error', false, e.message))
  // Two hearts, given the way a person gives them.
  for (const at of [1, 2]) { await p.goto(`${B}/adhkar/prayer?at=${at}`); await p.getByRole('button', { name: /حفظ في محفوظاتك|Save to favourites/ }).click(); await wait(300) }
  await p.goto(`${B}/saved`); await wait(2500); const cards = p.locator('.kept > li'), rm = p.getByRole('button', { name: /إزالة من المحفوظات|Remove from favourites/ })
  const kept = () => p.evaluate(() => ['bookmarks', 'favourites'].map((k) => { const v = JSON.parse(localStorage.getItem('hidaya2:' + k) ?? '[]'); return JSON.stringify(v.v ?? v) }).join(' '))
  const press = (l) => (kind === 'firefox' ? l.click() : l.tap()); const n = () => cards.count(); const all = await kept()
  ok('five saved', await n() === 5, all); await rm.first().scrollIntoViewIfNeeded(); await p.screenshot({ path: `shots/${kind}-${lang}-list.png` })
  ok('the way out reads like the words above it', await rm.first().evaluate((e) => getComputedStyle(e).color === getComputedStyle(e.previousElementSibling).color), look)
  ok('no update is told to a new visitor', !/نسخة|version/.test(await p.locator('.island').innerText().catch(() => '')))
  ok('target 44', await rm.first().evaluate((e) => e.getBoundingClientRect().height >= 44)); ok('clear of the text', await p.evaluate(() => [...document.querySelectorAll('.kept > li')].every((l) => l.querySelector('.card').lastElementChild.getBoundingClientRect().bottom <= l.querySelector('.chip').getBoundingClientRect().top)))
  await press(rm.nth(1)); await wait(120); await p.screenshot({ path: `shots/${kind}-${lang}-going.png` }); await wait(900); ok('one goes', await n() === 4); await p.screenshot({ path: `shots/${kind}-${lang}-gone.png` })
  await press(p.getByRole('button', { name: /^(تراجع|Undo)$/ })); await wait(900); ok('undo puts it back in its place', await n() === 5 && await kept() === all, await kept()); ok('still on the page', p.url().endsWith('/saved'))
  await press(rm.nth(4)); await wait(700); ok('a dhikr goes', await n() === 4 && await kept() !== all)
  const gap = await cards.evaluateAll((l) => l.slice(1).map((e, i) => Math.round(e.getBoundingClientRect().top - l[i].getBoundingClientRect().bottom))); ok('even gaps after', gap.every((g) => g === 12), gap.join())
  await p.reload(); await wait(2000); ok('stays gone after opening again', await n() === 4)
  for (let k = await n(); k > 0; k--) { await press(rm.first()); for (let j = 0; j < 40 && await n() >= k; j++) await wait(100); ok("  left " + (k - 1), await n() === k - 1) } ok('empty words', await p.locator('.empty').isVisible()); await p.screenshot({ path: `shots/${kind}-${lang}-empty.png` }); await c.close()
}
console.log(kind, 'BAD', bad); process.exit()

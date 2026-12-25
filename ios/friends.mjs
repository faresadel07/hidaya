// Two people and a whole friendship: node ios/friends.mjs chromium|webkit|firefox. Needs the emulator behind the site.
import { mkdirSync } from 'node:fs'; import * as pw from 'playwright-core'
mkdirSync('shots', { recursive: true }); const kind = process.argv[2] ?? 'chromium', B = process.env.BASE ?? 'http://localhost:5180'
const b = await pw[kind].launch(kind === 'chromium' ? { channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {})
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', kind, n, x) }
const until = async (n, f, ms = 14000) => { const t = Date.now(); let v; do { v = await f().catch(() => false); if (v) break; await wait(150) } while (Date.now() - t < ms); ok(n, !!v, `${Date.now() - t}ms`) }
const run = Math.random().toString(36).slice(2, 6), shot = (p, n) => p.screenshot({ path: `shots/${kind}-${n}.png` })
const person = async (name, lang, look, w = 390, h = 844) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: look, ...(kind === 'firefox' ? {} : { hasTouch: true, isMobile: true }) })
  await c.addCookies([{ name: 'as', value: encodeURIComponent(name), url: B }])
  await c.addInitScript((s) => { if (!localStorage.getItem('hidaya2:settings')) localStorage.setItem('hidaya2:settings', s) }, JSON.stringify({ placeChosen: true, livingSky: false, lang, look, theme: look }))
  const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => ok('no page error', false, e.message))
  p.on('console', (m) => m.type() === 'error' && !/WebGL|401/.test(m.text()) && console.log('  console', name, m.text().slice(0, 160)))
  const open = new Set(); p.on('request', (r) => open.add(r.url())); for (const e of ['requestfinished', 'requestfailed']) p.on(e, (r) => open.delete(r.url()))
  const go = p.goto.bind(p); p.goto = (u) => go(u).catch((e) => ok(`opens ${u}`, false, [...open].join(' ') || e.message))
  return { c, p }
}
const press = (l) => (kind === 'firefox' ? l.click() : l.tap())
const google = (p) => p.getByRole('button', { name: /الدخول بحساب Google|Sign in with Google/ })
// What can go wrong.
const X = await person(`x${run}zzz`, 'ar', 'dark')
await X.p.goto(`${B}/friends?signin=cancelled`); await until('cancelled is told', async () => (await X.p.getByRole('alert').innerText()) === 'أُلغي الدخول'); ok('and the address cleaned', X.p.url() === `${B}/friends`)
await X.p.goto(`${B}/api/auth/callback?code=1&state=2`); await until('a broken return ends on a screen', async () => /لم يكتمل/.test(await X.p.getByRole('alert').innerText())); await wait(500); await shot(X.p, 'a-failed')
await X.p.goto(`${B}/friends?signin=ok`); await until('a false "ok" signs no one in', async () => await google(X.p).isVisible())
if (kind !== 'webkit') { await X.c.setOffline(true); await press(google(X.p)); await until('offline is told', async () => /اتصال/.test(await X.p.getByRole('alert').innerText())); await X.c.setOffline(false) }
await X.c.close()
const A = await person(`فارس ${run}`, 'ar', 'light'), S = await person(`Saif ${run}`, 'en', 'dark', 320, 568)
await A.p.goto(`${B}/friends`); await google(A.p).waitFor(); await wait(700); await shot(A.p, '1-welcome')
ok('the way in is a large target', (await google(A.p).boundingBox()).height >= 48)
ok('nothing wider than the screen', await A.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
await press(google(A.p)); await until('signed in, back on friends', async () => (await A.p.locator('text=/join/').count()) > 0)
ok('address is clean', A.p.url() === `${B}/friends`, A.p.url())
ok('no script can read the key', await A.p.evaluate(() => !document.cookie.includes('hidaya') && !JSON.stringify(localStorage).includes('dev')))
await shot(A.p, '2-alone')
const link = (await A.p.locator('p[dir=ltr]', { hasText: '/join/' }).innerText()).trim()
// The friend opens the link without an account, signs in, and is in without another tap.
await S.p.goto(link.replace(/^https?:\/\/[^/]+/, B)); await google(S.p).waitFor(); await wait(600); await shot(S.p, '3-invited'); ok('says who invites', (await S.p.locator('h1').innerText()).includes(run))
await press(google(S.p)); await until('joined by itself', async () => S.p.url().endsWith('/friends') && (await S.p.getByText(`فارس ${run}`).count()) > 0)
await until('the host sees the friend without touching', async () => (await A.p.getByRole('link', { name: new RegExp(`Saif ${run}`) }).count()) > 0)
// A gift each way.
await press(A.p.getByRole('link', { name: new RegExp(`Saif ${run}`) })); await A.p.locator('.thread').waitFor(); await wait(900)
await press(A.p.getByRole('button', { name: 'آية اليوم' })); await until('sent', async () => (await A.p.locator('.bubble.mine').count()) === 1); await wait(500); await shot(A.p, '4-sent')
await until('it arrives by itself', async () => /new gift/i.test(await S.p.locator('.list').first().innerText())); await shot(S.p, '5-arrived')
await press(S.p.getByRole('link', { name: new RegExp(`فارس ${run}`) })); await until('opens', async () => (await S.p.locator('.bubble').count()) === 1); await wait(900); await shot(S.p, '6-open')
await until('the sender sees it was read', async () => (await A.p.locator('.bubble.mine .meta').innerText()).includes('قُرئت'))
await press(S.p.locator('.bubble .chip').first()); await until('the sender sees the reaction', async () => (await A.p.locator('.bubble.mine .meta').innerText()).includes('ردّ'))
await press(S.p.getByRole('button', { name: 'Hadith of the day' })); await until('two in the talk', async () => (await S.p.locator('.bubble').count()) === 2)
await until('lantern lit for both', async () => /سلسلتكما (?!بعد)/.test(await A.p.locator('.lantern-big').last().innerText())); await wait(600); await shot(A.p, '7-lit')
// Undo.
await press(A.p.getByRole('button', { name: /أذكار/ }).last()); await until('three', async () => (await A.p.locator('.bubble').count()) === 3)
await press(A.p.locator('.island').getByRole('button', { name: 'تراجع' })); await until('undone', async () => (await A.p.locator('.bubble').count()) === 2)
// The connection drops in the middle of a talk.
await A.p.evaluate(() => { window.real = window.fetch; window.fetch = (u, o) => (String(u).includes('/messages') ? Promise.reject(new TypeError('cut')) : window.real(u, o)) }); await press(S.p.getByRole('button', { name: 'Ayah of the day' })); await until('a failed load says so', async () => (await A.p.getByRole('alert').count()) > 0)
await A.p.evaluate(() => { window.fetch = window.real }); await press(A.p.getByRole('button', { name: 'إعادة المحاولة' })); await until('and trying again brings the gift', async () => (await A.p.locator('.bubble').count()) === 3 && (await A.p.getByRole('alert').count()) === 0)
// Settings: rename, sign out, sign in again.
await A.p.goto(`${B}/settings`); await press(A.p.getByRole('button', { name: new RegExp(`فارس ${run}`) })); await A.p.getByRole('textbox', { name: 'الاسم' }).fill(`أبو عادل ${run}`); await wait(500); await shot(A.p, '8-edit'); await press(A.p.getByRole('button', { name: 'حفظ', exact: true }))
await until('the friend sees the new name', async () => (await S.p.locator('h1').last().innerText()).includes(`أبو عادل ${run}`))
await wait(700); await press(A.p.getByRole('button', { name: 'الخروج من الحساب' })); await wait(700); await shot(A.p, '9-out'); await press(A.p.getByRole('button', { name: 'الخروج من هذا الجهاز' }))
await until('signed out', async () => (await A.p.getByRole('button', { name: 'الخروج من الحساب' }).count()) === 0)
ok('the server agrees', await A.p.evaluate(() => fetch('/api/state').then((r) => r.status)) === 401)
await A.p.goto(`${B}/friends`); await press(google(A.p)); await until('everything is back after signing in', async () => (await A.p.getByRole('link', { name: new RegExp(`Saif ${run}`) }).count()) > 0)
// Delete.
await S.p.goto(`${B}/settings`); await press(S.p.getByRole('button', { name: new RegExp(`Saif ${run}`) })); await wait(600); await press(S.p.getByRole('button', { name: 'Delete account' })); await wait(600); await press(S.p.getByRole('button', { name: 'Delete my account' }))
await until('gone from the other side too', async () => (await A.p.getByRole('link', { name: new RegExp(`Saif ${run}`) }).count()) === 0 && (await A.p.locator('h1').count()) > 0)
ok('the account is gone', await S.p.evaluate(() => fetch('/api/state').then((r) => r.status)) === 401)
console.log(kind, 'BAD', bad); process.exit()

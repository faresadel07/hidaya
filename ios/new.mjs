// The features of round seven, in three engines: node ios/new.mjs chromium|firefox|webkit part
import { mkdirSync, readFileSync } from 'node:fs'
import * as pw from 'playwright-core'
mkdirSync('shots', { recursive: true })
const [, , kind = 'chromium', part = 'all'] = process.argv
const B = process.env.BASE ?? 'http://localhost:5180'
const b = await pw[kind].launch(kind === 'chromium' ? { channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] } : {})
let bad = 0
const ok = (name, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', kind, name, more) }
const open = async (set = {}, extra = {}) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar', timezoneId: 'Asia/Amman', ...(kind === 'firefox' ? {} : { hasTouch: true, isMobile: true }), ...extra })
  await c.addInitScript((s) => { if (!localStorage.getItem('hidaya2:settings')) localStorage.setItem('hidaya2:settings', s) }, JSON.stringify({ placeChosen: true, livingSky: false, ...set }))
  await c.addInitScript(() => { const A = window.Audio; window.__a = []; window.Audio = function (...x) { const a = new A(...x); window.__a.push(a); return a } })
  const p = await c.newPage(); p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => ok('no page error', false, e.message))
  p.on('console', (m) => m.type() === 'error' && !/WebGL|api\/|503/.test(m.text() + m.location().url) && console.log('  console', m.text().slice(0, 160)))
  return [c, p]
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (p, n) => p.screenshot({ path: `shots/${kind}-${n}.png` }).catch((e) => console.log('  no picture', e.message.split('\n')[0]))
const sound = (p) => p.evaluate(() => { const a = window.__a[0], m = navigator.mediaSession?.metadata; return a && { src: a.currentSrc.split('/').slice(-3).join('/'), t: a.currentTime, d: a.duration, paused: a.paused, muted: a.muted, loop: a.loop, rate: a.playbackRate, err: a.error?.message, title: m?.title, artist: m?.artist, art: m?.artwork?.[0]?.src, state: navigator.mediaSession?.playbackState } })
const btn = (p, name) => p.getByRole('button', { name, exact: false }).first()
const parts = {
  async audio() {
    const [c, p] = await open()
    await p.goto(B + '/mushaf/50'); await wait(3500)
    await btn(p, 'الفهرس').click(); await wait(900)
    await p.locator('.with-play button').nth(111).scrollIntoViewIfNeeded(); await p.locator('.with-play button').nth(111).click(); await wait(1200)
    await shot(p, 'listen')
    await btn(p, 'استمع بصوت').click(); await wait(6000)
    let s = await sound(p); ok('whole surah plays', s && !s.paused && s.t > 1 && s.d > 10, JSON.stringify(s))
    ok('lock screen data', s?.title === 'سورة الإخلاص' && s.artist === 'مشاري العفاسي' && /art\/112\.jpg/.test(s.art) && s.state === 'playing')
    ok('cover is there', await p.evaluate(async (u) => (await fetch(u)).headers.get('content-type'), s.art) === 'image/jpeg')
    await p.locator('.island .compact').click(); await wait(900); await shot(p, 'island')
    ok('slider', (await p.locator('.seek input').count()) === 1)
    // the ayah follows the sound
    const T = JSON.parse(readFileSync('static/data/timing/mishary-alafasy-r1.json', 'utf8'))
    for (const k of [1, 3]) {
      await p.evaluate((t) => { window.__a[0].currentTime = t }, T[111][k] / 1000 + 0.4); await wait(1500)
      const x = await p.locator('.island b').first().innerText(); ok('follows ayah ' + (k + 1), x.includes('٠١٢٣٤٥٦٧٨٩'[k + 1]), x)
    }
    await btn(p, 'الآية السابقة').click(); await wait(900); ok('previous ayah', (await p.locator('.island b').first().innerText()).includes('٣'), await p.locator('.island b').first().innerText())
    await btn(p, 'إيقاف مؤقت').click(); await wait(500); ok('pause', (await sound(p)).paused)
    await btn(p, 'تشغيل').click(); await wait(900); ok('resume', !(await sound(p)).paused)
    await btn(p, 'إنهاء التلاوة').click(); await wait(1500); ok('closed', (await p.locator('.island').count()) === 0)
    await c.close()
    // from the middle of a surah, straight on into the next one, with nothing heard before the wanted ayah
    const [c2, q] = await open()
    await q.goto(B + '/mushaf/604'); await wait(3500)
    await q.evaluate(() => { window.__log = []; const f = () => { const a = window.__a[0]; if (a) window.__log.push([a.muted, a.currentTime, a.currentSrc.slice(-7, -4), a.paused]); requestAnimationFrame(f) }; f() })
    await q.locator('.spread:not([inert]) [data-a="6224"]').first().click(); await wait(900)
    await shot(q, 'menu'); await q.locator('.pop .acts button').first().click(); await wait(5000)
    s = await sound(q); const from = T[111][2] / 1000
    ok('begins at the ayah', s && !s.paused && !s.muted && s.t > from && s.t < from + 8, JSON.stringify(s) + ' from ' + from)
    const early = await q.evaluate((f) => window.__log.filter(([m, t, , pa]) => !m && !pa && t > 0.01 && t < f - 0.1).length, from); ok('nothing heard before it', early === 0, early)
    await c2.close()
    const [c3, r] = await open()
    await r.goto(B + '/mushaf/604'); await wait(3500)
    await btn(r, 'استماع').click(); await wait(1200); await r.getByRole('radio', { name: 'متواصل' }).click(); await btn(r, 'استمع بصوت').click(); await wait(5000)
    s = await sound(r); ok('goes on: loops until the next is due', s?.loop && /112\.mp3/.test(s.src), JSON.stringify(s))
    await r.evaluate(() => { const a = window.__a[0]; a.currentTime = a.duration - 1.2 }); await wait(6000)
    s = await sound(r); ok('next surah by itself', /113\.mp3/.test(s?.src) && !s.paused && s.title === 'سورة الفلق', JSON.stringify(s))
    await c3.close()
  },
  async practice() {
    const [c, p] = await open({ each: 2, rate: 1.5 })
    await p.goto(B + '/mushaf/604'); await wait(3500)
    await p.locator('.spread:not([inert]) [data-a="6222"]').first().click(); await wait(900)
    await p.locator('.pop .acts button').first().click(); await wait(2500)
    let s = await sound(p); ok('each ayah by itself, faster', /everyayah|Alafasy/.test(s?.src) && s.rate === 1.5, JSON.stringify(s))
    await p.waitForFunction(() => /112001/.test(window.__a[0].currentSrc), null, { timeout: 15000 }).catch(() => {}); await wait(400)
    const seen = await p.evaluate(async () => { const a = window.__a[0], out = []; let was = -1; const end = Date.now() + 9000; while (Date.now() < end) { const n = a.currentSrc.slice(-10, -4); if (a.currentTime < was - 0.3 || (out.length && out.at(-1) !== n) || !out.length) out.push(n); was = a.currentTime; await new Promise((r) => setTimeout(r, 40)) } return out })
    ok('heard twice, then the next', seen.filter((x) => x === '112001').length === 2 && seen.includes('112002'), seen.join(' '))
    await c.close()
  },
  async memorise() {
    const [c, p] = await open()
    await p.goto(B + '/mushaf/50'); await wait(4000)
    await btn(p, 'خيارات').click(); await wait(900); await shot(p, 'options')
    await btn(p, 'وضع الحفظ').click(); await wait(1200)
    const vis = () => p.evaluate(() => [...document.querySelectorAll('.spread:not([inert]) .line span[data-a]')].map((n) => getComputedStyle(n).opacity).reduce((a, o) => ({ ...a, [o]: (a[o] ?? 0) + 1 }), {}))
    let v = await vis(); ok('all hidden', v['0'] > 5 && !v['1'], JSON.stringify(v)); await shot(p, 'memorise')
    await btn(p, 'أظهر آية').click(); await wait(500); v = await vis(); ok('one shown', v['1'] >= 1, JSON.stringify(v))
    await p.locator('.spread:not([inert]) span.veiled').last().click({ force: true }); await wait(500); const w = await vis(); ok('tap shows', w['1'] > v['1'], JSON.stringify(w)); await shot(p, 'memorise2')
    await btn(p, 'إنهاء الحفظ').click(); await wait(500); v = await vis(); ok('all back', !v['0'], JSON.stringify(v))
    await c.close()
  },
  async data() {
    const [c, p] = await open({}, { acceptDownloads: true })
    await p.goto(B + '/prayer'); await wait(1500)
    const time = () => p.locator('ul li').first().innerText()
    const was = await time(); await btn(p, 'ضبط المواقيت').click(); await wait(800)
    for (let i = 0; i < 3; i++) await btn(p, 'الفجر: دقيقة أبعد').click()
    await shot(p, 'tune'); await p.keyboard.press('Escape'); await wait(800); const now = await time(); ok('fajr moved by three', was !== now, was.replace(/\n/g, ' ') + ' > ' + now.replace(/\n/g, ' '))
    await p.goto(B + '/settings'); await wait(1500); await btn(p, 'احفظ نسخة').scrollIntoViewIfNeeded(); await shot(p, 'settings')
    await p.evaluate(() => { navigator.canShare = () => false })
    const [d] = await Promise.all([p.waitForEvent('download'), btn(p, 'احفظ نسخة').click()]); await d.saveAs('b.json')
    const j = JSON.parse(readFileSync('b.json', 'utf8')); ok('backup file', j.app === 'hidaya' && j.data.settings.tune.fajr === 3 && !JSON.stringify(j).includes('token'), d.suggestedFilename())
    await c.close()
    const [c2, q] = await open(); await q.goto(B + '/settings'); await wait(1500)
    await q.locator('input[type=file]').setInputFiles('b.json'); await wait(1000); await shot(q, 'restore'); await btn(q, 'استعد الآن').click(); await wait(600)
    ok('restored', JSON.parse(await q.evaluate(() => localStorage.getItem('hidaya2:settings'))).tune.fajr === 3)
    await q.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('<html>') }); await wait(600); ok('refuses others', (await q.locator('.island').innerText()).includes('ليس نسخة'))
    await q.goto(B + '/about'); await wait(1200); ok('version', /الإصدار ٢\.٧/.test(await q.innerText('body'))); await btn(q, 'ابحث عن تحديث').click(); await wait(3000); await shot(q, 'about'); console.log('  update says', await q.locator('.island').innerText().catch(() => 'nothing'))
    await c2.close()
  },
  async offline() {
    const [c, p] = await open()
    await p.goto(B + '/settings'); await wait(3000); await p.reload(); await wait(2500)
    ok('worker in charge', await p.evaluate(() => !!navigator.serviceWorker.controller))
    await btn(p, 'المصحف بلا إنترنت').click(); await wait(900); await btn(p, 'نزّل المصحف').click(); await wait(2500); await shot(p, 'download')
    await p.getByRole('button', { name: 'إيقاف', exact: true }).click(); await wait(800); const half = await p.locator('.sheet .meter').getAttribute('aria-valuenow'); await btn(p, /نزّل المصحف|أكمل/).click()
    await p.waitForFunction(() => /كله على هاتفك/.test(document.querySelector('.sheet')?.innerText ?? ''), null, { timeout: 200000 }).catch(() => {}); await shot(p, 'downloaded')
    const n = await p.evaluate(async () => (await (await caches.open('mushaf-fonts')).keys()).length); ok('all 604 pages kept', n === 604, `${n}, stopped at ${half}`)
    await c.setOffline(true)
    for (const g of [333, 77]) { await p.goto(B + '/mushaf/' + g); await wait(3500); const f = await p.evaluate(() => { const n = document.querySelector('.spread:not([inert]) .fit'); return n && getComputedStyle(n).fontFamily + getComputedStyle(n).opacity }); ok('page offline ' + g, f === `qcf${g}1`, f); await shot(p, 'offline' + g) }
    await c.close()
  },
}
for (const [n, f] of Object.entries(parts)) if (part === 'all' || part.split(',').includes(n)) await f().catch((e) => ok(n, false, e.message.split('\n')[0]))
console.log(kind, part, 'BAD', bad); process.exit(bad ? 1 : 0)

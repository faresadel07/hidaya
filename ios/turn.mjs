import { open } from './open.mjs'
const base = process.env.BASE ?? 'http://localhost:5180', S = 'shots/', slow = +(process.env.SLOW ?? 1)
const b = await open()
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, x)
const one = async (name, vp, set, page, touch = true, extra) => {
  const c = await b.newContext({ viewport: vp, deviceScaleFactor: 1.5, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' })
  await c.addInitScript((s) => localStorage.setItem('hidaya2:settings', s), JSON.stringify({ placeChosen: true, ...set }))
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', name, e.message)); p.on('console', (m) => m.type() === 'error' && console.log('LOG', name, m.text().slice(0, 200)))
  await p.goto(`${base}/mushaf/${page}`); await p.waitForFunction(() => +getComputedStyle(document.querySelector('.spread:not([inert]) .fit') ?? document.body).opacity === 1 && document.querySelectorAll('.spread:not([inert]) .fit').length, null, { timeout: 20000 }); await p.waitForTimeout(900 * slow)
  const cdp = await c.newCDPSession(p), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await extra({ p, T, url: () => new URL(p.url()).pathname, w: (ms) => p.waitForTimeout(ms * slow), shot: (k) => p.screenshot({ path: `${S}${name}${k}.png` }) })
  await c.close()
}
const path = async (T, w, pts, n = 12) => { await T('touchStart', ...pts[0]); for (let i = 1; i < pts.length; i++) for (let k = 1; k <= n; k++) { await T('touchMove', pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * k) / n, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * k) / n); await w(12) } }
const phone = { width: 390, height: 844 }
const film = (from) => async ({ p, T, w, shot, url }) => {
  await path(T, w, [[30, 690], [70, 680]]); await shot(1); await T('touchMove', 150, 650); await w(120); await shot(2); await T('touchMove', 260, 610); await w(120); await shot(3); await T('touchMove', 350, 600); await w(120); await shot(4); await T('touchEnd'); await w(1500); await shot(5)
  ok('turned by hand', url() === `/mushaf/${from + 1}` && !(await p.locator('.turning').count()), url())
}
const jobs = [
  () => one('la', phone, { paper: 'light' }, 50, true, film(50)),
  () => one('da', phone, { paper: 'dark' }, 50, true, film(50)),
  () => one('se', phone, { paper: 'sepia', tajweed: false }, 256, true, film(256)),
  () => one('ba', phone, { paper: 'light' }, 50, true, async ({ p, T, w, shot, url }) => {
    await path(T, w, [[340, 200], [300, 205]]); await T('touchMove', 200, 230); await w(150); await shot(1); await T('touchMove', 90, 250); await w(150); await shot(2); await T('touchEnd'); await w(1500); ok('page before', url() === '/mushaf/49', url())
    await path(T, w, [[30, 500], [90, 500], [35, 500]]); await w(200); await T('touchEnd'); await w(1300); ok('let go, page stays', url() === '/mushaf/49' && !(await p.locator('.turning').count()), url())
    for (let i = 0; i < 4; i++) { await path(T, w, [[60, 500], [250, 500]], 4); await T('touchEnd'); await w(60) }
    await w(1500); ok('four quick throws, four pages', url() === '/mushaf/53', url())
    ok('one page on top, nothing hidden', await p.evaluate(() => document.querySelectorAll('.spread:not([inert])').length === 1 && ![...document.querySelectorAll('.leaves *')].some((n) => n.style.visibility === 'hidden') && !document.querySelector('.turning')))
    await p.keyboard.press('ArrowLeft'); await w(330); await shot(3); ok('turns by itself', await p.locator('.turning').count() === 1); await w(1500); ok('and arrives', url() === '/mushaf/54' && !(await p.locator('.turning').count()), url())
    await path(T, w, [[200, 300], [205, 600]]); await T('touchEnd'); await w(500); ok('up and down turns nothing', url() === '/mushaf/54')
    await p.goto(base + '/mushaf/604'); await w(1800); await path(T, w, [[60, 500], [300, 500]]); await T('touchEnd'); await w(900); ok('last page', url() === '/mushaf/604'); await p.goto(base + '/mushaf/1'); await w(1800); await path(T, w, [[300, 500], [60, 500]]); await T('touchEnd'); await w(900); ok('first page', url() === '/mushaf/1'); await shot(4)
    const n = await p.evaluate(() => new Promise((r) => { const t = []; let last = performance.now(); const f = (v) => { t.push(v - last); last = v; t.length < 45 ? requestAnimationFrame(f) : r(t) }; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })); requestAnimationFrame(f) })); console.log('frames ms', n.map((v) => Math.round(v)).join(' '))
  }),
  () => one('tw', { width: 1280, height: 800 }, { paper: 'light' }, 51, false, async ({ p, w, shot, url }) => {
    await p.mouse.move(80, 700); await p.mouse.down(); for (const x of [120, 200, 330]) { await p.mouse.move(x, 690, { steps: 5 }); await w(60) } await shot(1); await p.mouse.move(640, 640, { steps: 8 }); await w(100); await shot(2); await p.mouse.move(1000, 650, { steps: 8 }); await w(100); await shot(3); await p.mouse.up(); await w(1500); await shot(4); ok('open book turns', url() === '/mushaf/53', url())
    await p.mouse.move(1200, 200); await p.mouse.down(); await p.mouse.move(900, 220, { steps: 10 }); await w(100); await shot(5); await p.mouse.move(300, 260, { steps: 10 }); await p.mouse.up(); await w(1500); ok('and back', url() === '/mushaf/51', url())
  }),
  () => one('ls', { width: 844, height: 390 }, { paper: 'sepia' }, 50, true, async ({ T, w, shot, url }) => { await path(T, w, [[60, 200], [330, 190]]); await w(150); await shot(1); await T('touchMove', 700, 190); await T('touchEnd'); await w(1500); ok('lying phone', url() === '/mushaf/51', url()) }),
  () => one('mn', phone, { paper: 'light' }, 50, true, async ({ p, T, w, shot, url }) => {
    p.on('framenavigated', (f) => console.log('  moved', f.url()))
    await T('touchStart', 200, 300); await w(700); await T('touchEnd'); await w(700); await shot(1); console.log('  menu', await p.locator('.pop').count())
    for (let i = 0; i < 4; i++) { await path(T, w, [[60, 500], [250, 500]], 4); await T('touchEnd'); await w(60) }
    await w(1500); await shot(2); ok('swipes over the menu stay in the mushaf', /^\/mushaf\/5\d$/.test(url()), p.url())
    for (let i = 0; i < 4; i++) { await path(T, w, [[340, 300], [100, 305]], 4); await T('touchEnd'); await w(60) }
    await w(1500); ok('and back', /^\/mushaf\//.test(url()), p.url())
  }),
]
const only = process.argv[2]
for (const [i, j] of jobs.entries()) if (!only || only.split(',').includes(String(i))) await j().catch((e) => console.log('FAIL', i, e.message.split('\n')[0]))
await b.close()

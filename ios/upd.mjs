// Old version to this one, and this one to the next: node ios/upd.mjs (needs d-old, dist, d-next)
import { createServer } from 'node:http'; import { readFileSync, existsSync, statSync } from 'node:fs'; import { extname } from 'node:path'
import { open } from './open.mjs'
let dir = 'd-old'; const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
createServer((q, r) => { const u = q.url.split('?')[0]; if (u.startsWith('/api/')) return r.writeHead(503).end('{}'); let f = dir + u; if (!existsSync(f) || statSync(f).isDirectory()) { if (extname(u)) return r.writeHead(404).end(); f = dir + '/index.html' } r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(readFileSync(f)) }).listen(5190)
const b = await open(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'BAD ', n, x), B = 'http://localhost:5190'
const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar' }); await c.addInitScript(() => { if (!localStorage.getItem('hidaya2:settings')) localStorage.setItem('hidaya2:settings', '{"placeChosen":true,"livingSky":false,"reciter":"Husary_128kbps"}') })
let p = await c.newPage(); const ver = async () => { const n = await c.newPage(); await n.goto(B + '/about'); await wait(1500); const t = await n.innerText('body'); await n.close(); return /الإصدار ([٠-٩.]+)/.exec(t)?.[1] ?? 'old' }
await p.goto(B + '/'); await wait(5000); await p.reload(); await wait(2500); ok('old version in place', (await ver()) === 'old')
dir = 'dist'; await p.close(); p = await c.newPage(); let loads = 0; p.on('load', () => loads++); await p.goto(B + '/'); await wait(12000)
ok('old becomes new by itself', (await ver()) === '٢.٧.٣', await ver()); ok('no endless reloading', loads <= 3, loads); ok('settings kept', (await p.evaluate(() => localStorage.getItem('hidaya2:settings'))).includes('Husary'))
await p.reload(); await wait(3000); await p.goto(B + '/mushaf/50'); await wait(3000); await p.evaluate(() => localStorage.setItem('hidaya2:bookmarks', JSON.stringify([1, 5, 9, 20, 40, 60].map((id, i) => ({ id, at: 9 - i }))))); await p.goto(B + '/saved'); await wait(2500); await p.mouse.click(200, 85); dir = 'd-next'; loads = 0
await p.evaluate(() => void navigator.serviceWorker.getRegistration().then((r) => r.update())); let covered = 0
for (let i = 0; i < 5; i++) { await p.getByRole('button', { name: 'إزالة من المحفوظات' }).first().click(); await wait(500); for (let j = 0; j < 7; j++) { if (!(await p.locator('.island').innerText()).includes('تراجع')) covered++; await wait(200) } }
ok('the undo is never covered', covered === 0, covered); await p.getByRole('button', { name: 'حدّث' }).waitFor({ timeout: 25000 })
ok('reading is not interrupted', loads === 0, loads); const n = p.locator('.island'); console.log('  notice', (await n.innerText().catch(() => 'none')).replace(/\n/g, ' ')); await p.screenshot({ path: 'shots/notice.png' })
await p.getByRole('button', { name: 'حدّث' }).click().catch((e) => ok('update button', false, e.message.split('\n')[0])); await wait(5000); ok('updates on tap', loads === 1 && (await ver()) === '٢.٨.٠', loads + ' ' + (await ver())); ok('same page', p.url().endsWith('/mushaf/50'), p.url())
process.exit()

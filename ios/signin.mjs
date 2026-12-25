// The live way in, up to Google's own page: node ios/signin.mjs
import { mkdirSync } from 'node:fs'; import * as pw from 'playwright-core'
mkdirSync('shots', { recursive: true }); const B = process.env.BASE; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', n, x) }
const at = async (p, o = {}) => { const t = Date.now(), r = await fetch(B + p, { redirect: 'manual', ...o }); return { s: r.status, l: r.headers.get('location') ?? '', c: r.headers.getSetCookie(), id: r.headers.get('x-vercel-id'), t: await r.text(), ms: Date.now() - t } }
let r = await at('/api/state'); ok('state asks to sign in', r.s === 401 && r.t.includes('unauthorized'), `${r.ms}ms ${r.id}`)
r = await at('/api/invite/abcdefghjk'); ok('the database answers', r.s === 404 && r.t.includes('not_found'), `${r.s} ${r.t} ${r.ms}ms`)
r = await at('/api/invite/abcdefghjk'); ok('and again, warm', r.s === 404, `${r.ms}ms`)
r = await at('/api/cron'); ok('cron is closed', r.s === 401)
r = await at('/api/auth/callback?code=x&state=y'); ok('a false return ends on a screen', r.s === 302 && r.l === '/friends?signin=failed', r.l)
r = await at('/api/auth/google?to=/friends&tz=Asia/Amman'); const u = new URL(r.l); ok('to Google', r.s === 302 && u.host === 'accounts.google.com'); ok('cookie', /^__Host-hidaya-in=.*; Path=\/; HttpOnly; SameSite=Lax; Max-Age=600; Secure$/.test(r.c[0] ?? ''), r.c.length); ok('return address', u.searchParams.get('redirect_uri') === `${B}/api/auth/callback`, u.searchParams.get('redirect_uri'))
r = await at('/api/send', { method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' }); ok('other sites refused', r.s === 403)
const b = await pw.chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-US' })
await p.goto(`${B}/friends`); await p.getByRole('button', { name: /Google/ }).click(); await p.waitForURL(/accounts\.google\.com/, { timeout: 20000 }); await p.waitForTimeout(3000)
const text = (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300); ok('Google shows its sign-in page', /identifier|signin|continue/i.test(p.url() + text) && !/error|blocked|mismatch/i.test(text + p.url()), text); await p.screenshot({ path: 'shots/google.png' })
console.log('live BAD', bad); process.exit()

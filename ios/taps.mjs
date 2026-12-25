import { mkdirSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
mkdirSync('shots', { recursive: true })
const D = 'http://localhost:4444'
const call = async (path, body, method = body ? 'POST' : 'GET') => {
  const r = await fetch(D + path, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(240000) })
  const j = await r.json()
  if (!r.ok) throw new Error(path + ' ' + JSON.stringify(j).slice(0, 400))
  return j.value
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let s
for (let i = 0; i < 6 && !s; i++) {
  try { s = await call('/session', { capabilities: { alwaysMatch: { platformName: 'iOS', browserName: 'safari', 'safari:useSimulator': true, 'safari:deviceUDID': process.env.UDID } } }) } catch (e) { console.log('session', i, e.message.slice(0, 200)); await wait(8000) }
}
console.log(JSON.stringify(s.capabilities))
const S = `/session/${s.sessionId}`
const js = (script, ...args) => call(S + '/execute/sync', { script, args })
const go = async (url, ms = 7000) => { await call(S + '/url', { url }); await wait(ms) }
const shot = (n) => execSync(`xcrun simctl io ${process.env.UDID} screenshot shots/${n}.png`)
const state = () => js(`const l=[...document.querySelectorAll('.leaves')][0];return {url:location.href,colr:CSS.supports('font-tech(color-COLRv1)'),svg:CSS.supports('font-tech(color-SVG)'),pal:CSS.supports('font-palette: --x'),w:[innerWidth,innerHeight],fonts:[...document.fonts].filter(f=>f.family.includes('qcf')).map(f=>f.family+' '+f.status),leaf:l&&[l.scrollLeft,l.clientWidth,l.scrollWidth],spreads:[...document.querySelectorAll('.spread')].map(x=>[x.inert,Math.round(x.getBoundingClientRect().left)]),fit:[...document.querySelectorAll('.fit')].map(x=>[getComputedStyle(x).opacity,getComputedStyle(x).fontFamily,getComputedStyle(x).fontPalette,Math.round(x.getBoundingClientRect().height)]),paper:document.querySelector('.reader')?.className}`)
const base = process.env.BASE ?? 'http://localhost:5180'
const set = (v) => js(`localStorage.setItem('hidaya2:settings', arguments[0])`, JSON.stringify({ placeChosen: true, ...v }))

const tap = (x, y, ms = 70) => call(S + '/actions', { actions: [{ type: 'pointer', id: 'f', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y) }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: ms }, { type: 'pointerUp', button: 0 }] }] })
const SEL = 'a[href], button:not(:disabled), [role=radio], [role=switch], [role=button]:not([data-a])'
// Every click is written down and goes no further, so one screen can be tapped all over.
const arm = () => js(`window.__got=[];if(!window.__armed){window.__armed=1;window.addEventListener('click',e=>{if(!window.__armed)return;window.__got.push(e.target);e.stopImmediatePropagation();e.preventDefault()},true)}
 const top=[...document.querySelectorAll('.sheet')].at(-1)??document;window.__all=[...top.querySelectorAll(arguments[0])].filter(n=>!n.closest('[inert]')&&n.getClientRects().length&&!n.closest('.modes,.leaves')).slice(0,26);return window.__all.length`, SEL)
const at = (i) => js(`const n=window.__all[arguments[0]];if(!n.isConnected)return null;n.scrollIntoView({block:'nearest'});const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);window.__got=[];return {x,y,name:(n.getAttribute('aria-label')||n.innerText||n.className).trim().replace(/\\s+/g,' ').slice(0,30),seen:!!h&&(n.contains(h)||h.contains(n)),row:!!n.closest('.glide')}`, i)
const got = (i) => js(`const n=window.__all[arguments[0]];return window.__got.length+(window.__got.some(t=>n.contains(t))?0:100)`, i)
const all = async (name) => {
  const n = await arm(); let bad = [], ok = 0, hid = 0
  for (let i = 0; i < n; i++) {
    const p = await at(i); if (!p || !p.seen) { hid++; continue }
    await wait(120); const q = await at(i); await tap(q.x, q.y)
    let g = 100; for (let k = 0; k < 12 && g === 100; k++) { await wait(200); g = await got(i) }
    if (g === 1) ok++; else bad.push(p.name + (p.row ? ' [row]' : '') + ' =' + g)
  }
  console.log(name, 'single tap works', ok, 'covered', hid, bad.length ? 'MISSED ' + bad.join(' | ') : '')
}
const only = process.argv[2]
try {
  await go(base + '/about', 3000); await set({ paper: 'light' })
  if (only !== 'real') for (const u of only.split(',')) { await go(base + u, 4500); await all(u) }
  if (only !== 'real') throw new Error('done')
  await go(base + '/mushaf/50', 4500)
  for (let i = 0; i < 4; i++) {
    const r = await js(`const r=document.querySelectorAll('.tools-bar .opts button')[arguments[0]].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`, i)
    await tap(...r)
    let open = null; const t0 = Date.now(); while (!open && Date.now() - t0 < 6000) { await wait(200); open = await js(`return document.querySelector('.sheet h2')?.innerText??null`) }
    if (!open) { await tap(...r); await wait(3000); console.log('second tap gives', await js(`return document.querySelector('.sheet h2')?.innerText??null`)) }
    console.log('tool', i, open ? 'ok opens ' + open : 'FAIL')
    if (open) { if (i !== 2 && !process.env.OLD) await all('sheet ' + open); await go(base + '/mushaf/50', 4500) }
  }
} catch (e) { console.log('FAILED', e.message) }
await call(S, undefined, 'DELETE').catch(() => {})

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

const log = () => js(`return window.__log.splice(0)`)
const listen = () => js(`window.__log=[];for(const k of ['touchstart','touchend','touchcancel','pointerdown','mouseover','click'])window.addEventListener(k,e=>{const c=e.changedTouches?.[0]??e;window.__log.push(k+' '+Math.round(c.clientX)+','+Math.round(c.clientY)+' '+(e.target.closest?.('button,a')?.innerText||e.target.className||e.target.tagName).toString().slice(0,16)+(e.isTrusted?'':' made'))},true)`)
const sheet = () => js(`return document.querySelector('.sheet h2')?.innerText??null`)
try {
  await go(base + '/about', 3000); await set({ paper: 'light' })
  for (let i = 0; i < 4; i++) for (const way of ['actions', 'element']) {
    await go(base + '/mushaf/50', 4500); await listen()
    const el = await js(`return document.querySelectorAll('.tools-bar .opts button')[arguments[0]]`, i), r = await js(`const r=arguments[0].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,innerWidth,innerHeight,visualViewport.scale,visualViewport.offsetTop]`, el)
    if (way === 'actions') await tap(r[0], r[1]); else await call(`${S}/element/${Object.values(el)[0]}/click`, {})
    let open = null; const t0 = Date.now(); while (!open && Date.now() - t0 < 5000) { await wait(250); open = await sheet() }
    console.log(way, i, r.map(Math.round).join(','), open ? 'OPENS ' + open + ' ' + (Date.now() - t0) : 'closed', JSON.stringify(await log()))
    if (i === 0) shot(way)
  }
} catch (e) { console.log('FAILED', e.message) }
await call(S, undefined, 'DELETE').catch(() => {})

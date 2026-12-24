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
// a finger on the bar, held between two tabs
const press = (sel, i, dx) => js(`const e=document.querySelectorAll(arguments[0])[arguments[1]],r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;const f=(t,x)=>e.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,isPrimary:true,button:0,pointerId:1,pointerType:'touch',clientX:x,clientY:y}));HTMLElement.prototype.setPointerCapture=()=>{};f('pointerdown',x);f('pointermove',x+arguments[2]/2);f('pointermove',x+arguments[2])`, sel, i, dx)
try {
  await go(base + '/about', 3000)
  await set({ paper: 'dark' }); await go(base + '/mushaf/50', 7000); shot('s1'); console.log(JSON.stringify(await state()))
  await press('.tabs a', 1, -45); await wait(1500); shot('s2')
  await set({ paper: 'light' }); await go(base + '/mushaf/50', 6000); await js(`document.querySelectorAll('.tools-bar button')[1].click()`); await wait(2500); shot('s3')
  await set({}); await go(base + '/', 7000); shot('s4'); await press('.tabs a', 1, -45); await wait(1500); shot('s5')
  await set({ mode: 'light' }); await go(base + '/', 7000); await press('.tabs a', 1, -45); await wait(1500); shot('s6')
  await go('https://example.com', 1500)
} catch (e) { console.log('FAILED', e.message); shot('failed') }
// the real thing, to compare with
for (const app of ['com.apple.Health', 'com.apple.mobileslideshow', 'com.apple.Maps', 'com.apple.Fitness'])
  try { execSync(`xcrun simctl launch ${process.env.UDID} ${app}`); await wait(7000); shot('apple-' + app.split('.').pop()) } catch { console.log('no', app) }
await call(S, undefined, 'DELETE').catch(() => {})

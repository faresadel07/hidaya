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
for (const [name, base] of [['live', 'https://hidaya-pearl.vercel.app'], ['new', 'http://localhost:5180']]) {
  try {
    await go(base + '/about', 3000)
    for (const [k, set] of [['dark', { placeChosen: true }], ['plain', { placeChosen: true, tajweed: false }], ['white', { placeChosen: true, paper: 'light' }]]) {
      await js(`localStorage.setItem('hidaya2:settings', arguments[0])`, JSON.stringify(set))
      await go(base + '/mushaf/50', 9000)
      shot(`${name}-${k}`)
      console.log(name, k, JSON.stringify(await state()))
    }
    await js(`localStorage.setItem('hidaya2:settings', arguments[0])`, JSON.stringify({ placeChosen: true }))
    await go(base + '/', 8000)
    shot(`${name}-home`)
    await js(`document.querySelectorAll('.tabs a')[1].click()`)
    await wait(5000)
    shot(`${name}-tab`)
    console.log(name, 'tab', JSON.stringify(await state()))
    await go(base + '/tasbih', 7000); shot(`${name}-tasbih`)
  } catch (e) { console.log(name, 'FAILED', e.message); shot(`${name}-failed`) }
}
await call(S, undefined, 'DELETE').catch(() => {})

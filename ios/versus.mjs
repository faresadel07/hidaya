// The published version and this one, in turns on the same machine: how evenly the page can draw while things move.
import { open } from './open.mjs'
const b = await open()
const sides = { live: 'https://hidaya-pearl.vercel.app', here: 'http://localhost:5180' }
const all = { live: {}, here: {} }
for (let round = 0; round < 2; round++) for (const [side, base] of Object.entries(sides)) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
  await c.addInitScript(() => localStorage.setItem('hidaya2:settings', JSON.stringify({ placeChosen: true, skyTried: true, mode: 'light', edition: 2 })))
  const p = await c.newPage(); await p.goto(base + '/'); await p.waitForTimeout(12000)
  const step = async (name, act) => {
    await p.evaluate(() => { window.__f = []; window.__w = 0; const f = (v) => { window.__f.push(v); window.__r = requestAnimationFrame(f) }; window.__r = requestAnimationFrame(f); const ch = new MessageChannel(); let last = performance.now(); window.__stop = false; ch.port1.onmessage = () => { const n = performance.now(); window.__w = Math.max(window.__w, n - last); last = n; if (!window.__stop) setTimeout(() => ch.port2.postMessage(0), 4) }; ch.port2.postMessage(0) })
    await act(); await p.waitForTimeout(1500)
    const r = await p.evaluate(() => { cancelAnimationFrame(window.__r); window.__stop = true; return [window.__f.length, Math.round(window.__w)] }); (all[side][name] ??= []).push(r)
  }
  const tab = (i) => () => p.evaluate((i) => document.querySelectorAll('.tabs .opts a')[i].click(), i)
  await step('rest', async () => {}); await step('scroll', () => p.evaluate(async () => { const s = document.querySelector('[data-front] .screen'); for (let i = 0; i < 20; i++) { s.scrollTop += 20; await new Promise((r) => setTimeout(r, 16)) } }))
  await step('adhkar', tab(2)); await step('friends', tab(3)); await step('home', tab(0)); await step('settings', () => p.evaluate(() => document.querySelector('a[href="/settings"]').click())); await c.close()
}
for (const n of Object.keys(all.live)) console.log(n.padEnd(9), 'pictures live', all.live[n].map((x) => x[0]).join('/'), 'here', all.here[n].map((x) => x[0]).join('/'), ' longest hold ms live', all.live[n].map((x) => x[1]).join('/'), 'here', all.here[n].map((x) => x[1]).join('/'))
process.exit()

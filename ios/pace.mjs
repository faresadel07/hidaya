// How long every tap and every change of screen takes on a slow processor.
import { open } from './open.mjs'
const base = process.env.BASE ?? 'http://localhost:5180'
const b = await open(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
await c.addInitScript(() => { localStorage.getItem('hidaya2:settings') || localStorage.setItem('hidaya2:settings', JSON.stringify({ placeChosen: true, skyTried: true })); window.__e = []; window.__l = []
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__e.push([e.name, Math.round(e.duration), Math.round(e.processingEnd - e.processingStart)]))).observe({ type: 'event', durationThreshold: 16, buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__l.push([Math.round(e.startTime), Math.round(e.duration), e.scripts.map((s) => (s.sourceFunctionName || s.invoker || '').slice(0, 40) + ' ' + Math.round(s.duration) + ' layout ' + Math.round(s.forcedStyleAndLayoutDuration)).join(' ; '), Math.round(e.startTime + e.duration - (e.styleAndLayoutStart || e.startTime + e.duration))]))).observe({ type: 'long-animation-frame', buffered: true }) })
const p = await c.newPage(), cdp = await c.newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
await p.goto(base + '/'); await p.waitForTimeout(9000); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
const step = async (name, act, ms = 1600) => {
  await p.evaluate(() => { window.__e = []; window.__l = []; window.__t = performance.now(); window.__f = []; const f = (v) => { window.__f.push(v); window.__run = requestAnimationFrame(f) }; window.__run = requestAnimationFrame(f) })
  await cdp.send('Profiler.start'); await act(); await p.waitForTimeout(ms); const { profile } = await cdp.send('Profiler.stop')
  const r = await p.evaluate(() => { cancelAnimationFrame(window.__run); const g = window.__f.slice(1).map((v, i) => v - window.__f[i]); return { e: window.__e.filter((x) => /pointerup|click|touchend/.test(x[0])).sort((a, z) => z[1] - a[1]).slice(0, 1), l: window.__l.map((x) => [Math.round(x[0] - window.__t), x[1], 'render ' + x[3], x[2].slice(0, 170)]).sort((a, z) => z[1] - a[1]).slice(0, 3), worst: Math.round(Math.max(...g)), late: g.filter((v) => v > 34).length, n: g.length } })
  const self = {}; const dt = profile.timeDeltas; profile.samples.forEach((id, i) => (self[id] = (self[id] ?? 0) + dt[i]))
  const by = {}; for (const n of profile.nodes) { const f = n.callFrame, k = `${f.functionName || '?'}@${f.url.split('/').pop().slice(0, 18)}:${f.columnNumber}`; if (!/^\((idle|program)/.test(k)) by[k] = (by[k] ?? 0) + (self[n.id] ?? 0) }
  console.log(`\n${name}: response ${r.e.map((x) => x.join('/')).join(' ')} worst frame ${r.worst} late ${r.late}/${r.n}`); r.l.forEach((x) => console.log('   ', x.join(' | ')))
  console.log('    cpu', Object.entries(by).sort((a, z) => z[1] - a[1]).slice(0, 5).map(([k, v]) => k + ' ' + Math.round(v / 1000)).join(', '))
}
const tab = (i) => () => p.locator('.tabs .opts a').nth(i).tap({ force: true })
await step('home resting', async () => {}, 2500)
await step('home scrolling', async () => { for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 90); await p.waitForTimeout(60) } })
await step('to mushaf', tab(1)); await step('to adhkar', tab(2)); await step('to friends', tab(3)); await step('to home', tab(0), 2200); await step('again mushaf', tab(1))
await step('listen sheet', () => p.locator('.tools-bar .opts button').nth(1).tap({ force: true })); await step('close', () => p.keyboard.press('Escape')); await step('index sheet', () => p.locator('.tools-bar .opts button').nth(0).tap({ force: true })); await step('close index', () => p.keyboard.press('Escape'))
await step('turn', () => p.keyboard.press('ArrowLeft')); await step('back home', tab(0), 2200); await step('settings', () => p.locator('a[href="/settings"]').first().tap()); await step('dark mode', () => p.locator('.modes [data-g]').nth(2).tap()); await step('leave', () => p.goBack())
await step('tasbih', () => p.evaluate(() => document.querySelector('a[href="/tasbih"]')?.click()), 2600); await b.close()

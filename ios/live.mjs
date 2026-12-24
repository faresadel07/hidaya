const B = process.env.BASE
const html = await (await fetch(B + '/')).text()
const sw = await (await fetch(B + '/sw.js')).text()
const js = [...new Set([...sw.matchAll(/assets\/[\w.-]+\.js/g)].map((m) => m[0]).concat([...html.matchAll(/assets\/[\w.-]+\.js/g)].map((m) => m[0])))]
let svg = 0, colr = 0
for (const f of js) { const t = await (await fetch(B + '/' + f)).text(); if (t.includes('ot-svg')) svg++; if (t.includes('v4/colrv1')) colr++ }
console.log('files', js.length, 'with ot-svg', svg, 'with colrv1', colr)
const r = await fetch(B + '/api/me'); console.log('api', r.status, (await r.text()).slice(0, 120))

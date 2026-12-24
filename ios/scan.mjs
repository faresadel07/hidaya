import { open } from './open.mjs';
const b = await open()
const paths = ['/', '/mushaf', '/mushaf/2', '/mushaf/604', '/adhkar', '/adhkar/morning', '/adhkar/duas', '/tasbih', '/prayer', '/qibla', '/calendar', '/hadith', '/friends', '/settings', '/install', '/about', '/saved', '/nope']
const [w, h] = process.argv[2].split('x').map(Number)
let bad = 0
for (const lang of ['ar', 'en']) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, locale: 'ar', timezoneId: 'Asia/Amman' })
  await c.addInitScript((s) => localStorage.setItem('hidaya2:settings', s), JSON.stringify({ placeChosen: true, livingSky: false, mode: 'night', lang }))
  const p = await c.newPage()
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/WebGL|GPU stall/.test(m.text()) && (bad++, console.log(lang, m.type(), p.url().slice(21), m.text().slice(0, 200))))
  p.on('pageerror', (e) => { bad++; console.log(lang, 'PAGEERROR', p.url(), e.message) })
  for (const path of paths) {
    await p.goto('http://localhost:5180' + path); await p.waitForTimeout(550)
    const r = await p.evaluate((lang) => {
      const out = [], W = innerWidth
      if (document.documentElement.scrollWidth > W) out.push('page wider')
      const scr = document.querySelector('.screen'); if (scr && scr.scrollWidth > scr.clientWidth + 1) out.push('screen wider ' + scr.scrollWidth)
      for (const e of document.querySelectorAll('#root *')) {
        const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.sky,.scroller,svg,.rail,.pages,.strip,[aria-hidden=true]')) continue
        const s = getComputedStyle(e)
        if (e.matches('button,a,input')) { if ((r.right > W + 1 || r.left < -1) && r.top < innerHeight && !e.closest('.spread,.reader')) out.push('off ' + (e.getAttribute('aria-label') || e.textContent).slice(0, 30)); if (r.height < 34 && !e.closest('p') && !e.closest('.lines')) out.push('small ' + Math.round(r.height) + ' ' + (e.getAttribute('aria-label') || e.textContent).slice(0, 30)) }
        if (e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 2 && s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && !e.closest('.lines')) out.push('clip ' + e.className + ' ' + e.textContent.slice(0, 30))
        if (lang === 'en' && e.children.length === 0 && /[\u0621-\u064A]/.test(e.textContent) && !e.closest('[lang=ar],.lines,.ayah,.dhikr,.surah-name')) out.push('arabic: ' + e.textContent.slice(0, 40))
      }
      return [...new Set(out)].slice(0, 6)
    }, lang)
    if (r.length) { bad++; console.log(lang, path, r.join(' | ')) }
  }
  await c.close()
}
console.log(process.argv[2], 'findings', bad); process.exit()

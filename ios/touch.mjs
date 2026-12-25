import { open } from './open.mjs';
const base = process.env.BASE ?? 'http://localhost:5180', S='shots/'
const LANG = process.argv[2] ?? 'ar', only = process.argv[3]
const D = LANG === 'ar' ? 1 : -1
const b = await open()
const c = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:1.5, hasTouch:true, isMobile:true, timezoneId:'Asia/Amman' })
await c.addInitScript((lang)=>localStorage.getItem('hidaya2:settings')||localStorage.setItem('hidaya2:settings', JSON.stringify({placeChosen:true,lang})), LANG)
const p = await c.newPage(); const errs=[]
p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>['error','warning'].includes(m.type())&&errs.push(m.text().slice(0,200)))
const cdp = await c.newCDPSession(p)
const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
const slowly=+(process.env.SLOW??1), w=(ms)=>p.waitForTimeout(ms*slowly)
const drag=async(pts,{hold=0,step=14,mid}={})=>{ await T('touchStart',...pts[0]); if(hold) await w(hold); for(let i=1;i<pts.length;i++){const [a,z]=[pts[i-1],pts[i]]; for(let k=1;k<=step;k++){await T('touchMove',a[0]+(z[0]-a[0])*k/step,a[1]+(z[1]-a[1])*k/step); await w(9)}} if(mid) await mid(); await T('touchEnd') }
const mid=async(sel)=>{const r=await p.locator(sel).first().boundingBox(); return [r.x+r.width/2,r.y+r.height/2]}
const url=()=>new URL(p.url()).pathname
const ok=(n,v,x='')=>console.log(v?'ok  ':'FAIL',n,x)
const test=async(n,f)=>{ if(only&&!n.includes(only))return; try{await f()}catch(e){console.log('FAIL',n,e.message.split('\n')[0]); await T('touchEnd').catch(()=>{})} }
const go=async(u)=>{await p.goto(base+u); await p.waitForSelector('.screen'); await w(1500)}
await test('tabs', async()=>{ await go('/'); const tab=(i)=>`.tabs a:nth-of-type(${i})`
  const from=await mid(tab(1)), to=await mid(tab(3)), last=await mid(tab(4)); let off
  await drag([from,to],{mid:async()=>{await w(300); const r=await p.locator('.tabs > .lens').boundingBox(); off=Math.abs(r.x+r.width/2-to[0]); await p.screenshot({path:S+'g1.png'})}})
  ok('lens sits under the finger',off<3,off.toFixed(1)); await w(700); ok('slide chooses the tab',url()==='/adhkar',url())
  await drag([to,last,to],{}); await w(500); ok('sliding away and back stays',url()==='/adhkar'); const m=await mid(tab(2)); await p.touchscreen.tap(...m); await w(1500); ok('tap chooses',url()==='/mushaf',url())
  const lens=await p.locator('.tabs > .lens').boundingBox(); ok('lens rests on the tab',Math.abs(lens.x+lens.width/2-m[0])<2) })
await test('reader', async()=>{ await go('/mushaf'); ok('text is there at once', await p.evaluate(()=>[...document.querySelectorAll('.spread:not([inert]) :is(.fit,.fallback) [data-a]')].some(x=>+getComputedStyle(x.closest('.fit,.fallback')).opacity>0.1)))
  await p.touchscreen.tap(195,20); await w(700); ok('tap on margin hides bars', !(await p.locator('.tabs').count())&&!(await p.locator('.tools-bar').count())); await p.screenshot({path:S+'g2.png'})
  await p.locator('.reveal').tap(); await w(700); ok('page number brings them back', await p.locator('.tools-bar').count()===1)
  await go('/mushaf/50'); await drag([[60,400],[330,400]],{step:8}); await w(1300); ok('swipe turns the page and hides bars', url()==='/mushaf/51'&&!(await p.locator('.tools-bar').count()),url())
  await go('/mushaf/50'); const a=await mid('.spread:not([inert]) [data-a="294"]'), z=await mid('.spread:not([inert]) [data-a="296"]'); await drag([a,z],{hold:450}); await w(600)
  const n=await p.evaluate(()=>[...new Set([...document.querySelectorAll('.spread:not([inert]) .sel')].map(x=>x.dataset.a))]); ok('hold and slide marks ayat',n.join()==='294,295,296',n.join()); await p.screenshot({path:S+'g3.png'})
  ok('menu after release', await p.locator('.pop').count()===1); const q=await mid('.pop .acts button:nth-of-type(1)'), k=await mid('.pop .acts button:nth-of-type(3)'); await drag([q,k]); await w(400); ok('sliding over the actions runs the last one', await p.locator('.pop .acts button:nth-of-type(3)').getAttribute('aria-pressed')==='true'); ok('same page', url()==='/mushaf/50') })
await test('listen', async()=>{ const got=[]; p.on('request',r=>/everyayah/.test(r.url())&&got.push(r.url())); await go('/mushaf/50'); await p.locator('.tools-bar button').nth(1).tap(); await w(900); ok('listen opens the reciters', await p.locator('.sheet [role=radio].row').count()===37, await p.locator('.sheet [role=radio].row').count())
  await p.locator('.sheet .search').fill(D===1?'جابر':'ali jab'); await w(300); ok('search narrows', await p.locator('.sheet [role=radio].row').count()===1); await p.locator('.sheet [role=radio].row').tap(); await w(2500); ok('plays the chosen one', got.length>0&&got.every(u=>u.includes('Ali_Jaber')),got[0]); ok('sheet left', !(await p.locator('.sheet').count()))
  await p.locator('.island .compact').tap(); await w(700); await p.locator('.island .voice').tap(); await w(900); got.length=0; await p.locator('.sheet [role=radio].row').nth(1).tap(); await w(2500); ok('changes while playing', got.some(u=>u.includes('Husary')),got[0]); await p.locator('.tools-bar button').nth(1).tap(); await w(500); ok('pauses', await p.evaluate(()=>!document.querySelector('.wave.on'))) })
await test('index', async()=>{ await go('/mushaf/50'); await p.locator('.tools-bar button').nth(0).tap(); await w(900); await p.screenshot({path:S+'g4.png'})
  await drag([[195,450],[195,830]],{step:8}); await w(800); ok('pulling the list closes the sheet', !(await p.locator('.sheet').count()))
  await p.locator('.tools-bar button').nth(0).tap(); await w(900); await drag([[195,700],[195,300]],{step:8}); await w(700); ok('list scrolls', await p.evaluate(()=>document.querySelector('.sheet .body').scrollTop)>150); await p.locator('.sheet .row:has-text("'+(D===1?'المائدة':'Al-Ma')+'")').first().tap(); await w(1400); ok('surah opens',url()==='/mushaf/106',url())
  await p.locator('.tools-bar button').nth(2).tap().catch(()=>{}); await w(900); ok('search is focused', await p.evaluate(()=>document.activeElement?.className)==='field'); await p.keyboard.type(D===1?'الصابرين':'Baqa'); await w(1200); ok('search finds', await p.locator('.sheet .list .row').count()>(D===1?3:0)) })
await test('back', async()=>{ await go('/'); await p.locator('a[href="/settings"]').tap(); await w(900); const [s,e]=D===1?[330,60]:[60,330]
  await drag([[s,150],[195,155]],{mid:async()=>{await w(200); await p.screenshot({path:S+'g5.png'}); ok('screen beneath shows', await p.locator('.layer').count()===2)}}); await w(100); await drag([[195,150],[s,150]],{step:6}); await w(900); ok('pulled back stays',url()==='/settings'&&await p.locator('.layer').count()===1,url())
  await drag([[s,150],[e,155]],{step:7}); await w(900); ok('swipe goes back',url()==='/'&&await p.locator('.layer').count()===1,url()); ok('screen in place', await p.evaluate(()=>getComputedStyle(document.querySelector('.layer')).transform)==='none')
  await go('/about'); await drag([[s,150],[e,155]],{step:7}); await w(900); ok('deep link swipes to its parent',url()==='/settings',url()); await drag([[195,600],[200,250]],{step:8}); await w(800); ok('page still scrolls', await p.evaluate(()=>document.querySelector('[data-front] .screen').scrollTop)>100); await p.screenshot({path:S+'g6.png'}) })
await test('controls', async()=>{ await go('/settings'); const m=(i)=>mid(`.modes button:nth-of-type(${i})`); await p.locator('.modes').scrollIntoViewIfNeeded(); await w(300); await drag([await m(1),await m(3)],{hold:150,mid:async()=>{await w(250);await p.screenshot({path:S+'g7.png'})}}); await w(500); ok('mode by sliding', await p.evaluate(()=>document.documentElement.dataset.mode)==='night')
  const sw=p.locator('[role=switch]').first(); await sw.scrollIntoViewIfNeeded(); await w(300); const was=await sw.getAttribute('aria-checked'); const [x,y]=await mid('[role=switch] .switch'); const to=(was==='true'?1:-1)*D*40; await drag([[x,y],[x+to,y]],{step:6}); await w(500); ok('switch by sliding', await sw.getAttribute('aria-checked')!==was); await p.touchscreen.tap(x,y); await w(400); ok('switch by tap', await sw.getAttribute('aria-checked')===was) })
await test('sky', async()=>{ await go('/'); const t=()=>p.locator('.hero .big').innerText(); const a=await t(); let m; await drag([[120,430],[290,430]],{mid:async()=>{await w(300);m=await t(); await p.screenshot({path:S+'g8.png'})}}); ok('hour follows',m!==a,a.replace(/\n/g,' ')+' > '+m.replace(/\n/g,' ')); await w(1600); const z=await t(), hm=(v)=>{const d=v.replace(/[٠-٩]/g,(c)=>c.charCodeAt(0)-1632).match(/(\d+)\D+(\d+)/);return (+d[1]%12)*60+ +d[2]}; ok('and returns',(hm(z)-hm(a)+720)%720<=1,a.replace(/\n/g,' ')+' > '+z.replace(/\n/g,' ')); ok('hint gone', !(await p.locator('.hint').count())) })
await test('misbaha', async()=>{ await go('/tasbih'); await p.waitForSelector('.beads .object[data-ready]'); const n=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('hidaya2:tasbih')||'{"count":0}').count); const [x,y]=await mid('.beads')
  await p.touchscreen.tap(x,y); await w(300); ok('tap counts one', await n()===1,await n()); const r=await p.locator('.beads').boundingBox(); await drag([[r.x+r.width*0.5,y-60],[r.x+r.width*0.5,y+60]],{step:16}); await w(600); const k=await n(); ok('pull counts several', k>=3&&k<=9,k); ok('no click after the pull', (await w(400), await n())===k)
  await drag([await mid('.stones button:nth-of-type(1)'),await mid('.stones button:nth-of-type(4)')]); await w(700); ok('stone by sliding', await p.evaluate(()=>JSON.parse(localStorage.getItem('hidaya2:tasbih')).stone)==='agate'); await p.screenshot({path:S+'g9'+LANG+'.png'}); await p.goBack().catch(()=>{}) })
await test('qibla', async()=>{ await go('/qibla'); await p.waitForSelector('.compass .object[data-ready]'); await w(600); await p.screenshot({path:S+'g10'+LANG+'.png'}); ok('compass drawn', true) })
console.log(errs.length?['errors',...new Set(errs)].join('\n'):'no console errors'); await c.close(); process.exit()

// smoothness under a slowed processor: gaps between drawn frames while things move
import { open } from './open.mjs';
const base = process.env.BASE, rate=+(process.env.CPU??4)
const b = await open()
const c = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, hasTouch:true, isMobile:true, timezoneId:'Asia/Amman' })
await c.addInitScript(()=>localStorage.setItem('hidaya2:settings', JSON.stringify({placeChosen:true})))
const p = await c.newPage(); p.on('pageerror',e=>console.log('ERR',e.message))
const cdp = await c.newCDPSession(p); const w=(ms)=>p.waitForTimeout(ms)
const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
await p.goto(base+'/'); await w(9000); await cdp.send('Emulation.setCPUThrottlingRate',{rate}); await w(1500)
const m=async(s)=>{const r=await p.locator(s).first().boundingBox();return[r.x+r.width/2,r.y+r.height/2]}
const rec=async(name,f,ms=900)=>{ await p.evaluate(()=>{window.__g=[];let l=performance.now();window.__on=1;const k=(t)=>{__g.push(t-l);l=t;__on&&requestAnimationFrame(k)};requestAnimationFrame(k);window.__lt=[];window.__po=new PerformanceObserver(x=>x.getEntries().forEach(e=>__lt.push(Math.round(e.duration))));__po.observe({type:'longtask'})})
  await f(); await w(ms); const [g,l]=await p.evaluate(()=>{__on=0;__po.disconnect();return[__g.slice(2),__lt]}); g.sort((a,b)=>a-b); const t=g.reduce((a,x)=>a+x,0); console.log(name.padEnd(16),'fps',(g.length/t*1000).toFixed(0),'p95',g[Math.floor(g.length*.95)]?.toFixed(0),'worst',g.at(-1)?.toFixed(0),'long',l.join(',')) }
const tab=(i)=>m(`.tabs a:nth-of-type(${i})`), slide=async(a,z,n=40)=>{await T('touchStart',...a);for(let k=1;k<=n;k++){await T('touchMove',a[0]+(z[0]-a[0])*k/n,a[1]);await w(12)}}
await rec('rest',()=>w(700),100)
const A=await tab(1),Z=await tab(4),M=await tab(2)
await rec('lens slide',async()=>{await slide(A,Z);await slide(Z,A);await T('touchEnd')},400)
const scroll=async()=>{for(let r=0;r<3;r++){await T('touchStart',195,650);for(let k=1;k<=16;k++){await T('touchMove',195,650-k*24);await w(10)}await T('touchEnd');await w(150)}}
await rec('scroll home',scroll,300)
for (const [n,i] of [['adhkar',3],['friends',4],['mushaf',2],['home',1],['adhkar 2',3],['mushaf 2',2],['home 2',1]]) await rec('tap '+n,async()=>{const q=await tab(i);await p.touchscreen.tap(...q)})
await p.locator('a[href="/settings"]').first().tap({timeout:4000}).catch(()=>{}); await w(800); await rec('scroll settings',scroll,300)
await c.close(); process.exit()

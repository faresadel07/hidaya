import { open } from './open.mjs';
const base=process.env.BASE??'http://localhost:5180',S='shots/'
const b = await open()
const run=async(n,set,block,path='/mushaf/50')=>{const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1.5,hasTouch:true,isMobile:true,serviceWorkers:'block'});await c.addInitScript(s=>localStorage.setItem('hidaya2:settings',s),JSON.stringify({placeChosen:true,...set}));const p=await c.newPage();const seen=[];p.on('pageerror',e=>console.log('ERR',e.message));p.on('response',r=>/woff2/.test(r.url())&&/quran\/hafs/.test(r.url())&&console.log(r.status(),r.url().split('/hafs/')[1]));p.on('request',r=>/woff2/.test(r.url())&&/quran/.test(r.url())&&!/localhost/.test(r.url())&&seen.push(r.url().includes('jsdelivr')?'mirror':'home'))
 await p.route(u=>/verses.quran|jsdelivr|layout.json|quran.json/.test(u.href),r=>block(r.request().url())==='hang'?new Promise(()=>{}):block(r.request().url())==='fail'?r.abort():r.continue())
 await p.goto(base+path);await p.waitForTimeout(6500);{const q=await c.newCDPSession(p);const r=await q.send('Page.captureScreenshot');(await import('node:fs')).writeFileSync(S+n+'.png',Buffer.from(r.data,'base64'))};console.log(n,seen.join(),await p.evaluate(()=>[...document.querySelectorAll('.spread:not([inert]) :is(.fit,.fallback)')].map(x=>x.className+' '+getComputedStyle(x).fontFamily+' '+getComputedStyle(x).opacity+' '+getComputedStyle(x).transform+([...function*(){for(let n=x;n;n=n.parentElement)if(/matrix\(-/.test(getComputedStyle(n).transform))yield 1}()].length?' MIRRORED':'')).join()));await c.close()}
await Promise.all([run('f1',{paper:'dark'},()=>''),run('f2',{paper:'dark'},u=>/verses/.test(u)?'hang':'')])
await Promise.all([run('f3',{paper:'dark'},u=>/layout|quran.json/.test(u)?'':'hang'),run('f4',{paper:'light',tajweed:false},u=>/verses/.test(u)?'fail':'')])
await Promise.all([run('f5',{paper:'sepia'},()=>''),run('f6',{paper:'dark'},u=>/layout|quran.json/.test(u)?'':'hang','/mushaf/582')])
await Promise.all([run('f7',{paper:'dark'},u=>/layout/.test(u)?'hang':''),run('f8',{paper:'light'},u=>/quran.json|verses|jsd/.test(u)?'hang':'')])
process.exit()

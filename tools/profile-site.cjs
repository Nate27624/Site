const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 const results=[];
 const lifecycle=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const startup=await lifecycle.newPage();const session=await lifecycle.newCDPSession(startup);await session.send('Performance.enable');
 const startupSamples=[];
 for(const kind of ['cold','warm']){const started=Date.now();await startup.goto(process.env.SITE_URL||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});await startup.waitForFunction(()=>performance.getEntriesByName('realm-house-ready').length>0||(!document.getElementById('layered-house')?.hidden&&document.getElementById('layered-stage')?.dataset.foundation==='raw'));const visibleMs=Date.now()-started;await startup.waitForTimeout(5000);startupSamples.push({kind,visibleMs,houseReadyMs:await startup.evaluate(()=>performance.getEntriesByName('realm-house-ready')[0]?.startTime??null),paint:await startup.evaluate(()=>performance.getEntriesByType('paint').map(p=>({name:p.name,ms:p.startTime}))),navigation:await startup.evaluate(()=>performance.getEntriesByType('navigation')[0]?.toJSON()),metrics:(await session.send('Performance.getMetrics')).metrics,heap:await session.send('Runtime.getHeapUsage')});}
 const background=await lifecycle.newPage();await background.goto('about:blank');await background.bringToFront();const hidden=await startup.evaluate(()=>document.hidden);const beforeBg=await session.send('Performance.getMetrics');const heapBefore=await session.send('Runtime.getHeapUsage');await new Promise(r=>setTimeout(r,15000));const afterBg=await session.send('Performance.getMetrics');const heapAfter=await session.send('Runtime.getHeapUsage');await startup.bringToFront();const resumed=await startup.evaluate(()=>!document.hidden);fs.writeFileSync('profile-lifecycle.json',JSON.stringify({startup:startupSamples,background:{hidden,resumed,seconds:15,heapBefore,heapAfter,metrics:afterBg.metrics.map(m=>({name:m.name,delta:m.value-(beforeBg.metrics.find(b=>b.name===m.name)?.value||0)}))}},null,2));await lifecycle.close();
 for(const mode of ['normal','motion off','static scene','scene hidden']){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.SITE_URL||'http://127.0.0.1:8000/?v=146',{waitUntil:'load'});
 await page.waitForTimeout(8000);
 const clicks=['normal','motion off','static scene','scene hidden'].indexOf(mode);
 for(let i=0;i<clicks;i++)await page.getByRole('button',{name:/Profile:/}).click();
 await page.waitForTimeout(1500);
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Profiler.enable');await cdp.send('Profiler.start');
 await cdp.send('Performance.enable');
 const before=await cdp.send('Performance.getMetrics');
 const sample=await page.evaluate(()=>new Promise(resolve=>{
 const gaps=[];let start=performance.now(),last=start;
 function tick(t){gaps.push(t-last);last=t;if(t-start<6000)requestAnimationFrame(tick);else{
 const sorted=gaps.slice().sort((a,b)=>a-b),stage=document.getElementById('layered-stage');
 resolve({fps:gaps.length*1000/(t-start),p95FrameMs:sorted[Math.floor(sorted.length*.95)],room:stage?.roomProfile,player:stage?.playerPerformance?.(),navigation:performance.getEntriesByType('navigation')[0]?.toJSON(),resources:performance.getEntriesByType('resource').map(r=>({name:r.name,bytes:r.transferSize,duration:r.duration})),canvases:[...document.querySelectorAll('canvas')].map(c=>({id:c.id,width:c.width,height:c.height,hidden:c.hidden}))});
 }}requestAnimationFrame(tick);
 }));
 const after=await cdp.send('Performance.getMetrics');const {profile}=await cdp.send('Profiler.stop');
 fs.writeFileSync('profile-'+clicks+'.cpuprofile',JSON.stringify(profile));
 results.push({mode,...sample,errors,metrics:after.metrics.map(m=>({name:m.name,delta:m.value-(before.metrics.find(b=>b.name===m.name)?.value||0)}))});
 await page.close();
 }
 fs.writeFileSync('profile-results.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results.map(({mode,fps,p95FrameMs,errors,metrics})=>({mode,fps,p95FrameMs,errors,metrics})),null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

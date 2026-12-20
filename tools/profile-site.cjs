const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 const results=[];
 for(const mode of ['normal','motion off','static scene','scene hidden']){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.SITE_URL||'http://127.0.0.1:8000/?v=133',{waitUntil:'load'});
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

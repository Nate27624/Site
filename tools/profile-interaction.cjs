const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const url=process.env.SITE_URL||'http://127.0.0.1:8000/?v=150';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function checkScene(page,move,point){
 const counts=()=>page.evaluate(()=>['wall-vault','observatory-library','library-east'].map(id=>document.getElementById('layered-stage').roomProfile[id]?.n));
 const before=await counts();
 const frame=()=>page.evaluate(()=>document.getElementById('layered-blossom-tree').dataset.swayFrame);
 const first=await frame();
 await sleep(550);
 const after=await counts();
 const tree=await page.evaluate(()=>{
  const im=document.getElementById('layered-blossom-tree'),c=im.swayCanvas;
  if(!c)return false;
  const a=im.getBoundingClientRect(),b=c.getBoundingClientRect();
  return !c.hidden&&getComputedStyle(c).visibility==='visible'&&['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<1);
 });
 const playing=tree&&first!==await frame();
 await move(130,410);await sleep(300);
 const mask=await page.evaluate(()=>!!document.getElementById('layered-player').style.maskImage);
 await move(570,265);await sleep(400);
 const hover=(await counts())[1]>after[1];
 await page.mouse.click(...point(1248,390));await sleep(450);
 const vault=(await counts())[0]>after[0];
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>!document.getElementById('layered-blossom-tree').swayCanvas);
 await page.setViewportSize({width:1024,height:720});await sleep(250);
 const resized=await page.evaluate(()=>{
  const s=document.getElementById('layered-stage'),a=s.playerBounds(),b=s.getBoundingClientRect();
  return ['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<1);
 });
 const checks={playing,mask,hover,vault,resized,settled:before.every((n,i)=>n>0&&n===after[i])};
 console.log('Scene checks',JSON.stringify({checks,before,after}));
 return checks;
}
(async()=>{
 const browser=await chromium.launch({headless:process.env.HEADED!=='1'});
 const results=[];
 try{
 const info=await browser.newBrowserCDPSession();
 const gpu=await info.send('SystemInfo.getInfo');
 await fs.writeFile('interaction-gpu.json',JSON.stringify(gpu,null,2));
 for(const variant of ['standard','batch','expanded']){
 for(const scenario of ['idle','movement','dash','sofa']){
 for(const pass of ['measure','trace']){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 console.log('Starting',variant,scenario,pass);
 const target=new URL(url);target.searchParams.set('scene','layered');target.searchParams.set('debug','1');if(variant==='batch')target.searchParams.set('batch','1');else if(variant==='expanded')target.searchParams.set('batch','2');else target.searchParams.delete('batch');
 await page.addInitScript(()=>{
  const start=performance.now();
  window.startup={};
  function check(t){
   const stage=document.getElementById('layered-stage');
   if(stage?.dataset.foundation==='raw'&&!document.getElementById('layered-house')?.hidden)window.startup.houseMs??=t-start;
   if(document.getElementById('layered-blossom-tree')?.dataset.swayPlaying==='true')window.startup.treeMs??=t-start;
   if((!window.startup.houseMs||!window.startup.treeMs)&&t-start<15000)requestAnimationFrame(check);
  }
  requestAnimationFrame(check);
 });
 await page.goto(target.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.getElementById('layered-stage')?.dataset.foundation==='raw'&&!document.getElementById('layered-house').hidden);
 await page.waitForFunction(()=>window.startup.treeMs>0&&window.startup.houseMs>0,{},{timeout:16000});
 const startup=await page.evaluate(()=>window.startup);
 console.log('Startup',JSON.stringify(startup));
 await page.waitForTimeout(4000);
 const box=await page.locator('#layered-stage').boundingBox();
 if(!box)throw Error('Stage not visible');
 const point=(x,y)=>[box.x+x*box.width/1344,box.y+y*box.height/756];
 const move=(x,y)=>page.mouse.move(...point(x,y));
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Performance.enable');
 if(pass==='trace'){
 await cdp.send('Profiler.enable');await cdp.send('Profiler.start');
 await cdp.send('Tracing.start',{categories:'devtools.timeline,blink,cc,gpu,viz,disabled-by-default-devtools.timeline.frame',transferMode:'ReturnAsStream'});
 }
 const before=await cdp.send('Performance.getMetrics');
 await page.evaluate(()=>{window.__interactionGaps=[];window.__interactionRunning=true;let last=performance.now();function tick(t){if(!window.__interactionRunning)return;window.__interactionGaps.push(t-last);last=t;requestAnimationFrame(tick)}requestAnimationFrame(tick)});
 const start=Date.now();let actions=0;
 while(Date.now()-start<6000){
 const t=(Date.now()-start)/1000;
 if(scenario==='idle')await sleep(100);
 else if(scenario==='movement'){await move(650+350*Math.sin(t*2),390+140*Math.sin(t*3));actions++;await sleep(16)}
 else if(scenario==='dash'){await move(actions%2?900:350,actions%2?440:400);actions++;await sleep(120)}
 else {await move(480,395);await page.mouse.click(...point(480,395));await sleep(450);await move(700,480);actions++;await sleep(650)}
 }
 const sample=await page.evaluate(()=>{window.__interactionRunning=false;const g=window.__interactionGaps.slice(1),s=g.slice().sort((a,b)=>a-b),q=p=>s[Math.min(s.length-1,Math.floor(s.length*p))];return {fps:1000*g.length/g.reduce((a,b)=>a+b,0),p50:q(.5),p95:q(.95),p99:q(.99),slowFrames:g.filter(x=>x>25).length,frames:g.length,player:document.getElementById('layered-stage')?.playerPerformance?.(),batchGroups:Number(document.getElementById('layered-stage')?.dataset.batchGroups||0),batchMembers:Number(document.getElementById('layered-stage')?.dataset.batchMembers||0),room:document.getElementById('layered-stage')?.roomProfile}});
 const after=await cdp.send('Performance.getMetrics');
 if(pass==='trace'){
 const {profile}=await cdp.send('Profiler.stop');await fs.writeFile('interaction-'+variant+'-'+scenario+'.cpuprofile',JSON.stringify(profile));
 const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));await cdp.send('Tracing.end');const {stream}=await done;const file=await fs.open('interaction-'+variant+'-'+scenario+'.trace.json','w');try{while(true){const r=await cdp.send('IO.read',{handle:stream});await file.write(r.base64Encoded?Buffer.from(r.data,'base64'):r.data);if(r.eof)break}}finally{await file.close();await cdp.send('IO.close',{handle:stream})}
 }
 const checks=variant==='standard'&&scenario==='idle'&&pass==='measure'?await checkScene(page,move,point):null;
 results.push({variant,scenario,pass,actions,startup,checks,...sample,errors,metrics:after.metrics.map(m=>({name:m.name,delta:m.value-(before.metrics.find(b=>b.name===m.name)?.value||0)}))});
 console.log(JSON.stringify({variant,scenario,pass,fps:sample.fps,p95:sample.p95,batchGroups:sample.batchGroups,batchMembers:sample.batchMembers,errors}));
 await page.close();
 }}}
 await fs.writeFile('interaction-results.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results.map(({variant,scenario,pass,fps,p95,p99,actions,errors,batchGroups,batchMembers})=>({variant,scenario,pass,fps,p95,p99,actions,errors,batchGroups,batchMembers})),null,2));
 if(!results.some(r=>r.variant==='expanded'&&r.batchMembers>0)||!results.some(r=>r.variant==='batch'&&r.batchMembers>0)||results.some(r=>(r.checks&&Object.values(r.checks).includes(false))||r.errors.length||!Number.isFinite(r.fps)))process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

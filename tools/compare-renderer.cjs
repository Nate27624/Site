// Same browser, viewport, artwork and timed pointer path. Swap only the
// changed runtime files. Reverse order to reduce runner warmup bias.
const {chromium}=require('playwright');
const path=require('node:path');
const {setTimeout:sleep}=require('node:timers/promises');

async function compare(browser,revision,round){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route(/\/(index\.html|engine\/(layered-(home|player|editor)|kitchen-sprites)\.js)(\?.*)?$/,route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   return route.fulfill({path:path.join(revision==='before'?'_baseline':'.',file)});
  });
  await page.addInitScript(()=>{
   window.treeAt=null;
   document.addEventListener('DOMContentLoaded',()=>{
    const tree=document.getElementById('layered-blossom-tree');
    const check=()=>{if(tree.dataset.swayPlaying==='true')window.treeAt??=performance.now()};
    new MutationObserver(check).observe(tree,{attributes:true,attributeFilter:['data-sway-playing']});
    check();
   });
  });
  await page.goto('http://127.0.0.1:8000/index.html?scene=layered');
  const stage=page.locator('#layered-stage');
  await page.waitForFunction(()=>document.getElementById('layered-stage').dataset.foundation==='raw');
  if(revision==='after'&&await page.evaluate(()=>!!document.querySelector('#temporary-fps')||
   !!document.querySelector('#layered-stage').roomProfile||!!document.querySelector('#layered-stage').playerPerformance))
   throw Error('Diagnostics active during production comparison');
  const box=await stage.boundingBox();
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  async function sample(scenario){
   const before=await metrics();
   await page.evaluate(()=>{
    window.gaps=[];window.areas=[];let prev;
    const fx=document.getElementById('layered-player-fx');
    function frame(t){if(prev)window.gaps.push(t-prev);
     if(!fx.hidden)window.areas.push(fx.width*fx.height);prev=t;window.loop=requestAnimationFrame(frame)}
    window.loop=requestAnimationFrame(frame);
   });
   const start=performance.now();
   // Fixed schedule, same coordinates and number of inputs for each revision.
   const count=scenario==='idle'?0:40;
   for(let i=0;i<count;i++){
    await sleep(Math.max(0,start+125*i-performance.now()));
    const x=scenario==='dash'?(i%2?900:350):650+350*Math.sin(i/4);
    const y=scenario==='dash'?(i%2?440:400):390+140*Math.sin(i*3/8);
    await page.mouse.move(box.x+x*box.width/1344,box.y+y*box.height/756);
   }
   await sleep(Math.max(0,start+5000-performance.now()));
   const result=await stage.evaluate(s=>{
    cancelAnimationFrame(window.loop);
    const gaps=window.gaps.sort((a,b)=>a-b);
    const fxPixels=window.areas.reduce((a,b)=>a+b,0)/Math.max(1,window.areas.length);
    const parts=document.querySelectorAll('#arched-kitchen canvas').length;
    const missed=gaps.reduce((n,dt)=>n+Math.max(0,Math.round(dt*60/1000)-1),0);
    const low=f=>{const n=Math.ceil(gaps.length*f);return gaps.length<1/f?null:1000*n/gaps.slice(-n).reduce((a,b)=>a+b,0)};
    return {missed,worst:gaps.at(-1),low1:low(.01),low01:low(.001),active:!document.querySelector('#layered-player').hidden,fxPixels,parts,fps:1000*gaps.length/gaps.reduce((a,b)=>a+b,0),frames:gaps.length,p95:gaps[Math.floor(.95*gaps.length)],treeAt:window.treeAt,player:s.playerPerformance?.()};
   });
   const after=await metrics();
   const layouts=(after.LayoutCount-before.LayoutCount)/result.frames;
   console.log('RESULT '+JSON.stringify({revision,round,scenario,layouts,...result}));
   if(!Number.isFinite(result.fps)||errors.length||count&&!result.active)throw Error(JSON.stringify(errors));
  }
  await sleep(1500);
  await sample('early');
  await page.waitForFunction(()=>window.treeAt!==null,null,{timeout:90000});
  await page.mouse.move(1,1);
  await sleep(1800);
  await sample('idle');
  await sample('movement');
  await sample('dash');
  if(revision==='after'&&round===2){
   await page.goto('http://127.0.0.1:8000/index.html?debug=1');
   await page.waitForFunction(()=>document.querySelector('#temporary-fps')?.textContent.includes('missed @60')&&
    document.querySelector('#layered-stage')?.roomScheduler?.budget>0&&
    document.querySelector('#layered-stage').roomProfile?.water?.n>0);
   await page.mouse.move(500,450);
   await page.waitForFunction(()=>document.querySelector('#layered-stage').playerPerformance().samples>0);
   const control=page.getByRole('button',{name:/^Profile:/});
   for(const mode of ['motion off','static scene','scene hidden','normal']){
    await control.click();
    if((await control.textContent())!=='Profile: '+mode)throw Error('Profile controls did not cycle');
   }
   if(errors.length)throw Error(JSON.stringify(errors));
   console.log('Debug controls and telemetry passed');
  }
 }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [i,revision] of ['before','after','after','before'].entries())await compare(browser,revision,i+1);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

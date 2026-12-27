"""Paired exact-artifact startup: prepared deck vs deliberate missing-texture fallback."""
import argparse,json,math,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=3);a=p.parse_args()
server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'softwareGL':True,'viewport':[1536,791],'dpr':2.5,'samples':[]}
INIT='''(()=>{const d=window.__deckStartup={gaps:[],tasks:[],reads:[]};let last;
 const get=CanvasRenderingContext2D.prototype.getImageData;CanvasRenderingContext2D.prototype.getImageData=function(...args){
  if(this.canvas.width!==377||this.canvas.height!==20||args[2]!==377||args[3]!==20)return get.apply(this,args);
  const t=performance.now(),out=get.apply(this,args);d.reads.push({at:t,ms:performance.now()-t});return out;
 };
 requestAnimationFrame(function tick(t){if(last!==undefined)d.gaps.push([t,t-last]);last=t;requestAnimationFrame(tick)});
 try{new PerformanceObserver(list=>d.tasks.push(...list.getEntries().map(e=>[e.startTime,e.duration]))).observe({type:'longtask',buffered:true})}catch{}
})()'''
try:
 with sync_playwright() as pw:
  for round_ in range(a.rounds):
   for mode in ('fallback','prepared') if round_%2==0 else ('prepared','fallback'):
    browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);page.add_init_script(INIT)
    if mode=='fallback':page.route('**/prepared-deck/deck-extension.png*',lambda r:r.abort())
    for cache in ('cold','warm'):
     errors=[];fn=lambda e:errors.append(str(e));page.on('pageerror',fn)
     page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&debug=1',wait_until='domcontentloaded',timeout=120000)
     page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
     row=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),stats=s.sceneV2Stats(),p=__deckStartup,end=stats.readyAt,g=p.gaps.filter(q=>q[0]<=end).map(q=>q[1]).sort((a,b)=>a-b),tasks=p.tasks.filter(q=>q[0]<=end);
      const mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null;
      return {deckPreparation:document.querySelector('#layered-deck-underside').dataset.deckPreparation,deckFirstPaintMax:s.roomProfile?.['deck-underside']?.max??null,reads:p.reads,
       gpuReady:end,scenePainted:mark('realm-scene-painted'),kitchenPresented:mark('realm-kitchen-presented'),worstGap:Math.max(0,...g),p95Gap:g[Math.max(0,Math.ceil(g.length*.95)-1)]??null,longestTask:Math.max(0,...tasks.map(q=>q[1])),active:stats.active,failure:stats.failure};}""")
     row.update({'round':round_+1,'mode':mode,'cache':cache,'errors':errors.copy()});result['samples'].append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n');print(row,flush=True)
     assert row['active'] and not row['failure'] and not errors,row
     if mode=='prepared':assert row['deckPreparation']=='prepared-png' and not row['reads'],row
     else:assert row['deckPreparation']=='native-fallback' and row['reads'],row
     page.remove_listener('pageerror',fn);page.goto('about:blank')
    browser.close()
finally:server.shutdown();server.server_close()

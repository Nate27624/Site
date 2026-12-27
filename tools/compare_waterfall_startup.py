"""Paired exact-artifact cold/warm startup check for cached waterfall ribbons.

Hosted software WebGL only. Callback gaps are not hardware FPS. Each
candidate and baseline visit uses the same viewport, input and query.
"""
import argparse,json,math,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

INIT="""(()=>{const d=window.__waterStartup={gaps:[],tasks:[],encodes:[],ribbonReady:null,inputSeen:null,playerVisible:null};let last=null;
 const encode=HTMLCanvasElement.prototype.toDataURL;HTMLCanvasElement.prototype.toDataURL=function(...args){
  if(this.width!==225||![186,142].includes(this.height))return encode.apply(this,args);
  const t=performance.now(),out=encode.apply(this,args);d.encodes.push({height:this.height,at:t,ms:performance.now()-t});return out;
 };
 window.addEventListener('pointermove',e=>{if(e.isTrusted&&d.inputSeen===null)d.inputSeen=performance.now();},true);
 requestAnimationFrame(function tick(t){if(last!==null)d.gaps.push([t,t-last]);last=t;
  if(d.ribbonReady===null&&document.querySelector('#layered-water-flow')?.dataset.ready==='true')d.ribbonReady=performance.now();
  if(d.inputSeen!==null&&d.playerVisible===null){const p=document.querySelector('#layered-player');if(p&&!p.hidden)d.playerVisible=performance.now();}
  requestAnimationFrame(tick);
 });
 try{new PerformanceObserver(list=>d.tasks.push(...list.getEntries().map(e=>[e.startTime,e.duration]))).observe({type:'longtask',buffered:true})}catch{}
})()"""
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=3);p.add_argument('--mode',default='scene-v2-sharp-gpu-composite-lab');p.add_argument('--dpr',type=float,default=2.5);a=p.parse_args()
servers={k:server_for(v.resolve()) for k,v in [('baseline',a.baseline),('candidate',a.candidate)]}
result={'artifacts':{'baseline':artifact(a.baseline),'candidate':artifact(a.candidate)},'softwareGL':True,'viewport':[1536,791],'dpr':a.dpr,'mode':a.mode,'samples':[]}
try:
 with sync_playwright() as pw:
  for round_ in range(a.rounds):
   for name in ('baseline','candidate') if round_%2==0 else ('candidate','baseline'):
    browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=a.dpr);page.add_init_script(INIT)
    url=f'http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={a.mode}&debug=1'
    for cache in ('cold','warm'):
     errors=[];on_error=lambda e:errors.append(str(e));page.on('pageerror',on_error)
     start=time.monotonic();page.goto(url,wait_until='domcontentloaded',timeout=120000)
     stage=page.locator('#layered-stage');r=stage.bounding_box(timeout=30000)
     page.mouse.move(r['x']+r['width']*.60,r['y']+r['height']*.59)
     input_wall=(time.monotonic()-start)*1000
     page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true && document.querySelector('#layered-water-flow')?.dataset.ready==='true'",timeout=120000)
     row=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),scene=s.sceneV2Stats(),trace=__waterStartup,mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null;
       const end=scene.readyAt,g=trace.gaps.filter(q=>q[0]<=end).map(q=>q[1]).sort((a,b)=>a-b),tasks=trace.tasks.filter(q=>q[0]<=end);
       return {gpuReady:scene.readyAt,scenePainted:mark('realm-scene-painted'),kitchenPresented:mark('realm-kitchen-presented'),ribbonReady:trace.ribbonReady,
         waterFirstPaintMax:s.roomProfile?.water?.max??null,ribbonPreparation:document.querySelector('#layered-water-flow').dataset.ribbonPreparation,encodes:trace.encodes,
         worstGap:Math.max(0,...g),p95Gap:g[Math.max(0,Math.ceil(g.length*.95)-1)]??null,longestTask:Math.max(0,...tasks.map(q=>q[1])),longTasks:tasks.length,
         inputSeen:trace.inputSeen,playerVisible:trace.playerVisible,active:scene.active,failure:scene.failure};}""")
     row.update({'round':round_+1,'artifact':name,'cache':cache,'inputWallMs':input_wall,'errors':errors.copy()});result['samples'].append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(row),flush=True)
     assert row['active'] and not row['failure'] and not errors,row
     if name=='candidate':assert row['ribbonPreparation']=='prepared-png' and not row['encodes'],row
     page.remove_listener('pageerror',on_error)
    browser.close()
finally:
 for server in servers.values():server.shutdown();server.server_close()
 for name in ('baseline','candidate'):
  for cache in ('cold','warm'):
   rows=[q for q in result['samples'] if q['artifact']==name and q['cache']==cache]
   if rows:print(name,cache,{key:round(statistics.median(q[key] for q in rows if q[key] is not None),2) for key in ('gpuReady','scenePainted','kitchenPresented','waterFirstPaintMax','worstGap','longestTask') if any(q[key] is not None for q in rows)},flush=True)

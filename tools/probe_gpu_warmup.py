"""Dev-only paired cold startup probe for off-main GPU process warmup."""
import argparse,json,statistics,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path.cwd()/'tools'))
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=3);p.add_argument('--mode',default='scene-v2-sharp-gpu-crop-lab');a=p.parse_args();s=server_for(a.root.resolve());rows=[]
tracer='''(()=>{window.__warmTrace={gaps:[],long:[]};let prev;requestAnimationFrame(function tick(t){if(prev!==undefined)__warmTrace.gaps.push({at:t,gap:t-prev});prev=t;requestAnimationFrame(tick)});try{new PerformanceObserver(l=>__warmTrace.long.push(...l.getEntries().map(e=>({at:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true})}catch{}})()'''
warmup='''(()=>{const started=performance.now(),src=`self.onmessage=e=>{if(e.data==='stop'){self.close();}};try{const c=new OffscreenCanvas(4,4),gl=c.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});if(gl){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.flush();}self.postMessage({available:!!gl,lost:gl?.isContextLost()??null});}catch(error){self.postMessage({error:String(error)});}`;const worker=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));window.__warmWorker=worker;window.__warmState={started};worker.onmessage=e=>{window.__warmState={started,done:performance.now(),...e.data};};worker.onerror=e=>{window.__warmState={started,done:performance.now(),error:e.message};};})()'''
try:
 with sync_playwright() as pw:
  for i in range(a.rounds):
   for mode in (['none','warm-worker'] if i%2==0 else ['warm-worker','none']):
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);page.add_init_script(tracer+';'+(warmup if mode=='warm-worker' else ''));errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{s.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={a.mode}',wait_until='domcontentloaded',timeout=120000);page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
    r=page.evaluate('''()=>{const s=document.querySelector('#layered-stage').sceneV2Stats(),end=s.readyAt,mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null,g=__warmTrace.gaps.filter(x=>x.at<=end).map(x=>x.gap),l=__warmTrace.long.filter(x=>x.at<=end);window.__warmWorker?.postMessage('stop');return {active:s.active,probeMs:s.setupPhases.probeMs,setupMs:s.setupMs,setupWallMs:s.setupWallMs,gpuReady:s.readyAt,scenePainted:mark('realm-scene-painted'),kitchenPresented:mark('realm-kitchen-presented'),maxGap:Math.max(0,...g),longCount:l.length,longMax:Math.max(0,...l.map(x=>x.duration)),worker:window.__warmState??null}}''');row={'round':i+1,'mode':mode,**r,'errors':errors};rows.append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps({'artifact':artifact(a.root),'softwareGL':True,'mode':a.mode,'rows':rows},indent=2));print(row,flush=True);assert r['active'] and not errors,row;b.close()
finally:s.shutdown();s.server_close()
for mode in ('none','warm-worker'):
 subset=[r for r in rows if r['mode']==mode];print(mode,{k:round(statistics.median(r[k] for r in subset),2) for k in ('probeMs','gpuReady','scenePainted','kitchenPresented','maxGap','longCount','longMax')},flush=True)

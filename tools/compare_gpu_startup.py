"""Alternate cold/warm startup probes for the same exact retained artifact.
Software WebGL is a diagnostic proxy, never a physical Windows FPS result.
"""
import argparse,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=3);a=p.parse_args();a.out.parent.mkdir(parents=True,exist_ok=True);s=server_for(a.root.resolve());result={'artifact':artifact(a.root),'viewport':[1536,791],'dpr':2.5,'softwareGL':True,'rounds':a.rounds,'samples':[]}
init='''()=>{window.startupTrace={gaps:[],long:[]};let prev;requestAnimationFrame(function tick(ms){if(prev!==undefined)startupTrace.gaps.push({at:ms,gap:ms-prev});prev=ms;requestAnimationFrame(tick)});try{new PerformanceObserver(l=>{startupTrace.long.push(...l.getEntries().map(e=>({at:e.startTime,duration:e.duration})));}).observe({type:'longtask',buffered:true})}catch{}}'''
try:
 with sync_playwright() as pw:
  for round_ in range(a.rounds):
   for mode in (['idle','canvas'] if round_%2==0 else ['canvas','idle']):
    browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);page.add_init_script("("+init+")()");errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    url=f'http://127.0.0.1:{s.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&kitchenPresent={mode}'
    for cache in ('cold','warm'):
     errors.clear();page.goto(url,wait_until='domcontentloaded',timeout=120000) if cache=='cold' else page.reload(wait_until='domcontentloaded',timeout=120000)
     page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=120000)
     state=page.evaluate('''()=>{const s=document.querySelector('#layered-stage'),stats=s.sceneV2Stats(),mark=name=>performance.getEntriesByName(name).at(-1)?.startTime??null,end=stats.readyAt??performance.now(),g=startupTrace.gaps.filter(x=>x.at<=end).map(x=>x.gap),l=startupTrace.long.filter(x=>x.at<=end);return {scenePainted:mark('realm-scene-painted'),kitchenReady:mark('realm-kitchen-ready'),kitchenPresented:mark('realm-kitchen-presented'),gpuReady:stats.readyAt,active:stats.active,failure:stats.failure,maxGap:Math.max(0,...g),longCount:l.length,longMax:Math.max(0,...l.map(x=>x.duration)),sourceCount:stats.sourceCount,atlasPixels:stats.atlasPixels,graphPrepares:stats.graphPrepares,kitchenState:s.dataset.kitchenPresentation};}''')
     r={'round':round_+1,'mode':mode,'cache':cache,**state,'errors':errors.copy()};result['samples'].append(r);a.out.write_text(json.dumps(result,indent=2));print(r,flush=True);assert state['active'] and not errors,r
    browser.close()
finally:
 for mode in ('idle','canvas'):
  for cache in ('cold','warm'):
   rows=[r for r in result['samples'] if r['mode']==mode and r['cache']==cache];print(mode,cache,{k:round(statistics.median(r[k] for r in rows),2) for k in ['gpuReady','scenePainted','kitchenPresented','maxGap','longCount','longMax']} if rows else 'empty',flush=True)
 s.shutdown();s.server_close()

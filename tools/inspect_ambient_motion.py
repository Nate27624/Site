"""Diagnostic only: compare authored AND presented ambient art across real motion.

Readback deliberately happens at phase boundaries and invalidates timing;
never use this tool's elapsed time or snapshots as a frame-rate benchmark.
"""
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json,time
from playwright.sync_api import sync_playwright
from benchmark_scene import Quiet

SAMPLE="""()=>{
 const world=document.querySelector('#realm-v2-scene'),worldRect=world?.getBoundingClientRect();
 const scratch=document.createElement('canvas');scratch.width=scratch.height=32;
 const g=scratch.getContext('2d',{willReadFrequently:true});
 function signature(source,...crop){
  g.clearRect(0,0,32,32);g.drawImage(source,...crop,0,0,32,32);
  const data=g.getImageData(0,0,32,32).data;
  let hash=2166136261, ink=0;
  for(let i=0;i<data.length;i++){hash=Math.imul(hash^data[i],16777619);if(i%4===3)ink+=data[i];}
  return {signature:(hash>>>0).toString(16),ink};
 }
 function read(id,selector=null){
  const c=selector?document.querySelector(selector):document.getElementById(id);
  if(!c||c.hidden||c.tagName!=='CANVAS'||!c.width||!c.height)return null;
  const r=c.getBoundingClientRect(),source=signature(c,0,0,c.width,c.height);
  if(!world||!worldRect)return {source,presented:null};
  // Record a checksum of the corresponding shared-world crop. An owner
  // may repaint its source without actually publishing those new pixels.
  const x=Math.max(0,(r.left-worldRect.left)*world.width/worldRect.width),
    y=Math.max(0,(r.top-worldRect.top)*world.height/worldRect.height),
    w=Math.min(world.width-x,r.width*world.width/worldRect.width),
    h=Math.min(world.height-y,r.height*world.height/worldRect.height);
  return {source,presented:w>0&&h>0?signature(world,x,y,w,h):null};
 }
 const waterfall=document.querySelector('#layered-water-flow');
 return {t:performance.now(),scene:document.querySelector('#layered-stage')?.sceneV2Stats?.()??null,
  motionPref:matchMedia('(prefers-reduced-motion: reduce)').matches,
  treeFrame:document.querySelector('#layered-blossom-tree')?.dataset.swayFrame??null,
  waterfall:[...(waterfall?.children??[])].map(el=>({transform:getComputedStyle(el).transform,
   animation:el.getAnimations().map(a=>({state:a.playState,time:a.currentTime}))})),
  sources:{...Object.fromEntries(['layered-blossom-sway','layered-desk-monitor-ink','layered-pond-surface','layered-mountain-screen','layered-windmill'].map(id=>[id,read(id)])),
   kitchenIvy:read(null,'#arched-kitchen [data-kitchen-part="gateway-ivy"]'),
   kitchenSimmer:read(null,'#arched-kitchen [data-kitchen-part="simmer"]')}};
}"""

def travel(page,rect,seconds):
    points=[(.18,.72),(.44,.61),(.68,.54),(.83,.73),(.52,.76),(.23,.42),(.50,.54)]
    start=time.monotonic();i=0
    while (elapsed:=time.monotonic()-start)<seconds:
        v=elapsed/seconds*(len(points)-1);n=min(len(points)-2,int(v));f=v-n
        x=points[n][0]*(1-f)+points[n+1][0]*f;y=points[n][1]*(1-f)+points[n+1][1]*f
        page.mouse.move(rect['x']+rect['width']*x,rect['y']+rect['height']*y)
        i+=1;time.sleep(max(0,min(start+seconds,start+i/60)-time.monotonic()))
    return i

def diff(a,b):
    def changes(key,kind):
        x=a['sources'][key];y=b['sources'][key]
        if not x or not y or not x[kind] or not y[kind]:return None
        return x[kind]['signature']!=y[kind]['signature']
    return {key:{kind:changes(key,kind) for kind in ('source','presented')} for key in a['sources']}

def inspect(root,route,out,require_moving=False,require_kitchen=False):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    data={}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            context=browser.new_context(viewport={'width':1536,'height':791},device_scale_factor=2.5)
            page=context.new_page()
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            for label in ('cold','warm'):
                page.goto(f'http://127.0.0.1:{server.server_port}{route}',wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
                if '/try/' in route or 'batch=scene-v2-' in route:
                    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active",timeout=90000)
                page.wait_for_function("document.querySelector('#layered-blossom-tree')?.dataset.swayReady==='true' && document.querySelector('#layered-water-flow')?.dataset.ready==='true'",timeout=30000)
                rect=page.locator('#layered-stage').bounding_box()
                page.wait_for_timeout(2500)
                first=page.evaluate(SAMPLE);page.wait_for_timeout(2300);idle=page.evaluate(SAMPLE)
                issued=travel(page,rect,4);move=page.evaluate(SAMPLE)
                issued+=travel(page,rect,4);move2=page.evaluate(SAMPLE)
                page.wait_for_timeout(2500);resume=page.evaluate(SAMPLE)
                data[label]={'issued':issued,'samples':{'first':first,'idle':idle,'move':move,'move2':move2,'resume':resume},
                    'idle_diff':diff(first,idle),'moving_diff':diff(move,move2),'resume_diff':diff(move2,resume),'errors':errors[:]}
                out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(data,indent=2)+'\n')
                print(label,json.dumps({k:v for k,v in data[label].items() if k!='samples'}),flush=True)
            browser.close()
        if require_moving or require_kitchen:
            required=('layered-blossom-sway','layered-desk-monitor-ink','layered-pond-surface','layered-mountain-screen') if require_moving else ()
            if require_kitchen:required+=('kitchenIvy','kitchenSimmer')
            failures=[]
            for label,record in data.items():
                if record['errors']:failures.append((label,'page errors',record['errors']))
                for key in required:
                    if record['moving_diff'][key]!={'source':True,'presented':True}:
                        failures.append((label,key,record['moving_diff'][key]))
                last=record['samples']['move2'];first=record['samples']['move']
                if not last['scene'] or not last['scene']['active'] or last['scene']['failure']:
                    failures.append((label,'scene fallback',last['scene']))
                # Native cascade remains continuous while the shared world
                # publishes fewer frames. Both actual transforms must advance.
                if len(first['waterfall'])!=2 or len(last['waterfall'])!=2:
                    failures.append((label,'waterfall layers missing'))
                for a,b in zip(first['waterfall'],last['waterfall']):
                    if not a['animation'] or not b['animation'] or b['animation'][0]['time']<=a['animation'][0]['time']:
                        failures.append((label,'waterfall clock stalled'))
            if failures:raise AssertionError(failures)
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__':
    p=ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,required=True);p.add_argument('--route',default='/try/')
    p.add_argument('--output',type=Path,required=True);p.add_argument('--require-moving',action='store_true');p.add_argument('--require-kitchen',action='store_true');a=p.parse_args();inspect(a.root.resolve(),a.route,a.output,a.require_moving,a.require_kitchen)

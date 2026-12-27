"""Break startup into context, graph, atlas and priming submission costs."""
import json,argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--runs',type=int,default=3);a=p.parse_args();s=server_for(a.root.resolve());rows=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for i in range(a.runs):
   page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{s.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab',wait_until='domcontentloaded',timeout=120000);page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
   r=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()");r={'trial':i+1,'setupMs':r['setupMs'],'setupWallMs':r.get('setupWallMs',r['setupMs']),'setupPhases':r['setupPhases'],'prime':r.get('prime'),'gpuReadyAt':r['readyAt'],'atlasPixels':r['atlasPixels'],'active':r['active'],'errors':errors};rows.append(r);print(r,flush=True);assert r['active'] and not errors,r;page.close()
  b.close()
finally:s.shutdown();s.server_close();a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps({'artifact':artifact(a.root),'softwareGL':True,'rows':rows},indent=2))

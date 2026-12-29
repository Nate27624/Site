"""Actual nested route smoke: no root asset collisions and trusted pointer."""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
root,out=map(Path,sys.argv[1:3]);s=server_for(root);rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,d in [(1536,791,2.5),(709,775,2)]:
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=d);errors=[]
   q.on('pageerror',lambda e:errors.append(str(e)))
   q.on('response',lambda r:errors.append(str(r.status)+' '+r.url)if r.status>=400 and not r.url.endswith('favicon.ico')else None)
   q.goto(f'http://127.0.0.1:{s.server_port}/realm/');q.wait_for_url('**/realm/test/');q.wait_for_selector('canvas[data-ready]');q.wait_for_function('world.frames>3')
   before=q.evaluate('world.moves');q.mouse.move(w*.5,h*.55);q.wait_for_function('a=>world.moves>a',arg=before)
   state=q.evaluate("""()=>({canvases:document.querySelectorAll('canvas').length,pixels:world.pixels,frames:world.frames,cache:world.cachedPlates??null,resources:performance.getEntriesByType('resource').map(x=>new URL(x.name).pathname)})""")
   assert state['canvases']==1 and state['pixels']>0 and all(n.startswith('/realm/') or n=='/favicon.ico' for n in state['resources']),state
   assert state['cache'] and state['cache']['count']>0 and 0<state['cache']['pixels']<=state['cache']['maxPixels'],state
   assert not errors,errors
   rows.append({'viewport':[w,h,d],'state':state,'page':q.url});q.close()
  b.close()
finally:s.shutdown();s.server_close()
out.write_text(json.dumps(rows,indent=2)+'\n');print('Both exact nested preview viewports passed; only the browser default favicon can use root.')

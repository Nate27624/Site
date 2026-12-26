"""Local seeded adaptive trial selects context before any allocation; normal is untouched."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import os,json
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get("REALM_BUILD_DIR",Path(__file__).resolve().parents[1]))
revision=json.loads((ROOT/"build-info.json").read_text())["revision"] if (ROOT/"build-info.json").exists() else "development"
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for flag in ['', '&canvas2d=adaptive']:
   page=b.new_page(viewport={'width':1344,'height':756},device_scale_factor=1,reduced_motion='reduce')
   page.add_init_script("""(()=>{const key='realm.canvas2d.adaptive.v1';localStorage.setItem(key,JSON.stringify({version:1,key:'light:REVISION:5:3:4',phase:'trial',updated:Date.now(),bad:[],trial:[],baseline:{fps:12,p95:120}}));window.__adaptiveReads=0;const get=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k===key)window.__adaptiveReads++;return get.call(this,k);}})()""".replace('REVISION',revision))
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light{flag}')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
   observed=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {reads:window.__adaptiveReads,mode:s.dataset.adaptiveContextMode??null,phase:s.dataset.adaptiveContextPhase??null,stats:s.canvasContextStats?.()??null}}""")
   print(flag or 'normal',observed,flush=True)
   if flag:
    assert observed['reads']==1 and observed['mode']=='cpu' and observed['phase']=='trial',observed
    assert observed['stats']['mode']=='cpu' and observed['stats']['actual']==observed['stats']['total']>100,observed
   else:assert observed=={'reads':0,'mode':None,'phase':None,'stats':None},observed
   assert not errors,errors;page.close()
  b.close()
finally:server.shutdown();server.server_close()
print('Adaptive route makes local choice before context creation; normal route never touches adaptive storage.')

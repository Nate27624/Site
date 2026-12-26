"""A delayed dome asset must not settle invisible lighting and crown layers."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)));Thread(target=server.serve_forever,daemon=True).start()
ids=['dome-lights','dome-crown','dome-harness']
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  rasters={}
  for delayed in [False,True]:
   page=b.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
   requests=[];errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   if delayed:page.route('**/observatory-dome.webp*',lambda r:requests.append(r))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=detail',wait_until='domcontentloaded')
   if delayed:
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'",timeout=120000)
    assert requests,'Dome request was not intercepted'
    before=page.evaluate("""ids=>({dome:document.querySelector('#layered-dome').hidden,children:ids.map(id=>document.getElementById('layered-'+id).hidden),ready:document.querySelector('#layered-stage').dataset.scenePainted})""",ids)
    print('Delayed dome before release:',before,flush=True)
    assert before['dome'] and all(before['children']) and before.get('ready')!='true',before
    for request in requests:request.continue_()
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
   page.wait_for_function("""ids=>ids.every(id=>{const c=document.getElementById('layered-'+id);return !c.hidden && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>100)})""",arg=ids,timeout=20000)
   page.wait_for_timeout(200)
   rasters[delayed]=page.evaluate("ids=>ids.map(id=>document.getElementById('layered-'+id).toDataURL())",ids)
   page.evaluate("""()=>{const t=document.querySelector('#layered-dome-toggle');t.checked=false;t.dispatchEvent(new Event('input'));}""")
   page.wait_for_function("ids=>ids.every(id=>document.getElementById('layered-'+id).hidden)",arg=ids,timeout=5000)
   page.evaluate("""()=>{const t=document.querySelector('#layered-dome-toggle');t.checked=true;t.dispatchEvent(new Event('input'));}""")
   page.wait_for_function("ids=>ids.every(id=>!document.getElementById('layered-'+id).hidden)",arg=ids,timeout=5000)
   assert not errors,errors;page.close()
  assert rasters[False]==rasters[True],'Delayed load should preserve the same frozen authored rasters.'
  b.close()
finally:server.shutdown();server.server_close()
print('Delayed dome asset, attached lights/crown/harness, frozen pixels and hide/reveal all verified.')

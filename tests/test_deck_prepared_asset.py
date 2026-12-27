"""Prepared deck extension eliminates the fixed-source readback without changing its pixels."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
INIT='''(()=>{window.__deckReads=0;const get=CanvasRenderingContext2D.prototype.getImageData;
 CanvasRenderingContext2D.prototype.getImageData=function(...args){if(this.canvas.width===377&&this.canvas.height===20&&args[2]===377&&args[3]===20)window.__deckReads++;return get.apply(this,args)};
})()'''
try:
 with sync_playwright() as p:
  browser=p.chromium.launch()
  for profile in ('light','detail'):
   rows={}
   for mode in ('prepared','native','missing'):
    page=browser.new_page(viewport={'width':1280,'height':720});page.add_init_script(INIT);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    if mode=='missing':page.route('**/prepared-deck/deck-extension.png*',lambda r:r.abort())
    page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}'+('&perf=native' if mode=='native' else ''),wait_until='domcontentloaded',timeout=90000)
    page.wait_for_function("document.querySelector('#layered-deck-underside')?.dataset.deckPreparation && document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
    data=page.evaluate("""()=>{const c=document.querySelector('#layered-deck-underside');return {mode:c.dataset.deckPreparation,reads:window.__deckReads,pixels:c.toDataURL('image/png'),width:c.width,height:c.height}}""")
    rows[mode]=data;assert not errors,errors;page.close()
   assert rows['prepared']['mode']=='prepared-png' and rows['prepared']['reads']==0,[(k,v['mode'],v['reads']) for k,v in rows.items()]
   assert rows['native']['mode']=='native' and rows['native']['reads']>=1 and rows['missing']['mode']=='native-fallback' and rows['missing']['reads']>=1,[(k,v['mode'],v['reads']) for k,v in rows.items()]
   assert len({r['pixels'] for r in rows.values()})==1,profile
   print(profile,'exact deck canvas parity, no prepared readback, native and missing resource fallback verified',flush=True)
  browser.close()
finally:server.shutdown();server.server_close()

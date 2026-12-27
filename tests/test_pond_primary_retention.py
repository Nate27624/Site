"""The authored bank doesn't re-upload when only the koi/crest animate."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch();page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&pond=split',wait_until='domcontentloaded')
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
  page.evaluate("""async()=>{const {onVisualPaint}=await import('/src/engine/render/visual-paint-signal.js');const c=document.querySelector('#layered-spillway'),surface=document.querySelector('#layered-pond-surface');window.bankProof={raw:c.toDataURL(),primary:0,child:0};onVisualPaint(el=>{if(el===c)window.bankProof.primary++;if(el===surface)window.bankProof.child++;});}""")
  rect=page.locator('#layered-stage').bounding_box();page.mouse.click(rect['x']+298*rect['width']/1344,rect['y']+574*rect['height']/756)
  page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFeeding==='true'")
  page.wait_for_function('window.bankProof.child>=8',timeout=20000)
  assert page.evaluate("""()=>window.bankProof.primary===0&&document.querySelector('#layered-spillway').toDataURL()===window.bankProof.raw""")
  page.evaluate("document.querySelector('#layered-spillway').dispatchEvent(new Event('contextrestored'))")
  page.wait_for_function('window.bankProof.primary===1',timeout=20000)
  assert page.evaluate("""()=>document.querySelector('#layered-spillway').toDataURL()===window.bankProof.raw""")
  assert not errors,errors;counts=page.evaluate('({primary:window.bankProof.primary,child:window.bankProof.child})');print('Unchanged actual bank re-uploaded only after restoration; fish kept animating:',counts);browser.close()
finally:server.shutdown();server.server_close()

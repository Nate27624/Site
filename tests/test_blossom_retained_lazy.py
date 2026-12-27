"""Direct retained blossom only paints CPU alpha on demand or native fallback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('REALM_BLOSSOM_TEST_ROOT',Path(__file__).resolve().parents[1])).resolve()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab',wait_until='domcontentloaded',timeout=90000)
  page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true&&document.querySelector('#layered-blossom-tree')?.retainedSwayStats?.().directActive===true",timeout=90000)
  rect=page.locator('#layered-stage').bounding_box()
  def point(x,y):return rect['x']+rect['width']*x/1344,rect['y']+rect['height']*y/756
  def state():return page.evaluate("document.querySelector('#layered-blossom-tree').retainedSwayStats()")
  page.mouse.move(*point(1200,680));page.wait_for_timeout(300);before=state()
  page.wait_for_function("before=>document.querySelector('#layered-blossom-tree').retainedSwayStats().pose!==before.pose",arg=before,timeout=20000)
  page.wait_for_timeout(750);away=state();assert away['nativePaints']==before['nativePaints'] and away['pose']!=before['pose'],(before,away)
  page.mouse.move(*point(130,430));page.wait_for_function("n=>document.querySelector('#layered-blossom-tree').retainedSwayStats().nativePaints>n",arg=away['nativePaints'],timeout=20000)
  near=state();assert near['paintedStep']==near['pose'],near
  page.mouse.move(*point(1200,680));page.wait_for_timeout(400);parked=state();page.wait_for_function("p=>document.querySelector('#layered-blossom-tree').retainedSwayStats().pose!==p",arg=parked['pose'],timeout=20000);stale=state();assert stale['nativePaints']==parked['nativePaints'],(parked,stale)
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=30000)
  after=state();assert not after['directActive'] and after['paintedStep']==after['pose'] and after['nativePaints']>stale['nativePaints'],(stale,after)
  assert page.locator('#layered-blossom-sway').get_attribute('data-scene-v2-source') is None and not errors,errors
  print('Tree motion retained:',{'away':away,'near':near,'stale':stale,'fallback':after});browser.close()
finally:server.shutdown();server.server_close()

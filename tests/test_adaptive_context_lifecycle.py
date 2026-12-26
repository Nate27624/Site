"""Trusted-event observer lifecycle under controlled rAF cadence.

This is a policy fixture, not a physical-device performance benchmark.
The real scene and context acquisition have independent staged tests.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)));Thread(target=server.serve_forever,daemon=True).start()
HTML="""<!doctype html><html data-scene-render="light" data-realm-build="fixture-v1">
<body style="margin:0"><div id="layered-stage" style="width:650px;height:400px;background:#def">
<input id="layered-motion-toggle" type="checkbox" checked></div>
<script type="module">
 import {selectAdaptiveContext,installAdaptiveObserver} from '/src/engine/render/adaptive-context.js';
 const gap=Number(new URLSearchParams(location.search).get('gap'));
 requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),gap);
 cancelAnimationFrame=id=>clearTimeout(id);
 const stage=document.getElementById('layered-stage'),selection=selectAdaptiveContext();
 stage.dataset.scenePainted='true';stage.dataset.kitchenPresentation='settled';
 installAdaptiveObserver(stage,selection);
 window.fixtureReady=true;
</script></body></html>"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  page=b.new_page(viewport={'width':800,'height':600},device_scale_factor=1,reduced_motion='no-preference')
  page.route('**/adaptive-fixture.html*',lambda r:r.fulfill(body=HTML,content_type='text/html'))
  errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
  url=f'http://127.0.0.1:{server.server_port}/adaptive-fixture.html'
  def enter(gap,expected):
   page.goto(url+f'?gap={gap}')
   page.wait_for_function("window.fixtureReady===true")
   state=page.evaluate("""()=>({current:document.querySelector('#layered-stage').dataset.adaptiveContextMode,phase:document.querySelector('#layered-stage').dataset.adaptiveContextPhase})""")
   assert state['current']==expected,(gap,state)
   return state
  def state():
   return page.evaluate("JSON.parse(localStorage.getItem('realm.canvas2d.adaptive.v1')||'null')")
  def move_until(phase,timeout=12000):
   for i in range(timeout//85):
    # Real browser input produces isTrusted mouse events, unlike dispatchEvent.
    page.mouse.move(100+(i%7)*35,110+(i%5)*26)
    page.wait_for_timeout(85)
    s=state()
    if s and s['phase']==phase:return s
   raise AssertionError((phase,state()))
  enter(105,'native')
  # Untrusted events must not start a persisted sample.
  page.evaluate("""()=>{const s=document.querySelector('#layered-stage');for(let i=0;i<30;i++)s.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,clientX:150+i,clientY:200}));}""")
  assert state() is None
  # Readiness gate: real movement before scene painted never records.
  page.evaluate("document.querySelector('#layered-stage').dataset.scenePainted='false'")
  page.mouse.move(180,180);page.wait_for_timeout(180)
  page.mouse.move(240,180);assert state() is None
  page.evaluate("document.querySelector('#layered-stage').dataset.scenePainted='true'")
  trial=move_until('trial')
  assert trial['baseline']['fps']<22 and trial['baseline']['p95']>=85,trial
  assert page.locator('#layered-stage').get_attribute('data-adaptive-context-mode')=='native'
  assert page.locator('#layered-stage').get_attribute('data-adaptive-context-next')=='cpu'
  print('Severe native windows schedule next-visit trial:',trial['baseline'],flush=True)
  enter(34,'cpu')
  accepted=move_until('accepted')
  assert page.locator('#layered-stage').get_attribute('data-adaptive-context-mode')=='cpu'
  print('Improved matched trial accepted:',accepted['phase'],flush=True)
  enter(105,'cpu')
  reverted=move_until('cooldown')
  assert page.locator('#layered-stage').get_attribute('data-adaptive-context-next')=='native'
  assert page.locator('#layered-stage').get_attribute('data-adaptive-context-mode')=='cpu'
  enter(34,'native')
  assert page.locator('#layered-stage').get_attribute('data-adaptive-context-phase')=='cooldown'
  assert all(u.startswith(f'http://127.0.0.1:{server.server_port}/') for u in requests),requests
  assert not errors,errors
  print('Regression reverts only on next navigation; cooldown and no remote activity verified.',flush=True)
  page.close();b.close()
finally:server.shutdown();server.server_close()

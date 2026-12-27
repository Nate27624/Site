"""Hosted particles render as retained nodes; native fallback restores current vector pose."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('REALM_PETALS_TEST_ROOT',Path(__file__).resolve().parents[1])).resolve()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab',wait_until='domcontentloaded',timeout=90000)
  page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
  page.evaluate("""()=>{const stage=document.querySelector('#layered-stage');window.petals=[...stage.children].find(c=>c.tagName==='CANVAS'&&!c.id&&c.width===260&&c.height===241&&c.retainedMotionStats);}""")
  page.wait_for_function("window.petals?.retainedMotionStats()?.active===true",timeout=20000)
  before=page.evaluate('petals.retainedMotionStats()')
  page.wait_for_function('n=>petals.retainedMotionStats().directFrames>=n+4',arg=before['directFrames'],timeout=20000)
  during=page.evaluate('petals.retainedMotionStats()');assert during['nativeFrames']==before['nativeFrames'],(before,during)
  # Current native content is still the last setup frame until fallback. The
  # restoration callback must publish the current original CPU vector pose.
  page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=30000)
  after=page.evaluate("""()=>{const p=petals.retainedMotionStats(),c=document.createElement('canvas');c.width=260;c.height=241;const g=c.getContext('2d'),{time:t,age:a}=p,PI=Math.PI;
   for(let i=0;i<20;i++){if(i>7&&a>3)break;const f=i>7?Math.min(1,a/2.6):((t*.11+i*.62)%1);g.globalAlpha=Math.sin(f*PI);g.save();g.translate(25+i*31%190+18*Math.sin(i+5*f),54+i%3*13+f*149);g.rotate(t+i);g.fillStyle='#ffd4ec';g.beginPath();g.ellipse(0,0,3,1.5,0,0,2*PI);g.fill();g.restore();}
   const A=c.getContext('2d').getImageData(0,0,260,241).data,B=petals.getContext('2d').getImageData(0,0,260,241).data;let diff=0;for(let i=0;i<A.length;i++){const k=i|3;diff+=i===k?Math.abs(A[i]-B[i]):Math.abs(A[i]*A[k]-B[i]*B[k])/255;}return {stats:p,mean:diff/A.length,hidden:petals.hasAttribute('data-scene-v2-source')};}""")
  assert after['stats']['active'] is False and after['stats']['nativeFrames']>during['nativeFrames'] and after['mean']<.01 and not after['hidden'] and not errors,(before,during,after,errors)
  print('Direct petals stay animated without native paints; exact current vector pose restored:',{'before':before,'during':during,'after':after});browser.close()
finally:server.shutdown();server.server_close()

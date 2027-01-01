from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading,sys,json,time
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=sys.argv[1],**kw)
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),H)
threading.Thread(target=s.serve_forever,daemon=True).start()
from pathlib import Path
from PIL import Image,ImageChops
import io
out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
clock="""let queue=new Map(),id=0,t=0;
window.requestAnimationFrame=f=>{queue.set(++id,f);return id};window.cancelAnimationFrame=i=>queue.delete(i);
window.step=(dt=50)=>{t+=dt;const q=[...queue.values()];queue.clear();for(const f of q)f(t)};
window.clicked=0;addEventListener('click',e=>{if(e.isTrusted)clicked++},true);
Date.now=()=>1800000000000;Math.random=()=>.41;"""
snapshot="""()=>{const [s,b]=frogStats(),f=frogFrame;return {frog:f.state.animals.frog,at:f.state.time,clicks:clicked,actions:s.hitActions,uploads:b.uploads,pages:b.pages,frames:b.frames,target:b.frog,error:window.__NATIVE_ERROR,flight:f.slots['effect:frog-flight'].commands.length,splash:f.slots['effect:frog-splash'].commands.length}}"""
def test(b,arm,still=False):
 p=b.new_page(viewport={'width':1000,'height':700},reduced_motion='reduce' if still else 'no-preference')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script(clock)
 p.goto(f'http://127.0.0.1:{s.server_port}/test/{arm}.html')
 for _ in range(400):
  if p.evaluate('window.__NATIVE_READY||window.__NATIVE_ERROR'):break
  p.evaluate('step()');p.wait_for_timeout(60)
 assert p.evaluate('window.__NATIVE_READY'),p.evaluate('window.__NATIVE_ERROR')
 if arm=='background':p.add_script_tag(url='./paint.js')
 v=p.evaluate('frogStats()[0].viewAuthority.committed')
 u=v['unit'];x=lambda a:v['left']+a*u;y=lambda a:v['top']+a*u
 clip=dict(x=int(x(349))-2,y=int(y(526))-2,width=int(110*u)+5,height=int(85*u)+5)
 log=[]
 def capture(tag):
  a=p.evaluate(snapshot);print(arm,tag,a,flush=True);log.append(a)
  assert a['uploads']==57 and a['pages']==2 and not a['error'] and not errors,a
  target=a["target"];assert target["cpuPixelUploads"]==target["cpuReadbacks"]==0
  assert target["residentPixels"]==(37400 if a["flight"] or a["splash"] else 0)
  assert target["allocations"]<=1 and target["targetCount"]<=1
  assert p.locator("canvas").count()==1
  p.screenshot(path=out/f'{arm}-{tag}.png',clip=clip)
  if arm=='background' and a['frog']['active']:
   p.evaluate('legacyPlane()');p.screenshot(path=out/f'original-{tag}.png',clip=clip)
   p.evaluate('document.querySelector("#original").remove()')
  return a
 assert capture('still-start' if still else 'start')['frog']['state']=='perched'
 p.mouse.click(x(433),y(593));p.mouse.move(x(560),y(480))
 for _ in range(3):
  p.evaluate('step()')
  if p.evaluate('frogFrame.state.animals.frog.state!=="perched"'):break
 a=capture('still' if still else 'first')
 assert a['clicks']==1 and a['actions']==1
 if not still:
  assert a['frog']['active']
  for label,target in [('air',.35),('dive',.70),('splash',.85),('late',1.10),('end',1.28)]:
   for _ in range(32):
    a=p.evaluate(snapshot)
    if not a['frog']['active'] or a['frog']['phase']>=target-1e-7:break
    p.evaluate('step()')
   a=capture(label)
   if arm=='frog' and label=='air':assert a['flight'] and not a['splash']
   if arm=='frog' and label in ('splash','late'):assert a['splash'] and not a['flight']
 assert a['frog']==dict(state='water',active=False,phase=None)
 p.mouse.click(x(433),y(593));p.mouse.move(x(560),y(480))
 p.evaluate('step();step();step()')
 a=capture('still-repeat' if still else 'repeat')
 assert a['clicks']==2 and not a['frog']['active'] and a['frog']['state']=='water'
 (out/(arm+str(still)+'.json')).write_text(json.dumps(log,indent=2))
 p.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 if '--background-only' not in sys.argv:test(b,'frog')
 if '--background-only' not in sys.argv:test(b,'frog',True)
 test(b,'background')
 b.close()
def diff(a,b):
 d=ImageChops.difference(a,b)
 return dict(changed=sum(any(c) for c in d.getdata()),peak=max(x[1] for x in d.getextrema()),over5=sum(max(c)>5 for c in d.getdata()),bounds=d.getbbox())
def shot(name):return Image.open(out/(name+'.png')).convert('RGB')
rows={}
for t in ['start','first','air','dive','splash','late','end','repeat']:
 a=shot('frog-'+t);bg=shot('background-'+t)
 orig=shot('original-'+t) if t not in ('start','end','repeat') else bg
 rows[t]=dict(vector=diff(a,bg),original=diff(orig,bg),residual=diff(a,orig))
 print(t,rows[t])
(out/'pixels.json').write_text(json.dumps(rows,indent=2))
for t in ['air','dive','splash','late']:assert rows[t]['vector']['changed']>0
for t in ['start','end','repeat']:assert rows[t]['vector']['changed']==0
if '--exact' in sys.argv:assert all(r['residual']['peak']==0 for r in rows.values()),"Raster parity held"

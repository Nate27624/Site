"""GPU batch integration: original layer ownership, pixels and context fallback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import os
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch();high=os.environ.get('REALM_GPU_HIGH_DPI')=='1'
        page=browser.new_page(viewport={'width':1536,'height':791} if high else {'width':1366,'height':768},device_scale_factor=2.5 if high else 1)
        if os.environ.get('REALM_TEST_NO_WEBGL')=='1':
            page.add_init_script("""(()=>{const original=HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext=function(kind,...args){return ['webgl','webgl2','experimental-webgl'].includes(kind)?null:original.call(this,kind,...args);};})()""")
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        mode=os.environ.get('REALM_GPU_BATCH_MODE','gpu-screen');assert mode in ('gpu-screen','gpu-snap')
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&batch={mode}',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        supported=page.evaluate("""()=>{const c=document.createElement('canvas'),gl=c.getContext('webgl2');if(!gl)return false;gl.getExtension('WEBGL_lose_context')?.loseContext();return true;}""")
        page.wait_for_function("document.querySelector('#layered-stage').liveBatchStats?.().planned===true",timeout=120000)
        result=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');
          return {stats:s.liveBatchStats(),groups:[...s.querySelectorAll('canvas[data-gpu-batch]')].map(group=>{
            const ids=group.dataset.members.split(' '),members=ids.map(id=>document.getElementById('layered-'+id));
            const c=document.createElement('canvas'),a=document.createElement('canvas');c.width=a.width=group.width;c.height=a.height=group.height;
            const g=c.getContext('2d'),[sx,sy]=group.dataset.screenOrigin.split(' ').map(Number),d=Number(group.dataset.screenDensity);
            for(const el of members){const r=el.getBoundingClientRect(),style=getComputedStyle(el);g.imageSmoothingEnabled=!['pixelated','crisp-edges'].includes(style.imageRendering);
              const x=group.dataset.gpuSnap?Math.round(r.left*d):r.left*d,y=group.dataset.gpuSnap?Math.round(r.top*d):r.top*d;
              const w=group.dataset.gpuSnap?Math.round(r.right*d)-x:r.width*d,h=group.dataset.gpuSnap?Math.round(r.bottom*d)-y:r.height*d;
              g.drawImage(el,x-sx,y-sy,w,h);}
            const ac=a.getContext('2d');ac.drawImage(group,0,0);const x=g.getImageData(0,0,c.width,c.height).data,y=ac.getImageData(0,0,a.width,a.height).data;
            let error=0,big=0;for(let i=0;i<x.length;i+=4){let worst=Math.abs(x[i+3]-y[i+3]);for(let k=0;k<3;k++)worst=Math.max(worst,Math.abs(x[i+k]*x[i+3]/255-y[i+k]*y[i+3]/255));error+=worst;if(worst>10)big++;}
            return {ids,mean:error/(x.length/4),fraction:big/(x.length/4),sources:members.every(el=>!el.hidden&&getComputedStyle(el).visibility==='hidden'),stack:getComputedStyle(members[0]).zIndex===getComputedStyle(group).zIndex};
          })};}""")
        print('GPU groups',supported,result,flush=True)
        if supported:
            assert result['stats']['members']>=2 and result['groups'],result
            assert all(g['sources'] and g['stack'] and g['mean']<1.2 and g['fraction']<.02 for g in result['groups']),result
            assert all('lab-core' not in g['ids'] and 'lounge-beanbag' not in g['ids'] and 'pond-frog' not in g['ids'] for g in result['groups'])
            page.wait_for_function("n=>document.querySelector('#layered-stage').liveBatchStats().paints>n+3",arg=result['stats']['paints'],timeout=60000)
            # Lose a group context deliberately. All original members must
            # immediately return; no partial black or transparent batch.
            first=result['groups'][0]['ids'][0]
            page.evaluate("document.querySelector('canvas[data-gpu-batch]').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
            page.wait_for_function("document.querySelector('#layered-stage').dataset.liveBatchMembers==='0'")
            assert page.evaluate("id=>getComputedStyle(document.getElementById('layered-'+id)).visibility==='visible'",first)
        else:assert not result['groups'] and result['stats']['members']==0,result
        assert not errors,errors;browser.close()
finally:
    server.shutdown();server.server_close()
print('GPU presentation preserves independent source layers, updates, and restores originals when unavailable or lost.')

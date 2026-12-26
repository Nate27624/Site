"""Reproduce the exact legacy orbit-depth assertion on two real-art roots."""
import argparse,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def probe(browser,root):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        page=browser.new_page(viewport={'width':1200,'height':900})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?scene=legacy',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#scene')?.dataset.engineLayers==='modular' && document.querySelector('#scene').dataset.depthRefined==='true'",timeout=120000)
        data=page.evaluate("""()=>{
          const element=document.getElementById('orbit'),original=element.parentElement;
          function at(x,y){
           const r=depthActor(element,x/mapWidth*100,y/mapHeight*100),layer=element.parentElement;
           return {active:r.active.map(o=>o.name),anchor:[r.x,r.y,r.contactY],size:[r.width,r.height],
            parentUnchanged:original===layer,occluders:layer.dataset.occluders,
            maskPending:layer.dataset.maskPending,hasMask:layer.style.maskImage.includes('data:image/png'),
            scene:[scene.clientWidth,scene.clientHeight],renderDepth:r.renderDepth,actorZ:Number(layer.style.zIndex),
            authoredSofa:worldObjectParts.has('sofa'),sofaLayers:(worldObjectParts.get('sofa')||[]).filter(c=>!c.hidden).map(c=>Number(c.style.zIndex))};
          }
          const behind=at(230,270),front=at(300,290);
          depthActor(element,...points.lounge);
          return {behind,front};
        }""")
        page.close()
        return {'result':data,'errors':errors}
    finally:server.shutdown();server.server_close()
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--before',type=Path,required=True);p.add_argument('--after',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
    a=p.parse_args()
    with sync_playwright() as sp:
        browser=sp.chromium.launch();result={'baseline':probe(browser,a.before.resolve()),'candidate':probe(browser,a.after.resolve())};browser.close()
    a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))

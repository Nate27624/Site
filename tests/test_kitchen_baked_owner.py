"""The optional owner-map shortcut must preserve every original kitchen pixel."""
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
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page()
        page.route('**/kitchen-check.html',lambda route:route.fulfill(body='<!doctype html><title>Baked kitchen verification</title>',content_type='text/html'))
        page.goto(f'http://127.0.0.1:{server.server_port}/kitchen-check.html')
        result=page.evaluate("""async()=>{
          const {createKitchen}=await import('/src/rooms/kitchen/kitchen-sprites.js');
          const material={outline:'#4c292e',face:'#824531',glint:'#dd9a76'};
          const start=performance.now(),native=await createKitchen({railMaterial:material}),mid=performance.now(),
              baked=await createKitchen({railMaterial:material,bakedOwner:true}),end=performance.now();
          const changed=[];
          const metadata=({sprite,...p})=>JSON.stringify(p);
          for(let i=0;i<native.parts.length;i++){
            const a=native.parts[i],b=baked.parts[i];
            if(metadata(a)!==metadata(b)||a.sprite.toDataURL()!==b.sprite.toDataURL())changed.push(a.id);
          }
          let hitChanges=0;
          for(let y=0;y<730;y++)for(let x=0;x<900;x++)
            if(native.hit(x,y)?.id!==baked.hit(x,y)?.id)hitChanges++;
          const r={native:native.preparation,baked:baked.preparation,parts:native.parts.length,
            changed,hitChanges,base:native.base.toDataURL()===baked.base.toDataURL(),
            room:native.room.toDataURL()===baked.room.toDataURL(),
            nativeMs:mid-start,bakedMs:end-mid};
          return r;
        }""")
        assert result['native']=='native' and result['baked']=='baked-owner',result
        assert result['parts']==128 and result['changed']==[] and result['hitChanges']==0,result
        assert result['base'] and result['room'],result
        print(result,flush=True)
        # Missing/corrupt cache must render the authored native rig instead.
        page.close()
        page=browser.new_page()
        page.route('**/kitchen-check.html',lambda route:route.fulfill(body='<!doctype html><title>Missing kitchen cache</title>',content_type='text/html'))
        page.route('**/assets/layered/kitchen-rig-owner.png*',lambda route:route.abort())
        page.goto(f'http://127.0.0.1:{server.server_port}/kitchen-check.html')
        fallback=page.evaluate("""async()=>{const {createKitchen}=await import('/src/rooms/kitchen/kitchen-sprites.js');const rig=await createKitchen({bakedOwner:true});return [rig.preparation,rig.parts.length]}""")
        assert fallback==['native',128],fallback
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Baked owner map is pixel-identical, preserves all hits, and falls back to native extraction.')

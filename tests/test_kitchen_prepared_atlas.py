"""The pre-extracted rig must preserve every authored sprite, metadata and hit."""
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
        page.route('**/kitchen-check.html',lambda route:route.fulfill(body='<!doctype html><title>Prepared rig verification</title>',content_type='text/html'))
        page.goto(f'http://127.0.0.1:{server.server_port}/kitchen-check.html')
        result=page.evaluate("""async()=>{
          const {createKitchen}=await import('/src/rooms/kitchen/kitchen-sprites.js');
          const material={outline:'#4c292e',face:'#824531',glint:'#dd9a76'};
          const start=performance.now(),native=await createKitchen({railMaterial:material}),mid=performance.now(),
              prepared=await createKitchen({railMaterial:material,prepared:true}),end=performance.now();
          const changed=[];
          const metadata=({sprite,...p})=>JSON.stringify(p);
          for(let i=0;i<native.parts.length;i++){
            const a=native.parts[i],b=prepared.parts[i];
            if(metadata(a)!==metadata(b)||a.sprite.toDataURL()!==b.sprite.toDataURL())changed.push(a.id);
          }
          let hitChanges=0;
          for(let y=0;y<730;y++)for(let x=0;x<900;x++)
            if(native.hit(x,y)?.id!==prepared.hit(x,y)?.id)hitChanges++;
          const a=document.createElement('canvas'),b=document.createElement('canvas');a.width=b.width=900;a.height=b.height=730;
          native.render(a);prepared.render(b);
          return {native:native.preparation,prepared:prepared.preparation,parts:native.parts.length,
            changed,hitChanges,base:native.base.toDataURL()===prepared.base.toDataURL(),
            room:native.room.toDataURL()===prepared.room.toDataURL(),render:a.toDataURL()===b.toDataURL(),
            nativeMs:mid-start,preparedMs:end-mid};
        }""")
        print(result,flush=True)
        assert result['native']=='native' and result['prepared']=='prepared-atlas',result
        assert result['parts']==128 and not result['changed'] and not result['hitChanges'] and result['base'] and result['room'] and result['render'],result
        page.close()
        for label in ('missing-atlas','missing-owner','material-mismatch'):
            page=browser.new_page()
            page.route('**/kitchen-check.html',lambda route:route.fulfill(body='<!doctype html><title>Fallback check</title>',content_type='text/html'))
            if label=='missing-atlas':page.route('**/assets/layered/kitchen-rig-atlas.png*',lambda route:route.abort())
            if label=='missing-owner':page.route('**/assets/layered/kitchen-rig-owner.png*',lambda route:route.abort())
            page.goto(f'http://127.0.0.1:{server.server_port}/kitchen-check.html')
            alternative=page.evaluate("""async label=>{
                const {createKitchen}=await import('/src/rooms/kitchen/kitchen-sprites.js');
                const rig=await createKitchen({railMaterial:{outline:'#4c292e',face:'#824531',glint:label==='material-mismatch'?'#ffffff':'#dd9a76'},prepared:true});
                return [rig.preparation,rig.parts.length];
            }""",label)
            assert alternative==['native' if label=='missing-owner' else 'baked-owner',128],(label,alternative)
            page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Prepared rig is pixel-identical, preserves every metadata/hit coordinate, and falls back safely.')

"""Prepared kitchen image pack preserves source art and avoids runtime encodes."""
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
        base=f'http://127.0.0.1:{server.server_port}/'
        fixture=browser.new_page()
        fixture.route('**/pack-check.html',lambda route:route.fulfill(body='<!doctype html><title>Native pack parity</title>',content_type='text/html'))
        fixture.goto(base+'pack-check.html')
        result=fixture.evaluate("""async()=>{
          const {createKitchen}=await import('/src/rooms/kitchen/kitchen-sprites.js');
          const {loadKitchenPresentationPack}=await import('/src/rooms/kitchen/kitchen-prepared-presentation.js');
          const rig=await createKitchen({railMaterial:{outline:'#4c292e',face:'#824531',glint:'#dd9a76'},prepared:true});
          const pack=await loadKitchenPresentationPack(rig.parts),changed=[],ids=[];
          for(const p of rig.parts){
            const blob=pack?.blobFor(p);if(!blob)continue;ids.push(p.id);
            const image=new Image(),url=URL.createObjectURL(blob);image.src=url;
            try{await image.decode();const c=document.createElement('canvas');c.width=p.w;c.height=p.h;
              c.getContext('2d').drawImage(image,0,0);
              if(image.naturalWidth!==p.w||image.naturalHeight!==p.h||c.toDataURL()!==p.sprite.toDataURL())changed.push(p.id);
            }finally{URL.revokeObjectURL(url);}
          }
          const expected=rig.parts.filter(p=>!['Kitchen','Balcony','Chef','Counter','Cooking'].includes(p.group)&&
            !['window','window-glass','awning-support','striped-awning','right-ivy'].includes(p.id)).map(p=>p.id);
          return {source:rig.preparation,size:pack?.size??0,ids,expected,changed};
        }""")
        print('Native decoded pack parity',result,flush=True)
        assert result['source']=='prepared-atlas' and result['size']>=30 and not result['changed'],result
        assert result['ids']==result['expected'] and 'right-ivy' not in result['ids'],result
        fixture.route('**/kitchen-present.pack*',lambda route:route.abort())
        assert fixture.evaluate("""async()=>{
          const {loadKitchenPresentationPack}=await import('/src/rooms/kitchen/kitchen-prepared-presentation.js');
          return await loadKitchenPresentationPack([])===null;
        }"""),'Missing pack must leave native fallback available'
        fixture.close()

        page=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'?view=full&render=light',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
        page.wait_for_function("document.querySelector('#layered-stage').dataset.kitchenPresentation==='settled'",timeout=120000)
        result=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),p=s.kitchenPresentationProgress;
          return {source:s.dataset.kitchenPresentationSource,prep:s.dataset.kitchenPreparation,progress:p,
            presentMs:performance.getEntriesByName('realm-kitchen-presented')[0].startTime,
            sceneMs:performance.getEntriesByName('realm-scene-painted')[0].startTime,
            ivy:document.querySelector('[data-kitchen-part="right-ivy"]') instanceof HTMLImageElement};}""")
        print('Default presentation',result,flush=True)
        assert result['source']=='prepared-png-pack' and result['prep']=='prepared-atlas',result
        assert result['progress']['converted']+result['progress']['skipped']==result['progress']['total'],result
        assert result['progress']['packed']>=30 and result['progress']['encoded']>=1 and result['ivy'],result
        assert result['presentMs']>=result['sceneMs'] and not errors,(result,errors)
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Prepared PNG presentation keeps exact native pixels, guarded fallback, and converted edited ivy.')

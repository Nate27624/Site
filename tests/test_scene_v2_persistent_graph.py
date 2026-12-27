"""The staged 2D scene keeps one source graph across late sources and resize."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

root=Path(os.environ.get('REALM_BUILD_DIR',Path(__file__).resolve().parents[1])).resolve()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("""(()=>{window.fallbacks=[];new MutationObserver(()=>{
         const s=document.querySelector('#layered-stage');
         if(s?.dataset.sceneV2==='active')window.hasActive=true;
         if(window.hasActive&&s?.dataset.sceneV2==='native-fallback')window.fallbacks.push(performance.now());
        }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-scene-v2']});})()""")
        route='/try/' if (root/'build-info.json').exists() else '/?view=full&render=light&kitchenPresent=direct&kitchenMasonry=baked&input=frame&batch=scene-v2-full-responsive-2d'
        page.goto(f'http://127.0.0.1:{server.server_port}{route}')
        page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active",timeout=90000)
        stats=lambda:page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()")
        before=stats()
        assert before['graphPrepares']==1,before
        page.evaluate("""()=>{const stage=document.querySelector('#layered-stage');
         const c=document.createElement('canvas');c.id='graph-fixture';c.width=c.height=32;
         Object.assign(c.style,{position:'absolute',left:'40%',top:'35%',width:'32px',height:'32px',zIndex:'1199'});
         c.getContext('2d').fillStyle='#ff0000';c.getContext('2d').fillRect(0,0,32,32);
         stage.append(c);window.pixel=()=>{
          const w=document.querySelector('#realm-v2-scene'),v=w.getBoundingClientRect(),r=c.getBoundingClientRect();
          const x=Math.floor((r.x+r.width/2-v.x)*w.width/v.width),y=Math.floor((r.y+r.height/2-v.y)*w.height/v.height);
          return [...w.getContext('2d').getImageData(x,y,1,1).data];
         };}""")
        page.wait_for_function("window.pixel()[0]>248&&window.pixel()[1]<8&&window.pixel()[2]<8",timeout=5000)
        assert page.locator('#graph-fixture').get_attribute('data-scene-v2-source') is not None
        # Observe mask changes and the world pixel atomically.
        page.evaluate("""()=>{const c=document.querySelector('#graph-fixture');
           window.maskEvents=[];new MutationObserver(()=>window.maskEvents.push({
            masked:c.hasAttribute('data-scene-v2-source'),pixel:window.pixel()
           })).observe(c,{attributes:true,attributeFilter:['data-scene-v2-source']});
           c.style.zIndex='1220';
        }""")
        page.wait_for_function("window.maskEvents.length>=1")
        leaving=page.evaluate("window.maskEvents.at(-1)")
        assert not leaving['masked'] and not (leaving['pixel'][0]>248 and leaving['pixel'][1]<8 and leaving['pixel'][2]<8),leaving
        page.evaluate("document.querySelector('#graph-fixture').style.zIndex='1199'")
        page.wait_for_function("window.maskEvents.length>=2")
        returning=page.evaluate("window.maskEvents.at(-1)")
        assert returning['masked'] and returning['pixel'][0]>248 and returning['pixel'][1]<8 and returning['pixel'][2]<8,returning
        page.evaluate("""()=>{const c=document.querySelector('#graph-fixture');c.style.left='45%';
          c.getContext('2d').fillStyle='#0044ff';c.getContext('2d').fillRect(0,0,32,32);}""")
        page.wait_for_function("window.pixel()[0]<8&&window.pixel()[2]>248",timeout=5000)
        page.evaluate("document.querySelector('#graph-fixture').remove()")
        page.wait_for_function("document.querySelector('#layered-stage').sceneV2Stats().sourceCount===%d"%before['sourceCount'],timeout=5000)
        assert stats()['graphPrepares']==before['graphPrepares']
        # A late canvas may enter the graph before its first allocation.
        page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.createElement('canvas');
          c.id='graph-zero';c.width=c.height=0;
          Object.assign(c.style,{position:'absolute',left:'40%',top:'35%',width:'32px',height:'32px',zIndex:'1199'});
          s.append(c);
        }""")
        page.wait_for_function("document.querySelector('#graph-zero').hasAttribute('data-scene-v2-source')")
        page.evaluate("""()=>{const c=document.querySelector('#graph-zero');c.width=c.height=32;
          c.getContext('2d').fillStyle='#11ff22';c.getContext('2d').fillRect(0,0,32,32);
          window.zeroPixel=()=>{const w=document.querySelector('#realm-v2-scene'),v=w.getBoundingClientRect(),r=c.getBoundingClientRect();
           return [...w.getContext('2d').getImageData(Math.floor((r.x+r.width/2-v.x)*w.width/v.width),Math.floor((r.y+r.height/2-v.y)*w.height/v.height),1,1).data]};
        }""")
        page.wait_for_function("window.zeroPixel()[1]>248&&window.zeroPixel()[0]<24&&window.zeroPixel()[2]<42")
        page.evaluate("document.querySelector('#graph-zero').remove()")
        for w,h in [(768,1024),(390,844),(1600,750),(1536,791)]:
            page.set_viewport_size({'width':w,'height':h})
            page.wait_for_timeout(250)
            page.wait_for_function("document.querySelector('#layered-stage').sceneV2Stats().active")
            canvas=page.locator('#realm-v2-scene').bounding_box()
            assert abs(canvas['width']-w)<1 and abs(canvas['height']-h)<1,canvas
            size=stats()
            assert size['internalWidth']<=min(800,w),size
            assert size['internalWidth']*size['internalHeight']<=360000,size
            assert abs(size['internalHeight']-size['internalWidth']*h/w)<=1,size
        after=stats()
        assert after['graphPrepares']==1 and after['graphResizes']>=4,after
        assert page.evaluate('window.fallbacks')==[],page.evaluate('window.fallbacks')
        assert not errors,errors
        print('Persistent graph survived source add/move/remove + four resizes; preparations:', before['graphPrepares'], 'updates:', after['registry'],'resizes:',after['graphResizes'])
        browser.close()
finally:
    server.shutdown();server.server_close()

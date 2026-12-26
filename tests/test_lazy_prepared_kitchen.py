"""Lazy prepared retired legacy parts preserve source art, metadata and reveal."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  b=p.chromium.launch();page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/kitchen-check.html',lambda r:r.fulfill(body='<!doctype html><title>Lazy source check</title>',content_type='text/html'))
  page.goto(f'http://127.0.0.1:{server.server_port}/kitchen-check.html')
  data=page.evaluate("""async()=>{
    const {createKitchen}=await import('/src/rooms/kitchen/kitchen-sprites.js');
    const {isRetiredKitchenPart}=await import('/src/rooms/kitchen/kitchen-retirement.js');
    const railMaterial={outline:'#4c292e',face:'#824531',glint:'#dd9a76'};
    const normal=await createKitchen({railMaterial,prepared:true});
    const lazy=await createKitchen({railMaterial,prepared:true,deferRetired:true});
    const first=lazy.deferredStats(),visible=lazy.parts.filter(p=>p.visible);
    const differences=[];
    for(const p of visible){
      const q=normal.byId.get(p.id);if(p.sprite.toDataURL()!==q.sprite.toDataURL())differences.push(p.id);
    }
    for(const p of normal.parts)if(isRetiredKitchenPart(p))p.visible=false;
    const a=document.createElement('canvas'),b=document.createElement('canvas');a.width=b.width=900;a.height=b.height=730;
    normal.render(a);lazy.render(b);const visibleSame=a.toDataURL()===b.toDataURL();
    const one=lazy.parts.find(p=>!p.visible),normalOne=normal.byId.get(one.id);
    const canvas=one.sprite;
    lazy.render(a,one.id);normal.render(b,one.id);
    const soloSame=a.toDataURL()===b.toDataURL(),oneSame=one.sprite.toDataURL()===normalOne.sprite.toDataURL();
    const afterOne=lazy.deferredStats();lazy.materializeAll();
    const allDiff=[];for(const p of lazy.parts)if(p.sprite.toDataURL()!==normal.byId.get(p.id).sprite.toDataURL())allDiff.push(p.id);
    let hits=0;for(let y=0;y<730;y+=3)for(let x=0;x<900;x+=3)if(lazy.hit(x,y)?.id!==normal.hit(x,y)?.id)hits++;
    return {first,visible:visible.length,parts:lazy.parts.length,differences,visibleSame,soloSame,oneSame,sameCanvas:canvas===one.sprite,afterOne,afterAll:lazy.deferredStats(),allDiff,hits};
  }""")
  print(data,flush=True)
  assert data['first']=={'initial':92,'remaining':92,'materialized':0} and data['visible']==36 and data['parts']==128,data
  assert not data['differences'] and data['visibleSame'] and data['soloSame'] and data['oneSame'] and data['sameCanvas'],data
  assert data['afterOne']['remaining']==91 and data['afterAll']['remaining']==0 and not data['allDiff'] and not data['hits'],data
  assert not errors,errors;page.close()
  for mode in ('native','lazy'):
   page=b.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&kitchenRetired={mode}&canvas2d=native')
   page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
   page.wait_for_function("()=>{const s=document.querySelector('#layered-stage'),p=s.kitchenPresentationProgress;return s.dataset.kitchenPresentation==='settled'&&p?.converted===36&&p?.total===36&&p?.skipped===0}",timeout=120000)
   stage=page.locator('#layered-stage')
   count=stage.evaluate("s=>({stats:s.kitchenDeferredStats?.()??null,contexts:s.canvasContextStats(),parts:window.kitchenRig.parts.length,progress:s.kitchenPresentationProgress})")
   print(mode,count,flush=True)
   assert count['parts']==128
   if mode=='lazy':
    assert count['stats']=={'initial':92,'remaining':92,'materialized':0},count
    # Revealing a retired individual part via the real panel creates its
    # pixels before visibility changes. Re-hiding does not discard it.
    retired=page.evaluate("()=>window.kitchenRig.parts.find(p=>!p.visible).id")
    page.evaluate("""id=>{const panel=document.getElementById('kitchen-controls'),select=panel.querySelector('select'),toggle=panel.querySelector('input');select.value=id;select.dispatchEvent(new Event('change'));toggle.checked=true;toggle.dispatchEvent(new Event('change'));}""",retired)
    result=page.evaluate("""id=>{const s=document.querySelector('#layered-stage'),p=window.kitchenRig.byId.get(id),c=p.sprite;return {visible:p.visible,hidden:c.hidden,stats:s.kitchenDeferredStats(),hasInk:c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((a,i)=>i%4===3&&a>0)};}""",retired)
    assert result['visible'] and not result['hidden'] and result['hasInk'] and result['stats']['remaining']==91,result
    # Layout editor's legacy source access retains all art.
    stage.evaluate("s=>s.classList.add('layout-editing')")
    page.wait_for_function("document.querySelector('#layered-stage').kitchenDeferredStats().remaining===0")
   else:assert count['stats'] is None,count
   assert not errors,errors;page.close()
  b.close()
finally:server.shutdown();server.server_close()
print('Lazy prepared retired sprites preserve exact artwork, original hits, reveal and editor access.')

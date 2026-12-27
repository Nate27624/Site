"""Exact-build interaction and geometry checks across browsers and viewports.

This is correctness coverage, not a performance benchmark or physical-device
certification. CDP presented-frame timing is Chromium-specific. Choose
REALM_BROWSER=chromium, firefox or webkit with the corresponding installed
Playwright browser. Browser emulation does not reproduce the physical GPU.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

root=Path(os.environ['REALM_BUILD_DIR']).resolve()
assert (root/'.realm-build').is_file(), 'Run against tools/build_site.py output.'
artifact=json.loads((root/'build-info.json').read_text())
engine=os.environ.get('REALM_BROWSER','chromium')
assert engine in ('chromium','firefox','webkit')
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()

SCENARIOS=[
 ('laptop-low-dpr',1280,720,1,False,'no-preference'),
 ('laptop-high-dpr',1536,791,2.5,False,'no-preference'),
 ('ultrawide',2560,1080,1,False,'no-preference'),
 ('tablet-portrait',768,1024,2,True,'no-preference'),
 ('phone-portrait',390,844,3,True,'no-preference'),
 ('phone-reduced',390,844,2,True,'reduce'),
 ('desktop-reduced',1280,720,1,False,'reduce'),
]
class PreviewRoute(HTMLParser):
    route=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta' and a.get('http-equiv','').lower()=='refresh':
            self.route=a['content'].split('url=',1)[1]
def test_url():
    url=f'http://127.0.0.1:{server.server_port}/try/'
    mode=os.environ.get('REALM_TEST_CANVAS_CONTEXT')
    if not mode:return url
    assert mode in ('cpu','scene'),mode
    parser=PreviewRoute();parser.feed((root/'try/index.html').read_text())
    if not parser.route:raise ValueError('Missing staged preview route')
    return urljoin(url,parser.route)+'&canvas2d='+mode

WATCH="""(()=>{window.__crossDeviceFallbacks=[];let active=false;
 new MutationObserver(()=>{const s=document.querySelector('#layered-stage');
 if(s?.dataset.sceneV2==='active')active=true;
 if(active&&s?.dataset.sceneV2==='native-fallback')window.__crossDeviceFallbacks.push(performance.now());
 }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-scene-v2']});
})()"""

# Diagnostic only: wrapping a platform method changes timing. Never enable
# this for acceptance or use the recorded durations as presented-frame FPS.
DRAW_DIAGNOSTICS="""(()=>{const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage,rows=new Map();
 window.__realmCanvasDrawDiagnostics=()=>[...rows.values()].sort((a,b)=>b.ms-a.ms).slice(0,35);
 proto.drawImage=function(source,...args){
   if(this.canvas.id!=='realm-v2-scene')return draw.call(this,source,...args);
   const key=(source.id||source.dataset?.kitchenPart||source.tagName||'bitmap')+' | '+(this.filter||'none');
   const start=performance.now();
   try{return draw.call(this,source,...args);}
   finally{const elapsed=performance.now()-start,r=rows.get(key)||{key,count:0,ms:0,max:0,width:source.width,height:source.height};
     r.count++;r.ms+=elapsed;r.max=Math.max(r.max,elapsed);rows.set(key,r);}
 };
})()"""

def state(page):
    return page.evaluate("""()=>{const w=document.querySelector('#realm-v2-scene'),r=w?.getBoundingClientRect(),s=document.querySelector('#layered-stage');
      const sample=document.createElement('canvas');sample.width=sample.height=32;
      const g=sample.getContext('2d');if(w)g.drawImage(w,0,0,32,32);
      const pixels=g.getImageData(0,0,32,32).data;
      const ink=[...pixels].filter((n,i)=>i%4===3&&n>32).length;
      return {stats:s?.sceneV2Stats?.(),viewport:[innerWidth,innerHeight],rect:r?[r.x,r.y,r.width,r.height]:null,
        ink,script:[...document.scripts].filter(el=>el.type==='module').map(el=>new URL(el.src).pathname),
        styles:[...document.querySelectorAll('link[rel=stylesheet]')].map(el=>new URL(el.href).pathname),fallbacks:window.__crossDeviceFallbacks??[]};
    }""")

def verify(page):
    s=state(page);v=s['viewport'];r=s['rect'];stats=s['stats']
    assert stats and stats['active'] and not stats['failure'] and not s['fallbacks'],s
    assert stats['internalWidth']<=min(v[0],800) and stats['internalWidth']*stats['internalHeight']<=360000,stats
    assert r and abs(r[0])<2 and abs(r[1])<2 and abs(r[2]-v[0])<2 and abs(r[3]-v[1])<2,s
    assert s['ink']>20,s
    assert '/'+artifact['main'] in s['script'] and '/'+artifact['style'] in s['styles'],s
    return stats

def run(browser,name,w,h,dpr,touch,reduced):
    options=dict(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=touch,reduced_motion=reduced)
    # Playwright's mobile emulation flag is unsupported by Firefox.
    if touch and engine!='firefox':options['is_mobile']=True
    context=browser.new_context(**options);context.add_init_script(WATCH)
    if os.environ.get('REALM_TEST_NO_RESIZE_EVENT')=='1':context.add_init_script("window.addEventListener('resize',e=>e.stopImmediatePropagation(),{capture:true})")
    if os.environ.get("REALM_DIAGNOSE_CANVAS")=="1":context.add_init_script(DRAW_DIAGNOSTICS)
    try:
        page=context.new_page();errors=[];console_errors=[];requests=[];cache='initial'
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:console_errors.append(m.text) if m.type=='error' else None)
        page.on('requestfailed',lambda r:requests.append({'url':r.url,'failure':r.failure}))
        page.on('response',lambda r:requests.append({'url':r.url,'status':r.status}) if r.status>=400 else None)
        for cache in ('cold','warm'):
            page.goto(test_url(),wait_until='domcontentloaded',timeout=90000)
            page.wait_for_url('**/?*batch=*',timeout=30000)
            expected=os.environ.get('REALM_EXPECT_CANVAS_CONTEXT')
            if expected:
                selected=page.evaluate("new URLSearchParams(location.search).get('canvas2d')||'native'")
                assert selected==expected,{'expected':expected,'actual':selected,'url':page.url}
            page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
            page.wait_for_timeout(250)
            verify(page)
            b=page.locator('#layered-stage').bounding_box()
            point=lambda x,y:(b['x']+b['width']*x/1344,b['y']+b['height']*y/756)
            tap=page.touchscreen.tap if touch else page.mouse.click
            if not touch:
                page.mouse.move(*point(610,410))
                page.wait_for_function("!document.querySelector('#layered-player').hidden")
            before=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');
              return {feeds:Number(s.dataset.pondFeeds||0),bites:(s.dataset.koiBites||'0,0').split(',').map(Number).reduce((a,b)=>a+b,0)};
            }""")
            tap(*point(298,574))
            page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before['feeds']+1,timeout=10000)
            if reduced=='reduce':
                # The reduced-motion contract intentionally delivers the
                # five bites without moving the fish or entering a chase.
                page.wait_for_function("n=>document.querySelector('#layered-stage').dataset.koiBites.split(',').map(Number).reduce((a,b)=>a+b,0)===n",arg=before['bites']+5,timeout=10000)
            else:page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFeeding==='true'",timeout=10000)
            trigger=page.locator('#daily-deep-dive').locator('.trigger').bounding_box()
            tap(trigger['x']+trigger['width']/2,trigger['y']+trigger['height']/2)
            page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=10000)
            if touch:tap(*point(1020,550))
            else:page.mouse.move(*point(1020,550))
            page.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=10000)
            verify(page)
            if touch:
                page.set_viewport_size({'width':h,'height':w})
                page.wait_for_function("""()=>{const c=document.querySelector('#realm-v2-scene'),r=c?.getBoundingClientRect();return r&&Math.abs(r.x)<2&&Math.abs(r.y)<2&&Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2;}""",timeout=3000)
                verify(page)
                page.set_viewport_size({'width':w,'height':h})
                page.wait_for_function("""()=>{const c=document.querySelector('#realm-v2-scene'),r=c?.getBoundingClientRect();return r&&Math.abs(r.x)<2&&Math.abs(r.y)<2&&Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2;}""",timeout=3000)
                verify(page)
            assert not errors,errors
            print(engine,name,cache,'active; bounded full viewport; feed/menu passed',flush=True)
    except Exception:
        # A readiness timeout alone gives no indication why a browser failed.
        try:
            probe=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {
                url:location.href,ready:document.readyState,stage:s?{...s.dataset}:null,
                stats:s?.sceneV2Stats?.(),contextStats:s?.canvasContextStats?.(),drawDiagnostics:window.__realmCanvasDrawDiagnostics?.(),canvas:!!document.querySelector('#realm-v2-scene'),
                fonts:document.fonts?.status,images:[...document.images].filter(i=>i.src&&(!i.complete||!i.naturalWidth)).map(i=>({id:i.id,src:i.src,complete:i.complete}))};}""")
        except Exception as diagnostic_error:probe={'diagnostic_error':str(diagnostic_error)}
        print(json.dumps({'engine':engine,'scenario':name,'cache':cache,'pageErrors':errors,'consoleErrors':console_errors,'failedRequests':requests,'probe':probe},default=str),flush=True)
        raise
    finally:context.close()
try:
    with sync_playwright() as pw:
        browser=getattr(pw,engine).launch()
        selected=os.environ.get('REALM_SCENARIOS','')
        names=set(selected.split(',')) if selected else {s[0] for s in SCENARIOS}
        assert names and names<={s[0] for s in SCENARIOS},names
        for scenario in SCENARIOS:
            if scenario[0] in names:run(browser,*scenario)
        browser.close()
finally:
    server.shutdown();server.server_close()

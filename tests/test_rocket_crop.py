"""The optional host crop preserves every exhaust phase and edited projection."""
from functools import partial
from base64 import b64decode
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
        for width,height,render in ((1366,768,'light'),(1440,900,'detail')):
            results={}
            for mode in ('native','rocket-crop'):
                page=browser.new_page(viewport={'width':width,'height':height})
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                source=(ROOT/'src/engine/render/paint-room-visual.js').read_text()
                needle='o.draw(time,age);g.restore();'
                assert source.count(needle)==1
                source=source.replace(needle,"o.draw(id==='thruster'?window.testRocketTime:time,age);if(id==='thruster')c.dataset.testPhase=String(window.testRocketTime);g.restore();")
                page.add_init_script('window.testRocketTime=0')
                page.route('**/src/engine/render/paint-room-visual.js*',lambda route:route.fulfill(body=source,content_type='text/javascript'))
                page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={render}&effects={mode}',wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#layered-rocket + canvas')?.dataset.testPhase==='0'&&!document.querySelector('#layered-rocket + canvas').hidden",timeout=120000)
                rows=[]
                for t in (0,.37,1.09,2.71,4.23,7.15,13.11):
                    page.evaluate("t=>window.testRocketTime=t",t)
                    page.wait_for_function("t=>document.querySelector('#layered-rocket + canvas').dataset.testPhase===String(t)",arg=t,timeout=120000)
                    row=page.evaluate("""async mode=>{
                      const c=document.querySelector('#layered-rocket + canvas'),crop=!!c.dataset.hostCrop,d=c.width/(crop?180:473),
                        g=c.getContext('2d'),data=g.getImageData(crop?0:120*d,crop?0:44*d,180*d,92*d).data;
                      let clipped=0;
                      if(!crop){const all=g.getImageData(0,0,c.width,c.height).data;
                       for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)
                        if((x<120*d||x>=300*d||y<44*d||y>=136*d)&&all[(y*c.width+x)*4+3])clipped++;
                      }
                      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(n=>n.toString(16).padStart(2,'0')).join('');
                      let bytes='';for(let i=0;i<data.length;i+=8192)bytes+=String.fromCharCode(...data.subarray(i,i+8192));
                      const r=c.getBoundingClientRect();
                      return {width:c.width,height:c.height,cropped:crop,clipped,digest,rgba:btoa(bytes),rect:crop?[r.x,r.y,r.width,r.height]:
                        [r.x+120*r.width/473,r.y+44*r.height/166,180*r.width/473,92*r.height/166]};
                    }""",mode)
                    assert not row['clipped'],(mode,t,row)
                    rows.append(row)
                page.evaluate("document.querySelector('#layered-rocket').style.transform='rotate(17deg)'")
                page.wait_for_function("document.querySelector('#layered-rocket + canvas').style.transform==='rotate(17deg)'")
                rotated=page.evaluate("""mode=>{
                  const stage=document.querySelector('#layered-stage').getBoundingClientRect(),p=document.querySelector('#layered-rocket'),c=document.querySelector('#layered-rocket + canvas'),
                   x=stage.left+parseFloat(p.style.left)*stage.width/100,y=stage.top+parseFloat(p.style.top)*stage.height/100,
                   w=parseFloat(p.style.width)*stage.width/100,h=parseFloat(p.style.height)*stage.height/100,
                   px=x+w/2,py=y+h/2,angle=17*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
                  const points=[[120,44],[300,44],[300,136],[120,136]].map(([u,v])=>{
                   const dx=x+u*w/473-px,dy=y+v*h/166-py;return [px+dx*co-dy*si,py+dx*si+dy*co]});
                  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),r=c.getBoundingClientRect();
                  return {expected:[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)],
                    actual:[r.x,r.y,r.width,r.height]};
                }""",mode)
                if rows[0]['cropped']:
                    assert max(abs(a-b) for a,b in zip(rotated['expected'],rotated['actual']))<.2,rotated
                else:
                    assert page.evaluate("""()=>{const p=document.querySelector('#layered-rocket').getBoundingClientRect(),r=document.querySelector('#layered-rocket + canvas').getBoundingClientRect();
                        return ['x','y','width','height'].every(k=>Math.abs(p[k]-r[k])<.15);}"""), 'Native host crop rollback must follow the full rotated rocket'
                page.emulate_media(reduced_motion='reduce')
                page.wait_for_function("document.querySelector('#layered-rocket + canvas').hidden")
                assert not errors,errors
                results[mode]=rows;page.close()
            native,crop=results['native'],results['rocket-crop']
            assert len({r['digest'] for r in crop})>=6,'Animation must remain continuously variable'
            for t,a,b in zip((0,.37,1.09,2.71,4.23,7.15,13.11),native,crop):
                av,bv=b64decode(a.pop('rgba')),b64decode(b.pop('rgba'))
                errors=[abs(x-y) for x,y in zip(av,bv)]
                # Canvas readback unpremultiplies low-alpha colors. A large
                # RGB difference at alpha=1 may be one displayed color level.
                # Composite over both endpoints of the background range:
                # the linear source-over error reaches its extrema at black
                # or white, bounding every possible underlying scene pixel.
                composed=[[],[]]
                for i in range(len(av)):
                    if i%4==3:continue
                    aa,ba=av[i//4*4+3],bv[i//4*4+3]
                    for j,bg in enumerate((0,255)):
                        composed[j].append(abs(round((av[i]*aa+bg*(255-aa))/255)-
                            round((bv[i]*ba+bg*(255-ba))/255)))
                diagnostic={'phase':t,'max':max(errors),'mae':sum(errors)/len(errors),
                    'changedChannels':sum(e>0 for e in errors),'channelsOver2':sum(e>2 for e in errors),
                    'maxAlpha':max(errors[3::4]),'maxCompositeBlack':max(composed[0]),
                    'maxCompositeWhite':max(composed[1]),'compositeMAE':sum(sum(q) for q in composed)/sum(len(q) for q in composed)}
                print(render,diagnostic,flush=True)
                assert diagnostic['maxAlpha']<=1 and max(diagnostic['maxCompositeBlack'],diagnostic['maxCompositeWhite'])<=1,(render,diagnostic,a,b)
                assert max(abs(x-y) for x,y in zip(a['rect'],b['rect']))<.15,(render,a,b)
                if render=='light':
                    assert b['cropped'] and b['width']*b['height']<a['width']*a['height']*.22,(render,a,b)
                else:
                    assert not a['cropped'] and not b['cropped'] and b['width']==a['width'] and b['height']==a['height'],(render,a,b)
            print(render,native[0]['width']*native[0]['height'],crop[0]['width']*crop[0]['height'],flush=True)
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Compact exhaust visual equivalence passed at all phases; detail uses its original full surface; rotation and reduced motion retained.')

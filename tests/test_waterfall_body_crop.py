"""The optional cropped waterfall body is exactly the existing nonblank raster."""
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
        for width,height in ((1344,756),(390,844),(1920,800)):
            results={}
            for mode in ('native','crop'):
                page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&fallbody={mode}',wait_until='domcontentloaded',timeout=90000)
                page.wait_for_function("""()=>{const b=document.querySelector('#layered-water-body'),f=document.querySelector('#layered-water-flow'),p=document.querySelector('#layered-koi-pond'),s=document.querySelector('#layered-stage');
                    if(s?.dataset.scenePainted!=='true'||!b?.dataset.ready||!f||!p)return false;
                    const l=getComputedStyle(p),scale=parseFloat(l.height)/320,top=parseFloat(l.top)||p.offsetTop;
                    const depth=Math.min(4800,Math.max(340,Math.ceil((innerHeight+8-s.getBoundingClientRect().top-top)/scale)));
                    return b.height===depth-(b.width===225?77:0)&&f.getBoundingClientRect().bottom>=innerHeight-1;
                }""",timeout=90000)
                row=page.evaluate("""mode=>{
                    const c=document.querySelector('#layered-water-body'),g=c.getContext('2d'),r=c.getBoundingClientRect();
                    const crop=document.createElement('canvas');crop.width=225;crop.height=c.height+(mode==='crop'?0:-77);
                    crop.getContext('2d').drawImage(c,mode==='crop'?0:33,mode==='crop'?0:77,crop.width,crop.height,0,0,crop.width,crop.height);
                    const rect=mode==='crop'?[r.x,r.y,r.width,r.height]:[r.x+33*r.width/560,r.y+77*r.height/c.height,225*r.width/560,(c.height-77)*r.height/c.height];
                    return {width:c.width,height:c.height,pixels:crop.toDataURL(),rect};
                }""",mode)
                if width==1344:
                    page.evaluate("document.querySelector('#layered-koi-pond').style.transform='rotate(12deg)'")
                    page.wait_for_function("getComputedStyle(document.querySelector('#layered-water-body')).transform!=='matrix(1, 0, 0, 1, 0, 0)'")
                    row['rotated']=page.evaluate("""mode=>{
                        const body=document.querySelector('#layered-water-body'),p=document.querySelector('#layered-koi-pond'),
                              stage=document.querySelector('#layered-stage').getBoundingClientRect();
                        const px=stage.left+parseFloat(p.style.left)*stage.width/100,
                              py=stage.top+parseFloat(p.style.top)*stage.height/100,
                              w=parseFloat(p.style.width)*stage.width/100,
                              h=parseFloat(p.style.height)*stage.height/100,
                              depth=body.height+(mode==='crop'?77:0),
                              pivot=[px+w/2,py+h/2],
                              x=px+w*33/560,y=py+h*77/320,bw=w*225/560,bh=h*(depth-77)/320,
                              angle=12*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
                        const points=[[x,y],[x+bw,y],[x,y+bh],[x+bw,y+bh]].map(([u,v])=>{
                            const dx=u-pivot[0],dy=v-pivot[1];return [pivot[0]+dx*c-dy*s,pivot[1]+dx*s+dy*c]
                        });
                        const xs=points.map(q=>q[0]),ys=points.map(q=>q[1]),
                            expected=[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];
                        const r=body.getBoundingClientRect();
                        return {expected,actual:[r.x,r.y,r.width,r.height]};
                    }""",mode)
                assert not errors,errors
                results[mode]=row;page.close()
            n,c=results['native'],results['crop']
            print(width,height,n['width']*n['height'],c['width']*c['height'],n['rect'],c['rect'],flush=True)
            assert n['pixels']==c['pixels'],(width,height)
            assert max(abs(a-b) for a,b in zip(n['rect'],c['rect']))<.1,(width,height,n['rect'],c['rect'])
            assert c['width']*c['height']<n['width']*n['height']*.41
            if width==1344:
                assert max(abs(a-b) for a,b in zip(n['rotated']['expected'],c['rotated']['actual']))<.2,(n['rotated'],c['rotated'])
        browser.close()
finally:
    server.shutdown();server.server_close()
print('Cropped waterfall body uses exact source pixels and same scene projection at all aspect ratios.')

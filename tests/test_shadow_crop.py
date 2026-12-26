"""Compare native and cropped CSS receiver masks at exact high-DPI geometry."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from io import BytesIO
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
HTML='''<!doctype html><html data-scene-render="light"><style>
html,body{margin:0;background:#b8a795}#layered-stage{position:relative;width:1344px;height:756px}
#layered-sofa{position:absolute;pointer-events:none;z-index:5}
#layered-stage .layered-object-shadow{position:absolute;pointer-events:none;mask-repeat:no-repeat;mask-size:100% 100%;mask-mode:alpha;-webkit-mask-repeat:no-repeat;-webkit-mask-size:100% 100%;transform-origin:50% 50%;background-repeat:no-repeat}
#layered-stage .layered-object-shadow[hidden]{display:none!important}
</style><body><input id="layered-object-shadow-toggle" type="checkbox" checked hidden><div id="layered-stage"><img id="layered-sofa" src="/assets/layered/sofa.webp"><div id="cursor"></div></div>
<script type="module">
import {createObjectShadows} from '/src/player/depth/shadows.js';
const stage=document.getElementById('layered-stage'),im=document.getElementById('layered-sofa'),box=[350,280,420,166];
const layout={sofa:box,rotations:{sofa:0}};
const [x,y,w,h]=box;Object.assign(im.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
await im.decode();
const controller=createObjectShadows({stage,lookup:id=>document.getElementById(id),cursor:document.getElementById('cursor'),layoutBases:{sofa:box},maskSupported:true,getLayout:()=>layout,getLast:()=>null,enabled:()=>true,layerDepth:()=>5,behindSprite:()=>false,getContacts:()=>null,requestFrame:()=>{}});
window.draw=(x,y,rotation,roll,overlap)=>{layout.rotations.sofa=rotation;im.style.transform='rotate('+rotation+'deg)';controller.updateObjectShadows(x,y,roll,overlap);let el=document.querySelector('.layered-object-shadow');return {width:el.offsetWidth,height:el.offsetHeight,hidden:el.hidden};};
</script>'''
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        scenarios=[(550,360,0,False,False),(365,330,0,True,False),(725,395,0,False,True),(527,337,18,True,False),(730,401,-18,False,False)]
        baseline={};native_sizes=[]
        for mode in ('native','crop'):
            page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
            page.route('**/shadow-check.html*',lambda route:route.fulfill(body=HTML,content_type='text/html'))
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/shadow-check.html?shadow={mode}',wait_until='domcontentloaded')
            page.wait_for_function('typeof window.draw==="function"')
            for i,scenario in enumerate(scenarios):
                size=page.evaluate('args=>window.draw(...args)',scenario)
                assert not size['hidden'],(scenario,size)
                page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
                img=Image.open(BytesIO(page.screenshot(clip={'x':300,'y':220,'width':530,'height':290},scale='device'))).convert('RGB')
                if mode=='native':baseline[i]=img;native_sizes.append(size)
                else:
                    assert size['width']*size['height']<native_sizes[i]['width']*native_sizes[i]['height']*.2,(scenario,size,native_sizes[i])
                    diff=ImageChops.difference(img,baseline[i]);hist=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B')).histogram();fraction=sum(hist[11:])/(img.width*img.height);mean=max(ImageStat.Stat(diff).mean)
                    print(scenario,'cropped',size,'mean',mean,'fraction >10',fraction,flush=True)
                    assert mean<.25 and fraction<.002,(scenario,mean,fraction)
            assert not errors,errors
            page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
print('High-DPI cropped receiver shadows match native shape and shading across positions and rotation.')

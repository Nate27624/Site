"""Test pre-transform pixel registration for actual rotating native art."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from threading import Thread
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--out",type=Path,required=True)
a=p.parse_args()
fixture=b'<!doctype html><style>html,body{margin:0;width:600px;height:400px;overflow:hidden;background:#17243b}img,canvas{position:absolute;object-fit:fill;pointer-events:none}#gpu{left:0;top:0;width:600px;height:400px}</style><img id="native"><canvas id="gpu"></canvas>'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        if self.path=='/__rotation__':
            self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(fixture)));self.end_headers();self.wfile.write(fixture)
        else:super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
# All geometry variants consume identical atlas bytes and shader. Only
# registration differs: measured rotation, or snap the authored box edges
# before applying the original transform origin, or additionally rescale it.
JS="""async()=>{
 const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
 const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
 const {snapRotatedCssQuad}=await import('/src/engine/render/scene-v2/direct-room-node.js');
 window.makeRotated=async(src,box,angle,origin,individual,useCanvas)=>{
  window.renderFrame?.cancel();
  const old=document.querySelector('#native'),native=document.createElement(useCanvas?'canvas':'img');
  native.id='native';old.replaceWith(native);
  const img=new Image();img.src='/assets/layered/'+src;await img.decode();
  if(useCanvas){native.width=img.naturalWidth;native.height=img.naturalHeight;native.getContext('2d').drawImage(img,0,0);}else{native.src=img.src;await native.decode();}
  const oldGpu=document.querySelector('#gpu'),gpu=oldGpu.cloneNode();oldGpu.replaceWith(gpu);
  const W=Math.round(innerWidth*devicePixelRatio),H=Math.round(innerHeight*devicePixelRatio),sx=W/innerWidth,sy=H/innerHeight;
  gpu.width=W;gpu.height=H;
  Object.assign(native.style,{left:box[0]+'px',top:box[1]+'px',width:box[2]+'px',height:box[3]+'px',transform:individual?'none':'rotate('+angle+'deg)',rotate:individual?angle+'deg':'none',transformOrigin:origin});
  const style=getComputedStyle(native),r=native.getBoundingClientRect(),w=parseFloat(style.width),h=parseFloat(style.height),[ox,oy]=style.transformOrigin.split(' ').map(parseFloat),q=angle*Math.PI/180,c=Math.cos(q),s=Math.sin(q);
  const rotate=(x,y)=>[c*x-s*y,s*x+c*y],points=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>rotate(x,y));
  const lowX=Math.min(...points.map(p=>p[0])),lowY=Math.min(...points.map(p=>p[1]));
  const measured=points.flatMap(([x,y])=>[(r.left+x-lowX)*sx,(r.top+y-lowY)*sy]);
  const [rx,ry]=rotate(ox,oy),left=measured[0]/sx-ox+rx,top=measured[1]/sy-oy+ry;
  const l=Math.round(left),t=Math.round(top),rw=Math.round(left+w)-l,rh=Math.round(top+h)-t;
  const make=(px,py)=>[[0,0],[rw,0],[0,rh],[rw,rh]].flatMap(([x,y])=>{const [a,b]=rotate(x-px,y-py);return [(l+px+a)*sx,(t+py+b)*sy];});
  const pre=snapRotatedCssQuad(measured,{left:0,top:0,width:innerWidth,height:innerHeight},W,H,q,[ox,oy]),scaled=make(ox*rw/w,oy*rh/h);
  if(pre.some((v,i)=>Math.abs(v-make(ox,oy)[i])>1e-4))throw Error('Runtime calibration differs from reference');
  const graph=createRetainedScene(),record={id:'native',element:native,w:img.naturalWidth,h:img.naturalHeight,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,revision:0,geometryRevision:0,geometry:measured};graph.add(record);
  const registry={retained:graph,records:[record],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadows:new Map()},renderer=createGpuSceneBackend(gpu,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});
  if(!renderer)throw Error('No renderer');while(!renderer.prime()){}let id;
  function loop(){renderer.render();id=requestAnimationFrame(loop)}loop();
  window.renderFrame={cancel(){cancelAnimationFrame(id);renderer.dispose();}};
  window.variant=name=>{native.style.visibility=name==='native'?'visible':'hidden';gpu.style.visibility=name==='native'?'hidden':'visible';record.geometry=name==='pre'?pre:name==='scaled'?scaled:measured;graph.geometryChanged(record);};
  return {measured,pre,scaled,style:[w,h,ox,oy],type:useCanvas?'canvas':'image'};
 };
}"""
rows=[]
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for dpr in (1,2.5):
            page=b.new_page(viewport={'width':600,'height':400},device_scale_factor=dpr)
            page.goto(f'http://127.0.0.1:{server.server_port}/__rotation__')
            page.evaluate(JS)
            for name,box,angle,origin,individual,use_canvas in [
                ('blossom-branches.png',[109.36,49.47,208.27,249.68],1.24,'40% 9%',True,True),
                ('blossom-branches.png',[109.36,49.47,208.27,249.68],-1.24,'40% 9%',True,True),
                ('stair-rail-right.webp',[81.39,34.27,171.22,241.44],3.2,'35.1px 34.2px',True,True),
                ('sofa.webp',[53.31,65.57,388.72,166.39],-4,'50% 50%',False,False),
            ]:
                geometry=page.evaluate('(args)=>makeRotated(...args)',[name,box,angle,origin,individual,use_canvas])
                images={}
                for mode in ('native','measured','pre','scaled'):
                    page.evaluate('(m)=>variant(m)',mode);page.wait_for_timeout(120)
                    images[mode]=Image.open(BytesIO(page.screenshot(scale='device'))).convert('RGB')
                score={mode:sum(ImageStat.Stat(ImageChops.difference(images['native'],images[mode])).mean)/3 for mode in ('measured','pre','scaled')}
                row={'dpr':dpr,'source':name,'angle':angle,'origin':origin,'individual':individual,'canvas':use_canvas,'geometry':geometry,'mean':score}
                assert score['pre']<score['measured'],row
                rows.append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(rows,indent=2))
                print(row,flush=True)
            page.close()
        b.close()
finally:server.shutdown();server.server_close()

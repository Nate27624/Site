"""Original lounge constellation, rings and mug steam share the retained atlas."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/table-light-proof'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
        result=page.evaluate('''async()=>{
         const {paintTableLight,createTableLightMotion}=await import('/src/rooms/lounge/table-light-motion.js');
         const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js'),{createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js'),{createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
         const {sin,cos,PI}=Math,all=[];
         // Independent snapshot of the original room painter, including
         // original helpers, order and colors, not the new refactored code.
         function original(g,t,a,lifted){
          function oval(x,y,w,h,fill,stroke=null,l=1){g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}}
          function path(color,width,...p){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.strokeStyle=color;g.lineWidth=width;g.stroke()}
          function halo(x,y,r,color,strength){const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore()}
          function star(x,y,r,c){g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38)}g.fill();g.restore()}
          if(a<3.6){const f=a/3.6,open=Math.min(1,a/.48,(3.6-a)/.8);g.save();g.globalAlpha=open;let prev;
           for(let j=0;j<9;j++){const phase=j*.79+f*3.2,r=38+open*(42+10*sin(j*7));const x=164+r*cos(phase),y=43+(.32*r)*sin(phase)-7*cos(phase);if(prev)path('#92e5ffcb',1.7,...prev,x,y);halo(x,y,10,'#6beaff',.7);star(x,y,j%3?3.5:5,j%3?'#a5fbff':'#ffe58a');prev=[x,y]}g.restore()}
          halo(164,58,58,'#49eeff',.24+.42*Math.exp(-a));
          for(let i=0;i<3;i++)oval(164,43,Math.abs(39*cos(t*.55+i*PI/3)),39,null,'#d2ffffbf',1.55);
          for(let i=0;i<2;i++){if(lifted===(i?'right':'left'))continue;const x=i?239:74;for(let k=0;k<19;k++){const f=(k/19+t*.36+i*.35)%1;oval(x+sin(f*7-t*2)*5,62-f*48,2+4*f,4,'rgba(255,247,237,'+.14*sin(f*PI)+')')}}
         }
         for(const density of [1,2]){
          const w=300,h=216,W=w*density,H=h*density,canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H}),output=canvas(),parent=canvas();
          let lifted=null,frame, motion=createTableLightMotion(()=>lifted)({density,width:w,height:h});frame=motion.frame(0,100);
          const graph=createRetainedScene(),composite=createDirectComposite({id:'table-light',element:parent,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,geometry:[0,0,W,0,0,H,W,H]},{parts:motion.parts,frame:()=>frame},graph);
          const registry={retained:graph,records:[],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadowSerial:0,shadows:new Map()},backend=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});if(!backend)throw Error('no GPU atlas');while(!backend.prime()){}
          const gl=output.getContext('webgl2'),data=new Uint8Array(W*H*4),samples=[];
          const render=fn=>{const g=canvas().getContext('2d');g.setTransform(density,0,0,density,0,0);g.save();g.lineJoin=g.lineCap='round';fn(g);g.restore();return g.getImageData(0,0,W,H).data};
          const poses=[[0,100,null],[.27,.12,null],[.91,.48,null],[1.2,1.2,null],[2.7,2.7,'left'],[3.45,3.45,null],[3.6,3.6,null],[5.5,100,'right'],[6.1,100,null],[7.5,100,'right'],[10,100,'left'],[12.3,100,null],[15.7,100,null],[21.1,100,null],[40,100,null],[40,100,null]];
          for(const [t,a,side] of poses){
           lifted=side;frame=motion.frame(t,a);composite.synchronize();
           const cpu=render(g=>original(g,t,a,side)),refactored=render(g=>paintTableLight(g,t,a,side));
           let nativeDiff=0;for(let i=0;i<cpu.length;i++)if(cpu[i]!==refactored[i])nativeDiff++;
           const draw=backend.render();gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);let diff=0,over10=0,alphaA=0,alphaB=0;
           for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){const i=(yy*W+xx)*4,j=((H-1-yy)*W+xx)*4;let max=Math.abs(cpu[i+3]-data[j+3]);alphaA+=cpu[i+3];alphaB+=data[j+3];for(let k=0;k<3;k++){const d=Math.abs(cpu[i+k]*cpu[i+3]/255-data[j+k]);diff+=d;max=Math.max(max,d);}if(max>10)over10++;}
           samples.push({t,a,lifted:side,nativeDiff,mean:diff/(W*H*3),fraction:over10/(W*H),alphaRatio:alphaB/alphaA,uploadPixels:draw.uploadPixels});
          }
          all.push({density,parts:motion.parts().length,atlasMembers:backend.atlasMembers,atlasPixels:backend.atlasPixels,samples,stats:backend.retainedStats()});backend.dispose();gl.getExtension('WEBGL_lose_context').loseContext();
         }return all;
        }''')
        print(json.dumps(result),flush=True)
        for r in result:
            assert r['parts']==5 and r['atlasMembers']==5,r
            assert all(s['nativeDiff']==0 for s in r['samples']),r
            assert all(s['uploadPixels']<=12000*r['density']**2 for s in r['samples'] if s['a']>=3.6),r
            assert r['samples'][-1]['uploadPixels']==0,r
            assert max(s['mean'] for s in r['samples'])<.1 and max(s['fraction'] for s in r['samples'])<.005 and all(.99<s['alphaRatio']<1.01 for s in r['samples']),r
        page.close()
        page=browser.new_page(viewport={'width':1024,'height':576});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene',wait_until='domcontentloaded',timeout=90000)
        page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
        find="""()=>[...document.querySelectorAll('canvas')].find(c=>c.retainedMotionStats&&Object.hasOwn(c.retainedMotionStats().pose??{},'lifted'))"""
        page.evaluate("window.findTableLight="+find);before=page.evaluate("findTableLight()?.retainedMotionStats()");assert before and before['parts']==5 and before['active'],before
        page.wait_for_function("n=>findTableLight().retainedMotionStats().directFrames>=n",arg=before['directFrames']+5,timeout=30000)
        after=page.evaluate("findTableLight().retainedMotionStats()");assert after['nativeFrames']==before['nativeFrames'],(before,after)
        rect=page.locator('#layered-stage').bounding_box();page.mouse.click(rect['x']+rect['width']*464/1344,rect['y']+rect['height']*448/756)
        page.wait_for_function("findTableLight().retainedMotionStats().pose.lifted==='left'",timeout=20000)
        page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=30000)
        restored=page.evaluate("findTableLight().retainedMotionStats()");assert not restored['active'] and restored['nativeFrames']>after['nativeFrames'] and not errors,(restored,errors)
        print('Real table light retained activation, mug response and native restoration:',before,after,restored,flush=True);browser.close()
finally:server.shutdown();server.server_close()

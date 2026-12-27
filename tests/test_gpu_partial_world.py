"""Actual retained framebuffer tiles must equal a complete world replay."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/fixture'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page()
  page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  proof=page.evaluate('''async()=>{const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js'),{createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
    const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),source=(w,h,color)=>{const c=make(w,h),g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,w,h);return c;};
    const W=512,H=320,sky=source(W,H,'#403962'),body=source(60,48,'rgba(227,143,41,.83)'),cover=source(80,65,'rgba(26,114,155,.72)'),paint=body.getContext('2d');
    const geometry=(x,y,w,h)=>[x,y,x+w,y,x,y+h,x+w,y+h];
    const record=(id,el,z,geom)=>({id,element:el,w:el.width,h:el.height,visible:true,root:null,registered:true,z,localZ:0,nestedZ:0,order:z,revision:0,geometryRevision:0,alpha:1,geometry:geom});
    function create(partial,stencil=false,preserve=false){
     const output=make(W,H),graph=createRetainedScene(),bg=record('sky',sky,0,geometry(0,0,W,H)),a=record('moving',body,1,geometry(41,44,90,72)),c=record('overlay',cover,2,geometry(76,59,80,65));
     graph.add(bg);graph.add(a);graph.add(c);const shadows=new Map([[body,{u:48,v:57,rx:30,ry:22,alpha:.4}]]),registry={retained:graph,records:[bg,a,c],geometrySerial:0,shadowSerial:0,shadows};
     const backend=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true,partialWorld:partial,partialWorldStencil:stencil,partialWorldPreserve:preserve});if(!backend)throw Error('no backend');while(!backend.prime()){}return {output,graph,a,c,bg,shadows,backend};
    }
    const full=create(false),partial=create(true),stencil=create(true,true),preserved=create(true,true,true),both=[full,partial,stencil,preserved],rows=[];
    function verify(name){const pixels=both.map(s=>{s.backend.render();const gl=s.output.getContext('webgl2'),p=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;});let max=0,num=0,stencilMax=0,stencilNum=0,preservedMax=0,preservedNum=0,fullHash=2166136261;for(let i=0;i<pixels[0].length;i++){const d=Math.abs(pixels[0][i]-pixels[1][i]),sd=Math.abs(pixels[0][i]-pixels[2][i]),pd=Math.abs(pixels[0][i]-pixels[3][i]);max=Math.max(max,d);stencilMax=Math.max(stencilMax,sd);preservedMax=Math.max(preservedMax,pd);if(d)num++;if(sd)stencilNum++;if(pd)preservedNum++;fullHash=Math.imul(fullHash^pixels[0][i],16777619)>>>0;}rows.push({name,max,num,stencilMax,stencilNum,preservedMax,preservedNum,fullHash,world:partial.backend.worldDamageStats(),stencilWorld:stencil.backend.worldDamageStats(),preservedWorld:preserved.backend.worldDamageStats()});}
    const texture=region=>both.forEach(s=>{s.a.revision++;s.graph.textureChanged(s.a,region);});
    const change=fn=>both.forEach(s=>{fn(s.a,s);s.a.geometryRevision++;s.graph.geometryChanged(s.a);});
    verify('initial');
    paint.fillStyle='#ec3b7b';paint.fillRect(2,4,7,5);texture([2,4,7,5]);verify('small paint');
    paint.clearRect(4,6,3,2);paint.fillStyle='#f3d7ae';paint.fillRect(42,31,3,4);texture([[4,6,3,2],[42,31,3,4]]);verify('disjoint alpha changes');
    change(a=>a.geometry=[159.3,71,242,78,151,142,233.7,149]);verify('move and rotate');
    change(a=>a.alpha=.45);verify('opacity');
    both.forEach(s=>{s.a.z=3;s.a.geometryRevision++;s.graph.geometryChanged(s.a,{order:true});});verify('raise above sibling');
    both.forEach(s=>{s.a.visible=false;s.a.geometryRevision++;s.graph.geometryChanged(s.a,{visible:true});});verify('hide');
    both.forEach(s=>{s.a.visible=true;s.a.geometryRevision++;s.graph.geometryChanged(s.a,{visible:true});});verify('show');
    both.forEach(s=>{s.shadows.get(body).alpha=.77;});verify('mutated shadow');
    paint.fillStyle='#12e6b8';paint.fillRect(12,11,3,3);const bitmap=await createImageBitmap(body,12,11,3,3,{premultiplyAlpha:'premultiply'});both.forEach(s=>{s.a.revision++;s.backend.publishExternalPatches(s.a,[{rect:[12,11,3,3],source:bitmap}]);});bitmap.close();verify('external texture patch');
    both.forEach(s=>s.graph.remove(s.a));verify('remove');
    for(const s of both)s.backend.dispose();return rows;}''')
  print(proof,flush=True);assert all(x['num']==0 and x['stencilNum']==0 and x['preservedNum']==0 for x in proof),proof
  assert next(x['fullHash'] for x in proof if x['name']=='mutated shadow')!=next(x['fullHash'] for x in proof if x['name']=='show'),proof
  assert proof[-1]['world']['partialFrames']>=8 and proof[-1]['world']['fullFrames']==1 and proof[-1]['world']['blits']==len(proof) and proof[-1]['stencilWorld']['scissorDraws']==len(proof) and proof[-1]['preservedWorld']['scissorDraws']==len(proof) and proof[-1]['preservedWorld']['blits']==0,proof
  b.close()
finally:server.shutdown();server.server_close()

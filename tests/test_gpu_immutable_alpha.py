"""Verify build-fingerprinted transparent image clipping against real GPU pixels."""
import argparse,json,hashlib
from PIL import Image
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);a=p.parse_args()
root=a.root.resolve()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/fixture'
if (root/'asset-alpha-bounds.json').is_file():
 versions=json.loads((root/'asset-versions.json').read_text());bounds=json.loads((root/'asset-alpha-bounds.json').read_text())
else:
 # Source-tree CI is unbundled. Derive the same guarded footprint from
 # the real authored bytes rather than requiring a prior release artifact.
 versions={};bounds={}
 for name in ('layered/observatory-dome.webp','layered/greenhouse.webp','layered/rails.webp','layered/blossom-branches.png'):
  file=root/'assets'/name;versions[name]=hashlib.sha256(file.read_bytes()).hexdigest()[:12]
  with Image.open(file) as im:
   w,h=im.size;l,t,r,b=im.convert('RGBA').getchannel('A').getbbox()
   bounds[name]=[w,h,max(0,l-2),max(0,t-2),min(w,r+2),min(h,b+2)]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page()
  page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  proof=page.evaluate('''async ({versions,bounds})=>{globalThis.realmAssetVersions=versions;globalThis.realmAssetAlphaBounds=bounds;
    const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js'),{createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js'),{immutableAlphaBounds}=await import('/src/engine/render/scene-v2/source-registry.js');
    const rows=[];for(const name of ['layered/observatory-dome.webp','layered/greenhouse.webp','layered/rails.webp','layered/blossom-branches.png']){
     const im=new Image();im.src='/assets/'+name+'?v='+versions[name];await im.decode();const w=im.naturalWidth,h=im.naturalHeight,coverage=immutableAlphaBounds(im,w,h);
     if(!coverage)throw Error('No coverage '+name);const wrong=new Image();wrong.src='/assets/'+name+'?v=wrong';await wrong.decode();if(immutableAlphaBounds(wrong,w,h)!==null)throw Error('Wrong hash accepted');
     for(const geometry of [[0,0,768,0,0,384,768,384],[-20.3,5.4,787.7,20.4,-33.3,392.9,774.7,407.9]]){
      const make=(clip,crop=false)=>{const output=Object.assign(document.createElement('canvas'),{width:768,height:384}),graph=createRetainedScene(),r={id:'asset',element:im,w,h,visible:true,root:null,registered:true,z:0,localZ:0,nestedZ:0,order:0,revision:0,alpha:.91,geometry,grade:true,coverage:clip?coverage:null,effects:{clip:[0,0,1,1],ramp:[.02,.12]}};graph.add(r);const registry={retained:graph,records:[r],geometrySerial:0,shadowSerial:0,shadows:new Map([[im,{u:58,v:40,rx:10,ry:17,alpha:.6}]])},backend=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true,cropImmutableAlpha:crop});if(!backend)throw Error('no renderer');while(!backend.prime()){}backend.render();const gl=output.getContext('webgl2'),data=new Uint8Array(768*384*4);gl.readPixels(0,0,768,384,gl.RGBA,gl.UNSIGNED_BYTE,data);const atlasPixels=backend.atlasPixels,cropCount=backend.cropCount;backend.dispose();gl.getExtension('WEBGL_lose_context').loseContext();return {data,atlasPixels,cropCount};};
      const orig=make(false),clipped=make(true),cropped=make(true,true);
      for(const [mode,ref,trial] of [['clip',orig,clipped],['crop',clipped,cropped]]){
       const a=ref.data,b=trial.data;let max=0,total=0,count=0,over10=0,over20=0,missing=0,extra=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);total+=d;max=Math.max(max,d);if(d>1)count++;if(d>10)over10++;if(d>20)over20++;if(i%4===3){if(a[i]>20&&b[i]===0)missing++;if(b[i]>20&&a[i]===0)extra++;}}rows.push({mode,name,geometry,coverage,areaFraction:(coverage[2]-coverage[0])*(coverage[3]-coverage[1]),atlasBefore:ref.atlasPixels,atlasAfter:trial.atlasPixels,cropCount:trial.cropCount,max,mean:total/a.length,over1:count,over10,over20,missing,extra});
      }
     }
    }return rows;}''',{'versions':versions,'bounds':bounds})
  print(json.dumps(proof,indent=2),flush=True)
  assert all(r['mean']<.1 and r['over10']<1000 and r['missing']<=1 and r['extra']<=1 and (r['mode']!='crop' or r['cropCount']==1 and r['atlasAfter']<r['atlasBefore']) for r in proof),proof
  b.close()
finally:server.shutdown();server.server_close()

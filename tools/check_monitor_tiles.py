"""Compare original full monitor ink against the exact compact tiled authoring source.

The native and tile painters share only the original drawing commands and
fixed clock. Measure raw source channels and actual GPU presentation
independently. A native fallback must repaint the live original source
before the optional renderer disappears. No performance claim.
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for, artifact

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root', type=Path, required=True)
p.add_argument('--out', type=Path, required=True)
p.add_argument('--chrome-channel')
p.add_argument('--copy-source',action='store_true',help='Use complete original source copies, not direct re-authoring')
a=p.parse_args()
root=a.root.resolve()
server=server_for(root)
url=f'http://127.0.0.1:{server.server_port}'
result={'artifact':artifact(root),'softwareGL':True}
JS=r"""async(copySource)=>{
 const {createMonitorInkPainter,createMonitorInkParts,monitorInkTiles,monitorInkSize,monitorInkDirtyRegions}=await import('/src/rooms/study/monitor-motion.js');
 const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
 const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
 const {createDirectComposite}=await import('/src/engine/render/scene-v2/direct-composite.js');
 const [W,H]=monitorInkSize;
 const im=new Image();im.src='/assets/layered/desk-monitors.webp';await im.decode();
 if(im.naturalWidth!==771||im.naturalHeight!==287)throw Error('Unexpected artwork dimensions');
 function canvas(w,h,id=''){const c=document.createElement('canvas'); c.width=w;c.height=h;c.id=id;return c;}
 const original=canvas(W,H,'layered-original-monitor-test'), pen=original.getContext('2d',{willReadFrequently:true}), draw=createMonitorInkPainter(pen,im);
 const parts=createMonitorInkParts(copySource?original:im),graphA=createRetainedScene(),graphB=createRetainedScene();
 let frame={time:0,activation:-10,revision:0};
 const geometry=[9.2,7.6,381.3,8.8,10.8,146.1,382.9,147.3];
 const parent={element:original,id:'monitors',w:W,h:H,revision:0,geometryRevision:0,z:1,localZ:0,nestedZ:0,order:1,geometry,visible:true,alpha:1,registered:true};
 draw(frame.time,frame.activation);graphA.add(parent);
 const group=createDirectComposite(parent,{parts:()=>parts,frame:()=>frame},graphB);
 if(!group)throw Error('Monitor compound not registered');
 const back=canvas(420,180),b=back.getContext('2d');b.fillStyle='#231c37';b.fillRect(0,0,420,180);
 function backdrop(){return {element:back,id:'back',w:420,h:180,revision:0,geometryRevision:0,z:0,localZ:0,nestedZ:0,order:0,geometry:[0,0,420,0,0,180,420,180],visible:true,alpha:1,registered:true};}
 graphA.add(backdrop());graphB.add(backdrop());
 function backend(graph){const c=canvas(420,180);const registry={retained:graph,get gpuRecords(){return graph.ordered},records:graph.ordered,geometrySerial:0,shadows:new Map()};
  const be=createGpuSceneBackend(c,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true,cropImmutableAlpha:true});if(!be)throw Error('GPU fixture unavailable');
  let guard=0;while(!be.prime())if(++guard>100)throw Error('Prime timeout');
  return {be,gl:c.getContext('webgl2')};}
 const a=backend(graphA),b2=backend(graphB);
 function bytes(v){const out=new Uint8Array(420*180*4);v.gl.readPixels(0,0,420,180,v.gl.RGBA,v.gl.UNSIGNED_BYTE,out);if(v.gl.getError()!==v.gl.NO_ERROR)throw Error('GPU pixel error');return out;}
 function diff(x,y){let changes=0,above=0,max=0,sum=0;for(let i=0;i<x.length;i+=4){let over=false;for(let c=0;c<4;c++){const d=Math.abs(x[i+c]-y[i+c]);changes+=d!==0;over||=d>10;max=Math.max(max,d);sum+=d;}above+=over;}return {channels:changes,max,mean:sum/x.length,fractionAbove10:above/(x.length/4)};}
 const rows=[];
 const time=[0,.08,.16,.37,.73,1.24,1.33,1.34,2.1,2.73,4.91,5.37,7.29,7.32,8.71,11.66,15.17,16.09];
 for(const [index,t] of time.entries()){
  frame={time:t,activation:index%3===0?t-.16:index%3===1?t-.65:-10,revision:index+1};
  // Preserve the real transparent texel bytes by direct row copies. No
  // second premultiply/color conversion is counted as a source mismatch.
  const phase=draw(t,frame.activation);
  parent.revision++;graphA.textureChanged(parent,monitorInkDirtyRegions);group.synchronize();
  const originalBytes=pen.getImageData(0,0,W,H).data,assembled=new Uint8ClampedArray(W*H*4);
  for(const [i,[x,y,w,h]] of monitorInkTiles.entries()){
   const c=parts[i].source,raw=c.getContext('2d').getImageData(0,0,w,h).data;
   for(let yy=0;yy<h;yy++)assembled.set(raw.subarray(yy*w*4,(yy+1)*w*4),((y+yy)*W+x)*4);
  }
  const before=a.be.render(),after=b2.be.render(),source=diff(originalBytes,assembled),gpu=diff(bytes(a),bytes(b2));
  rows.push({index,t,phase,source,gpu,fullUploadPixels:before.uploadPixels,tileUploadPixels:after.uploadPixels,fullUploads:before.uploads,tileUploads:after.uploads});
 }
 const atlas={full:a.be.atlasPixels,tiles:b2.be.atlasPixels};a.be.dispose();b2.be.dispose();group.dispose();
 return {rows,atlas,texturePixels:{full:W*H,tiles:monitorInkTiles.reduce((n,r)=>n+r[2]*r[3],0)}};
}"""
try:
    launch={'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
    if a.chrome_channel:launch['channel']=a.chrome_channel
    with sync_playwright() as pw:
        browser=pw.chromium.launch(**launch)
        page=browser.new_page(viewport={'width':1024,'height':576})
        page.route(url+'/__monitor-tiles-proof?canvas2d=scene', lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'))
        page.goto(url+'/__monitor-tiles-proof?canvas2d=scene')
        result['pixels']=page.evaluate(JS,a.copy_source)
        a.out.parent.mkdir(parents=True,exist_ok=True)
        a.out.write_text(json.dumps(result,indent=2))
        print(json.dumps(result['pixels'],indent=2),flush=True)
        page.close()
        # Pixel equivalence is a prerequisite, not an after-the-fact
        # performance trade. Never profile a failing candidate.
        assert all(r['source']['channels']==0 for r in result['pixels']['rows']), 'Original source tiles differ'
        assert all(r['gpu']['mean']<=.05 and r['gpu']['fractionAbove10']<=.0001 for r in result['pixels']['rows']), 'GPU sample mismatch'
        page=browser.new_page(viewport={'width':1024,'height':576})
        errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto(url+'/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true && document.querySelector('#layered-desk-monitor-ink')?.monitorInkStats?.().directActive===true",timeout=120000)
        stats="document.querySelector('#layered-desk-monitor-ink').monitorInkStats()"
        before=page.evaluate(stats)
        page.wait_for_function(f"({stats}).revision>{before['revision']}+2",timeout=30000)
        moving=page.evaluate(stats)
        assert moving['directActive'] and (moving['nativePaints']>before['nativePaints'] if a.copy_source else moving['nativePaints']==before['nativePaints']),(before,moving)
        page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        page.wait_for_function("""()=>{const stage=document.querySelector('#layered-stage'),ink=document.querySelector('#layered-desk-monitor-ink'),s=ink?.monitorInkStats?.();return stage.dataset.sceneV2==='native-fallback'&&!ink.hidden&&!ink.hasAttribute('data-scene-v2-source')&&!s.directActive&&s.paintedRevision===s.revision;}""",timeout=30000)
        fallback=page.evaluate(stats)
        result['route']={'before':before,'moving':moving,'fallback':fallback,'errors':errors}
        a.out.write_text(json.dumps(result,indent=2))
        print(result['route'],flush=True)
        assert fallback['nativePaints']>=moving['nativePaints'] and not errors,result['route']
        if not a.copy_source:assert fallback['nativePaints']>moving['nativePaints'],result['route']
        page.close();browser.close()
finally:
    server.shutdown();server.server_close()

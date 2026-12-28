"""Exact tile-pixel proof and paired startup experiment for windmill source crops.
Hosted Chrome results are not physical device verification. No animation clocks,
output sizes, native fallback policy, or other assets are changed.
"""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve());SRC=server_for(Path(__file__).resolve().parents[1])
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch='
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35&&s.realmVisualReady?.('windmill')}"""
COUNTS="""()=>{window.windmillSourceDraws=[];window.glAttempts=0;const get=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(k,...a){if(k==='webgl'||k==='webgl2')window.glAttempts++;return get.call(this,k,...a)};
const draw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(im,...a){
 const size=this.canvas.width+'x'+this.canvas.height;
 if(im?.naturalWidth===1670&&im?.naturalHeight===941&&['30x150','172x162','24x24'].includes(size)){
  const start=performance.now(),r=draw.call(this,im,...a);window.windmillSourceDraws.push({size,args:a,t:start,ms:performance.now()-start});return r;
 }return draw.call(this,im,...a);
}}"""
PROOF="""async()=>{
 const mod=await import('/src/rooms/exterior/windmill-motion.js'),im=new Image();
 im.src='/assets/layered/realm-concept.webp';await im.decode();
 const full=mod.createWindmillTiles(im),crop=mod.createWindmillTiles(im,undefined,true);
 function compare(a,b){const g=a.getContext('2d'),h=b.getContext('2d'),x=g.getImageData(0,0,a.width,a.height).data,y=h.getImageData(0,0,b.width,b.height).data;
 let changed=0,max=0;for(let i=0;i<x.length;i++){const d=Math.abs(x[i]-y[i]);if(d)changed++;max=Math.max(max,d)}return {changed,max,w:a.width,h:a.height}}
 const tiles=Object.keys(full).map(k=>({k,...compare(full[k],crop[k])}));
 const poses=[];for(const density of [1,2,2.5])for(const angle of [0,.17,1.7,3.14,5.2]){
  const [x,y,w,h]=mod.windmillArtBox,W=Math.round(mod.windmillWorldBox[2]*density),H=Math.round(mod.windmillWorldBox[3]*density);
  function render(tiles){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.setTransform(W/w,0,0,H/h,-x*W/w,-y*H/h);mod.paintWindmill(g,tiles,angle);return c}
  poses.push({density,angle,...compare(render(full),render(crop))});
 }return {tiles,poses}
}"""
def save():
 (A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
def visit(b,shape,w,h,dpr,mode,i):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script('('+INIT+')()');page.add_init_script('('+COUNTS+')()')
 row={'shape':shape,'mode':mode,'visit':i,'valid':False,'errors':errors,'startup':[]}
 try:
  profile='scene-v2-static-native-'+('windmill-crop' if mode=='crop' else 'atlas-view')
  for cache in ['cold','warm']:
   if cache=='cold':page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY+profile}',wait_until='domcontentloaded',timeout=120000)
   else:page.reload(wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function(READY,timeout=90000)
   x=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),t=window.__realmTrace,c=document.querySelector('#layered-windmill');return {elapsed:performance.now(),gaps:t.gaps.slice(),tasks:t.long.slice(),scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),kitchen:s.kitchenPresentationProgress,glAttempts,draws:windmillSourceDraws.slice(),windmill:[c.width,c.height,c.hidden]}}""")
   x['cache']=cache;x['maxGap']=max(x['gaps'],default=0);x['maxTask']=max([t['duration'] for t in x['tasks']]+[0])
   row['startup'].append(x)
   assert x['scene']['mode']==profile and x['scene']['nativeSelected'] and x['scene']['graphPrepares']==0 and x['glAttempts']==0 and not x['scene']['failure'],x
   assert x['owners']['sourceOwners']==52 and sum(r['atlasViews'] for r in x['owners']['regions'])==39 and x['kitchen']['earlyDirect']==35,x
   assert len(x['draws'])==3 and all(len(y['args'])==(8 if mode=='crop' else 2) for y in x['draws']),x['draws']
   assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
   print(shape,mode,i,cache,x['elapsed'],x['maxGap'],x['draws'],flush=True)
   page.wait_for_timeout(300)
  # Observe actual authored motion, without changing its time or cadence.
  c=page.locator('#layered-windmill');before=c.evaluate("c=>c.toDataURL()");page.wait_for_timeout(750);after=c.evaluate("c=>c.toDataURL()");assert before!=after and not errors,errors
  row['valid']=True
 except Exception as e:row['error']=str(e)[:10000]
 finally:
  R['samples'].append(row);save();page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version
  proof=b.new_page();proof.goto(f'http://127.0.0.1:{SRC.server_port}/assets/layered/realm-concept.webp')
  R['pixelProof']=proof.evaluate(PROOF);save();proof.close()
  assert all(x['changed']==0 for x in R['pixelProof']['tiles']+R['pixelProof']['poses']),R['pixelProof']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   for i,mode in enumerate(['full','crop','crop','full'] if shape=='high' else ['crop','full','full','crop']):visit(b,shape,w,h,dpr,mode,i)
  b.close()
finally:
 S.shutdown();S.server_close();SRC.shutdown();SRC.server_close()
assert len(R['samples'])==8 and all(r['valid'] for r in R['samples']),[(r['shape'],r['mode'],r.get('error')) for r in R['samples'] if not r['valid']]

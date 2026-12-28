"""Verify retained ivy artwork, slight pivot sway, and actual texture traffic."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT,trusted_window

p=argparse.ArgumentParser()
p.add_argument('--root',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
p.add_argument('--local',action='store_true')
p.add_argument('--accelerated',action='store_true')
a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve())
result={'artifact':artifact(a.root),'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&debug=1'
# Independent oracle uses the old pigment mask, original fixed shadow
# and authored canvas rotation; compare to the actual retained source.
oracle="""(source)=>{
 const stage=document.querySelector('#layered-stage'),art=stage.accentAtlas;
 const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ivy=canvas(47,168),g=ivy.getContext('2d',{willReadFrequently:true});
 g.drawImage(art,499,162,47,168,0,0,47,168);
 const img=g.getImageData(0,0,47,168),rgba=img.data;
 for(let i=0;i<rgba.length;i+=4){
  const x=i/4%47,y=Math.floor(i/188),r=rgba[i],v=rgba[i+1],b=rgba[i+2];
  rgba[i+3]*=Math.min(1,Math.max(0,(v-.72*r+2)/12))*Math.min(1,Math.max(0,(v-b+1)/12));
  if((y>53&&x>30)||(y>65&&x>26)||(y>91&&x>24)||(y>76&&x<6))rgba[i+3]=0;
 }
 g.putImageData(img,0,0);
 const d=source.width/85,w=source.width,h=source.height,px=21*d,py=8*d;
 const rect=source.parentElement.getBoundingClientRect(),rx=rect.width/488,ry=rect.height/388;
 const original=(angle)=>{
  const c=canvas(w,h),g=c.getContext('2d');g.setTransform(d,0,0,d,-490*d,-154*d);
  g.translate(511,162);g.rotate(angle);g.transform(1.24,0,.018,.94,0,0);
  g.shadowColor='#1a0e1ccc';g.shadowBlur=4;g.shadowOffsetY=3;g.drawImage(ivy,-11,0);
  return c;
 };
 const composite=(c)=>{const r=canvas(w,h),g=r.getContext('2d');g.fillStyle='#644858';g.fillRect(0,0,w,h);g.drawImage(c,0,0);return g.getImageData(0,0,w,h).data};
 const diff=(a,b)=>{let count=0,sum=0,max=0,bad=0;for(let j=0;j<a.length;j+=4){let m=0;for(let k=0;k<3;k++){const d=Math.abs(a[j+k]-b[j+k]);sum+=d;m=Math.max(m,d);max=Math.max(max,d);count++;}if(m>20)bad++;}return {mean:sum/count,max,fractionAbove20:bad/(w*h)}};
 const raw=source.getContext('2d').getImageData(0,0,w,h).data;
 let edge=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if((x<3||y<3||x>=w-3||y>=h-3)&&raw[4*(x+y*w)+3]>0)edge++;
 const samples=[-.011,-.008,-.004,0,.004,.008,.011].map(angle=>{
  const c=canvas(w,h),g=c.getContext('2d'),co=Math.cos(angle),si=Math.sin(angle),b=si*rx/ry,cc=-si*ry/rx;
  g.setTransform(co,b,cc,co,px-co*px-cc*py,py-b*px-co*py);
  g.drawImage(source,0,0);
  return {angle,...diff(composite(original(angle)),composite(c))};
 });
 return {w,h,rx,ry,edge,samples};
}"""
def run(browser,retained):
 page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=2)
 page.add_init_script('('+INIT+')()');errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 row={'retained':retained,'errors':errors}
 try:
  batch='scene-v2-sharp-gpu-static-'+('ivy' if retained else 'balanced')+('' if a.accelerated else '-lab')
  page.goto(f'http://127.0.0.1:{server.server_port}/?{query}&batch={batch}',wait_until='domcontentloaded',timeout=120000)
  stage=page.locator('#layered-stage')
  page.wait_for_function("(()=>{const s=document.querySelector('#layered-stage');return s?.dataset.sceneV2==='active'||!!s?.sceneV2Stats?.().failure})()",timeout=90000)
  assert stage.evaluate("s=>s.dataset.sceneV2==='active'"),stage.evaluate("s=>s.sceneV2Stats()")
  ivy=page.locator('#arched-kitchen [data-kitchen-part=gateway-ivy]')
  page.mouse.move(500,420);page.wait_for_timeout(1000)
  if retained:
   row['proof']=ivy.evaluate(oracle)
   row['hashes']=[]
   for i in range(6):
    row['hashes'].append(ivy.evaluate("c=>({png:c.toDataURL(),angle:parseFloat(c.style.rotate)||0})"))
    page.wait_for_timeout(550)
   hashes=row.pop('hashes');row['angles']=[x['angle'] for x in hashes];row['unchangedTexture']=len(set(x['png'] for x in hashes))==1
   assert row['unchangedTexture'] and max(row['angles'])-min(row['angles'])>.25,row
  uploads=lambda:stage.evaluate("s=>s.sceneV2UploadsForLabel('gateway-ivy')")
  startUploads=uploads();before=stage.evaluate('s=>s.sceneV2Stats()');t=trusted_window(page,6000);after=stage.evaluate('s=>s.sceneV2Stats()');endUploads=uploads()
  row['ivyUploads']={k:endUploads[k]-startUploads[k] for k in endUploads}
  assert row['ivyUploads']['count']==0 if retained else row['ivyUploads']['count']>0,row['ivyUploads']
  row['moving']={'fps':len(t['gaps'])*1000/t['elapsed'],'updates':after['retained']['topUploads'],'before':before,'after':after}
  if retained:
   # A deliberate GPU loss must return to the same still-painted ivy.
   lost=stage.evaluate("s=>{const gl=s.querySelector('#realm-v2-scene')?.getContext('webgl2'),ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;}")
   row['lossInjected']=lost
   if lost:
    page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=15000)
    row['nativeUnchangedTexture']=ivy.evaluate("c=>c.toDataURL()")==hashes[0]['png']
    assert row['nativeUnchangedTexture']
   row['proofAfterResize']=None
   page.set_viewport_size({'width':1536,'height':791});page.wait_for_timeout(600)
   row['proofAfterResize']=ivy.evaluate(oracle)
   for proof in (row['proof'],row['proofAfterResize']):
    assert proof['samples'][3]['mean']==0,proof
    assert max(s['mean'] for s in proof['samples'])<=2.0 and max(s['fractionAbove20'] for s in proof['samples'])<=.04,proof
  assert not errors,errors;row['valid']=True
 except Exception as e:
  row.update(valid=False,error=str(e))
  try:row['failureState']=page.evaluate("document.querySelector('#layered-stage')?.sceneV2Stats?.()")
  except Exception:pass
 finally:
  result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
  print(retained,row.get('valid'),row.get('error',''),row.get('proof'),row.get('proofAfterResize'),flush=True);page.close()
 return row
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/chromium' if a.local else None,channel=None if a.local else 'chrome',args=[] if a.accelerated else ['--enable-unsafe-swiftshader'])
  for retained in (False,True):
   first=run(b,retained)
   state=first.get('failureState') or {}
   if not first['valid'] and state.get('failure') and not state.get('backend'):
    print('Retry actual browser context startup once; first failure preserved',flush=True)
    run(b,retained)
  b.close()
finally:server.shutdown();server.server_close()
assert all(any(s['valid'] for s in result['samples'] if s['retained']==mode) for mode in (False,True))

"""Inspect real hosted Chromium layer-tree reasons for the exact native atlas route.
This deliberately measures no FPS. A CDP layer is not equivalent to a DOM canvas
or a compositor draw quad; retain all three inventories for attribution.
"""
import argparse,json,platform
from collections import Counter
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native-atlas-view'
READY="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&o.regions.every(r=>r.members>0)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39&&s.kitchenPresentationProgress?.earlyDirect===35}"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),nodes=[...s.querySelectorAll('canvas,img,svg')].filter(e=>!e.hidden&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&e.getBoundingClientRect().width>0);
const dom=nodes.map(e=>{const b=e.getBoundingClientRect(),c=getComputedStyle(e),p=e.parentElement;return {id:e.id,tag:e.tagName,kitchen:e.dataset.kitchenPart??null,parent:p.id,cls:e.getAttribute('class'),box:[b.x,b.y,b.width,b.height],backing:e.tagName==='CANVAS'?[e.width,e.height]:e.tagName==='IMG'?[e.naturalWidth,e.naturalHeight]:null,
 style:{z:c.zIndex,transform:c.transform,willChange:c.willChange,opacity:c.opacity,filter:c.filter,blend:c.mixBlendMode,mask:c.maskImage,clip:c.clipPath,position:c.position,isolation:c.isolation}}});
return {dom,scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),kitchen:s.kitchenPresentationProgress}}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
def visit(b,shape,w,h,dpr):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 cdp=page.context.new_cdp_session(page);latest=[];cdp.on('LayerTree.layerTreeDidChange',lambda e:latest.__setitem__(slice(None),e.get('layers',[])))
 cdp.send('DOM.enable');cdp.send('LayerTree.enable')
 row={'shape':shape,'snapshots':[],'valid':False,'errors':errors}
 try:
  page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000);page.wait_for_function(READY,timeout=90000);page.wait_for_timeout(1000)
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
  stage=page.locator('#layered-stage').bounding_box()
  for label,point in [('parked',None),('pond',(485,610)),('desk',(1060,365)),('returned',None)]:
   if point:page.mouse.move(stage['x']+stage['width']*point[0]/1344,stage['y']+stage['height']*point[1]/756)
   elif label=='returned':page.mouse.move(2,2)
   page.wait_for_timeout(450)
   state=page.evaluate(STATE)
   assert state['scene']['nativeSelected'] and not state['scene']['failure'] and state['scene']['graphPrepares']==0 and state['kitchen']['earlyDirect']==35,state
   raw=list(latest);layers=[]
   for layer in raw:
    z={k:layer.get(k) for k in ['layerId','parentLayerId','backendNodeId','offsetX','offsetY','width','height','paintCount','drawsContent','transform']}
    try:
     if layer.get('backendNodeId'):
      n=cdp.send('DOM.describeNode',{'backendNodeId':layer['backendNodeId']})['node'];a=n.get('attributes',[]);z['node']={'tag':n['nodeName'],'attrs':dict(zip(a[::2],a[1::2]))}
    except Exception as e:z['nodeError']=str(e)[:200]
    try:z['reasons']=cdp.send('LayerTree.compositingReasons',{'layerId':layer['layerId']})
    except Exception as e:z['reasonError']=str(e)[:200]
    layers.append(z)
   drawn=[x for x in layers if x['drawsContent']]
   reason=Counter(r for x in drawn for r in x.get('reasons',{}).get('compositingReasons',[]))
   row['snapshots'].append({'label':label,'state':state,'layers':layers,'drawn':len(drawn),'total':len(layers),'drawnArea':sum(x['width']*x['height'] for x in drawn),'reasons':dict(reason)})
   print(shape,label,'DOM',len(state['dom']),'layers',len(layers),'drawn',len(drawn),'reasons',reason,flush=True)
   save()
  assert all(x['drawn']>0 for x in row['snapshots']) and not errors,errors
  row['valid']=True
 except Exception as e:row['error']=str(e)[:10000]
 finally:
  R['samples'].append(row);save();cdp.detach();page.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:visit(b,shape,w,h,dpr)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==2 and all(x['valid'] for x in R['samples']),[(x['shape'],x.get('error')) for x in R['samples']]

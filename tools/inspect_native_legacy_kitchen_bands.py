"""Read-only nested native kitchen consolidation opportunity, not FPS proof."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for

# Explicitly exclude all animated or on-click fade/rotate sources from
# kitchen-legacy-motion.js, all effect canvases, editor-only retired art,
# and any CSS special effects. Static authoring casts are not changed.
STATIC=['roof-trees','rear-fence','solar-hut','solar-roof','solar-panel','beacon-tower','beacon-light','roof-fence','dish-base','roof-stairs','stair-lantern','left-trailing-ivy','left-roof-garden','left-wisteria-crown','ledge-garden','ledge-flowers','portal-arch','portal-sconce','portal-globe','wall-lantern','golden-fern','right-wisteria-crown','grandfather-clock','clock-face','clock-left-weight','clock-right-weight']
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.parent.mkdir(parents=True,exist_ok=True);server=server_for(a.root.resolve())
out={'artifact':artifact(a.root),'physicalDeviceVerified':False}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=120000)
  rows=page.evaluate("""allow=>{const root=document.querySelector('#kitchen-sprites'),stage=document.querySelector('#layered-stage');if(stage.dataset.sceneV2!=='native-fallback'||!stage.sceneV2Stats()?.failure||root.hidden)throw Error('not terminal native');
  const base=root.getBoundingClientRect(),rs=getComputedStyle(root);
  const rows=[...root.children].map((e,i)=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),id=e.dataset.kitchenPart??e.dataset.motion??e.id??'';const z=s.zIndex==='auto'?0:Number(s.zIndex);
   const renderable=!e.hidden&&s.display!=='none'&&s.visibility==='visible'&&r.width>0&&r.height>0;
   const safe=renderable&&e.tagName==='IMG'&&allow.includes(id)&&s.opacity==='1'&&['filter','maskImage','clipPath','animationName','boxShadow'].every(k=>!s[k]||s[k]==='none')&&s.mixBlendMode==='normal'&&
    (s.transform==='none'||new DOMMatrixReadOnly(s.transform).isIdentity)&&
    (s.rotate==='none'||parseFloat(s.rotate)===0)&&
    (s.scale==='none'||s.scale.split(' ').every(v=>Number(v)===1))&&
    (s.translate==='none'||s.translate.split(' ').every(v=>parseFloat(v)===0));
   return {id:id||'root-child-'+i,i,z,kind:e.tagName,renderable,safe,hidden:e.hidden,opacity:s.opacity,box:[r.left-base.left,r.top-base.top,r.right-base.left,r.bottom-base.top],pixels:e.tagName==='IMG'?e.naturalWidth*e.naturalHeight:e.tagName==='CANVAS'?e.width*e.height:0};
  }).sort((a,b)=>a.z-b.z||a.i-b.i);
  return {mode:stage.dataset.sceneV2,rootZ:rs.zIndex,rootTransform:rs.transform,box:[base.width,base.height],rows};
  }""",STATIC)
  assert not errors,errors
  out.update(rows)
  # Strict contiguous only: every non-static visible source is a barrier.
  # Hidden authoring elements are also barriers as a conservative bound.
  def union(a,b):return [min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])]
  def area(a):return max(0,a[2]-a[0])*max(0,a[3]-a[1])
  runs=[];cur=[]
  def flush():
   if len(cur)>1:
    b=cur[0]['box']
    for r in cur[1:]:b=union(b,r['box'])
    runs.append({'ids':[r['id'] for r in cur],'box':b,'unionCssPixels':area(b),'sumCssPixels':sum(area(r['box']) for r in cur),'sourcePixels':sum(r['pixels'] for r in cur)})
   cur.clear()
  for r in rows['rows']:
   if not r['safe']:flush()
   else:cur.append(r)
  flush()
  out['strictContiguousRuns']=runs;out['potentialSaves']=sum(len(r['ids'])-1 for r in runs);out['renderable']=sum(r['renderable'] for r in rows['rows'])
  print(json.dumps({k:out[k] for k in ('mode','rootZ','rootTransform','renderable','potentialSaves','strictContiguousRuns')}),flush=True)
  browser.close()
finally:
 a.out.write_text(json.dumps(out,indent=2)+'\n');server.shutdown();server.server_close()

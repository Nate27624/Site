"""Offline workshop static plate feasibility, using exact staged art.
Build lossless PNGs in one browser visit and use only those files in fresh visits.
No runtime adapter or performance claim yet. Render the room to one presentation
canvas at a matched pose; animation/interaction tests precede the frozen still.
"""
import argparse,base64,hashlib,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,QUERY,ready,capture,diff
from renderer_acceptance import artifact,server_for

p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='e48ddd3732e8' and info['main_sha256']=='3818c29e7269dd859c8da089c992381417cff35cad22a907e47fcadc753a4b1d'
server=server_for(a.root.resolve())
ids=['lab-lining','lab-mat','server-rack','lab-shelf','lab-vials','lab-displays','lab-scope','lab-core','lab-bin','lab-shadow','lab-drawers','lab-bench','lab-tools','lab-ivy','lab-gear','lab-planter','lab-puppy']
fixed={'lab-lining','lab-mat','lab-vials','lab-bin','lab-shadow','lab-drawers','lab-planter'}
# Strict contiguous static depth runs, never bake a finite click impulse.
bands=[['lab-lining','lab-mat'],['lab-vials'],['lab-bin','lab-shadow','lab-drawers'],['lab-planter']]
assert fixed==set(sum(bands,[]))
assert all([ids.index(i) for i in b]==list(range(ids.index(b[0]),ids.index(b[-1])+1)) for b in bands)
asset_dir=a.root/'workshop-plane-lab';asset_dir.mkdir(exist_ok=False)
out={'artifact':info,'physicalDeviceVerified':False,'proof':'offline plates, one manually refreshed output, 3x offline plates and CSS snapped registration; no runtime adapter','static':sorted(fixed),'samples':[]}

# CSS placement is authored in percentages. Prove independent of viewport.
GEOMETRY="""ids=>{const stage=document.querySelector('#layered-stage'),s=stage.getBoundingClientRect(),rect=e=>e.getBoundingClientRect();return ids.map(id=>{const e=document.getElementById('layered-'+id),r=rect(e),c=getComputedStyle(e),unit=(v,n)=>Number.parseFloat(v)*n/100;
 const box=[unit(e.style.left,1344),unit(e.style.top,756),unit(e.style.width,1344),unit(e.style.height,756)];
 if(![e.style.left,e.style.top,e.style.width,e.style.height].every(x=>x.endsWith('%')))throw Error(id+' noncanonical placement '+JSON.stringify(e.style.cssText));
 if(!(e instanceof HTMLCanvasElement&&e.parentElement===stage&&!e.hidden&&c.visibility==='visible'&&c.opacity==='1'&&c.filter==='none'&&c.mixBlendMode==='normal'&&[c.transform,c.rotate,c.scale,c.translate,c.maskImage,c.clipPath].every((v,i)=>!v||v==='none'||i===0&&v==='matrix(1, 0, 0, 1, 0, 0)')))throw Error(id+' unsupported presentation '+JSON.stringify([c.visibility,c.opacity,c.transform,c.rotate,c.scale,c.translate,c.filter,c.maskImage,c.clipPath]));
 if(Math.max(Math.abs((r.left-s.left)*1344/s.width-box[0]),Math.abs((r.top-s.top)*756/s.height-box[1]),Math.abs(r.width*1344/s.width-box[2]),Math.abs(r.height*756/s.height-box[3]))>.15)throw Error(id+' layout mismatch');
 return {id,box,z:Number(c.zIndex),width:e.width,height:e.height,rect:r.toJSON(),visibility:e.style.visibility};});}"""
BAKE="""({bands,rows})=>{const by=new Map(rows.map(r=>[r.id,r]));return bands.map(ids=>{const rs=ids.map(id=>by.get(id)),l=Math.floor(Math.min(...rs.map(r=>r.box[0]))),t=Math.floor(Math.min(...rs.map(r=>r.box[1]))),r=Math.ceil(Math.max(...rs.map(r=>r.box[0]+r.box[2]))),b=Math.ceil(Math.max(...rs.map(r=>r.box[1]+r.box[3])));
 const c=document.createElement('canvas');c.width=(r-l)*3;c.height=(b-t)*3;const g=c.getContext('2d');g.scale(3,3);for(const row of rs){const [x,y,w,h]=row.box;g.drawImage(document.getElementById('layered-'+row.id),x-l,y-t,w,h)}return {ids,box:[l,t,r-l,b-t],png:c.toDataURL('image/png')};});}"""
FINGERPRINT="""ids=>Object.fromEntries(ids.map(id=>[id,document.getElementById('layered-'+id).toDataURL('image/png')]))"""
def fingerprints(page):
    return {k:hashlib.sha256(base64.b64decode(v.split(',')[1])).hexdigest() for k,v in page.evaluate(FINGERPRINT,sorted(fixed)).items()}
def freeze(page):
    page.evaluate("document.getAnimations().forEach(a=>a.pause())")
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def resume(page):
    page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def geometry(page):
    rows=page.evaluate(GEOMETRY,ids)
    assert all(x['z']<y['z'] for x,y in zip(rows,rows[1:])),rows
    return rows

# The prototype renderer receives already-baked images and live dynamic source
# canvases. No static draw on the second visit; only the four fixed PNG reads.
COMPOSE="""async({rows,plates})=>{const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect(),d=devicePixelRatio;
 const left=Math.floor(Math.min(...rows.map(x=>x.rect.left))),top=Math.floor(Math.min(...rows.map(x=>x.rect.top))),right=Math.ceil(Math.max(...rows.map(x=>x.rect.right))),bottom=Math.ceil(Math.max(...rows.map(x=>x.rect.bottom)));
 const chosen=new Set(rows.map(x=>'layered-'+x.id)),min=rows[0].z,max=rows.at(-1).z;
 // A source outside this room that intersects its presentation range must
 // not be moved below the composite. Invisible elements carry no pixels.
 const conflicts=[...s.children].filter(e=>{if(chosen.has(e.id))return false;const c=getComputedStyle(e),z=Number(c.zIndex),q=e.getBoundingClientRect();
 return Number.isFinite(z)&&z>=min&&z<=max&&!e.hidden&&c.visibility==='visible'&&c.display!=='none'&&Number(c.opacity)>0&&q.width>0&&q.height>0&&q.left<right&&q.right>left&&q.top<bottom&&q.bottom>top&&(e.matches('canvas,img,svg')||e.querySelector('canvas,img,svg')||c.backgroundImage!=='none');}).map(e=>e.id||e.className);
 if(conflicts.length)throw Error('outside order barriers '+JSON.stringify(conflicts));
 const cv=document.createElement('canvas');cv.width=Math.round((right-left)*d);cv.height=Math.round((bottom-top)*d);
 Object.assign(cv.style,{position:'absolute',left:(left-r.left)+'px',top:(top-r.top)+'px',width:(right-left)+'px',height:(bottom-top)+'px',zIndex:String(max),pointerEvents:'none'});
 cv.id='offline-workshop-plane-proof';cv.setAttribute('aria-hidden','true');const g=cv.getContext('2d');g.scale(cv.width/(right-left),cv.height/(bottom-top)); const snap=(x,y,w,h)=>{const l=Math.round(x),t=Math.round(y);return [l-left,t-top,Math.round(x+w)-l,Math.round(y+h)-t]};
 const covered=new Set(plates.flatMap(p=>p.ids));let dynamic=0,staticReads=0;
 for(const row of rows){const p=plates.find(p=>p.ids[0]===row.id);
 if(p){const im=new Image();im.src=p.url;await im.decode();const [x,y,w,h]=p.box;g.drawImage(im,...snap(r.left+x*r.width/1344,r.top+y*r.height/756,w*r.width/1344,h*r.height/756));staticReads++;}
 else if(!covered.has(row.id)){const q=row.rect;g.drawImage(document.getElementById('layered-'+row.id),...snap(q.left,q.top,q.width,q.height));dynamic++;}
 }
 document.getElementById('layered-'+rows.at(-1).id).after(cv);
 for(const row of rows)document.getElementById('layered-'+row.id).style.visibility='hidden';
 return {box:[left,top,right,bottom],pixelSize:[cv.width,cv.height],staticReads,dynamic,originalSurfaces:rows.length,presentedSurfaces:1};}"""
RESTORE="""rows=>{document.getElementById('offline-workshop-plane-proof').remove();for(const row of rows)document.getElementById('layered-'+row.id).style.visibility=row.visibility;}"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  bake=browser.new_page(viewport={'width':1344,'height':756},device_scale_factor=1);bake.add_init_script(GATE)
  ready(bake,server);freeze(bake);baseline_rows=geometry(bake);hashes=fingerprints(bake)
  plates=[]
  for i,r in enumerate(bake.evaluate(BAKE,{'bands':bands,'rows':baseline_rows})):
   raw=base64.b64decode(r.pop('png').split(',')[1]);name=f'plate-{i}.png'
   (asset_dir/name).write_bytes(raw);(a.out/name).write_bytes(raw)
   plates.append(dict(r,url=f'/workshop-plane-lab/{name}',sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw)))
  manifest={'artifact':info,'fixedSourceFingerprints':hashes,'sourceGeometry':[{k:r[k] for k in ('id','box','z','width','height')} for r in baseline_rows],'plates':plates}
  (a.out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');out['manifest']=manifest
  bake.close()
  for name,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2),('zoom-proxy',1396,719,2.75)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    ready(page,server)
    for pose in ('idle','gear'):
     if pose=='gear':
      gear=page.locator('#layered-lab-gear');b=gear.bounding_box();old=gear.evaluate('c=>c.toDataURL()')
      page.mouse.click(b['x']+b['width']*.5,b['y']+b['height']*.53)
      page.wait_for_function("old=>document.getElementById('layered-lab-gear').toDataURL()!==old",arg=old,timeout=10000)
      page.wait_for_timeout(300)
     freeze(page)
     rows=geometry(page);actual=[{k:r[k] for k in ('id','box','z','width','height')} for r in rows]
     assert actual==manifest['sourceGeometry'],(actual,manifest['sourceGeometry'])
     assert fingerprints(page)==hashes,'Fixed art changed in new visit or gear impulse'
     x=capture(page,a.out,f'{name}-{pose}-native')
     result=page.evaluate(COMPOSE,{'rows':rows,'plates':plates})
     assert result['staticReads']==4 and result['dynamic']==10 and result['presentedSurfaces']==1,result
     page.wait_for_timeout(180);y=capture(page,a.out,f'{name}-{pose}-one')
     l,t,r,b=result['box'];crop=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(r*dpr)),min(x.height,math.ceil(b*dpr)))
     cx,cy=x.crop(crop),y.crop(crop);cx.save(a.out/f'{name}-{pose}-native-close.png');cy.save(a.out/f'{name}-{pose}-one-close.png')
     page.evaluate(RESTORE,rows);assert geometry(page)==rows
     control=page.evaluate(COMPOSE,{'rows':rows,'plates':[]})
     assert control['dynamic']==17 and control['staticReads']==0
     page.wait_for_timeout(180);z=capture(page,a.out,f'{name}-{pose}-control')
     cz=z.crop(crop);cz.save(a.out/f'{name}-{pose}-control-close.png')
     page.evaluate(RESTORE,rows);assert geometry(page)==rows
     row={'shape':name,'pose':pose,'viewport':[w,h,dpr],'render':result,'full':diff(x,y),'close':diff(cx,cy),'controlFull':diff(x,z),'controlClose':diff(cx,cz),'offlineVsControlClose':diff(cy,cz),'errors':errors.copy()}
     out['samples'].append(row);print(row,flush=True);assert not errors,errors
     resume(page)
   finally:page.close();(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
  browser.close()
finally:server.shutdown();server.server_close();(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
assert len(out['samples'])==6

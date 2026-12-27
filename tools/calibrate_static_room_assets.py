"""Offline one-base + corrected moving effects proof. No per-frame static redraw.

Bake a single static image of all fourteen stationary workshop bodies and
foreground correction crops from one canonical browser. Fresh visits compose
only moving effects from the live source split, via Canvas2D source-atop.
Compare the actual browser screenshot against the exact current native pose.
"""
import argparse,base64,hashlib,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
from check_native_bistro_fidelity import GATE,QUERY,capture,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='56f4e4ddc663',info
server=server_for(a.root.resolve())
ids=['lab-lining','lab-mat','server-rack','lab-shelf','lab-vials','lab-displays','lab-scope','lab-core','lab-bin','lab-shadow','lab-drawers','lab-bench','lab-tools','lab-ivy','lab-gear','lab-planter','lab-puppy']
split=['server-rack','lab-shelf','lab-displays','lab-scope','lab-bench','lab-tools','lab-gear','lab-core']
fixed=['lab-lining','lab-mat','lab-vials','lab-bin','lab-shadow','lab-drawers','lab-planter']
out={'artifact':info,'physicalDeviceVerified':False,'proof':'one offline static image plus corrected transparent effects; static image is never redrawn during effect updates','samples':[]}
asset_dir=a.root/'static-base-lab';asset_dir.mkdir(exist_ok=False)
GEOMETRY="""ids=>{const stage=document.querySelector('#layered-stage'),s=stage.getBoundingClientRect(),rect=e=>e.getBoundingClientRect();return ids.map(id=>{const e=document.getElementById('layered-'+id),r=rect(e),c=getComputedStyle(e),unit=(v,n)=>Number.parseFloat(v)*n/100;
 const box=[unit(e.style.left,1344),unit(e.style.top,756),unit(e.style.width,1344),unit(e.style.height,756)];
 if(![e.style.left,e.style.top,e.style.width,e.style.height].every(x=>x.endsWith('%')))throw Error(id+' noncanonical placement '+JSON.stringify(e.style.cssText));
 if(!(e instanceof HTMLCanvasElement&&e.parentElement===stage&&!e.hidden&&c.visibility==='visible'&&c.opacity==='1'&&c.filter==='none'&&c.mixBlendMode==='normal'&&[c.transform,c.rotate,c.scale,c.translate,c.maskImage,c.clipPath].every((v,i)=>!v||v==='none'||i===0&&v==='matrix(1, 0, 0, 1, 0, 0)')))throw Error(id+' unsupported presentation '+JSON.stringify([c.visibility,c.opacity,c.transform,c.rotate,c.scale,c.translate,c.filter,c.maskImage,c.clipPath]));
 if(Math.max(Math.abs((r.left-s.left)*1344/s.width-box[0]),Math.abs((r.top-s.top)*756/s.height-box[1]),Math.abs(r.width*1344/s.width-box[2]),Math.abs(r.height*756/s.height-box[3]))>.15)throw Error(id+' layout mismatch');
 return {id,box,z:Number(c.zIndex),width:e.width,height:e.height,rect:r.toJSON(),visibility:e.style.visibility};});}"""
BAKE="""async({rows,split,fixed,adjusted})=>{const statics=[],effects=[],fingerprints={};
 for(const row of rows){const c=document.getElementById('layered-'+row.id);
  if(fixed.includes(row.id)){fingerprints[row.id]=c.toDataURL('image/png');statics.push({...row,box:adjusted[row.id]??row.box,image:c});}
  else if(split.includes(row.id)){const r=c.workshopSplitCapture(),body=new Image();body.src=r.body;await body.decode();
   fingerprints[row.id]=r.body;statics.push({...row,box:adjusted[row.id]??row.box,image:body});effects.push(row);}
  else effects.push(row);
 }
 const l=Math.floor(Math.min(...rows.map(r=>r.box[0]))),t=Math.floor(Math.min(...rows.map(r=>r.box[1]))),r=Math.ceil(Math.max(...rows.map(r=>r.box[0]+r.box[2]))),b=Math.ceil(Math.max(...rows.map(r=>r.box[1]+r.box[3]))),baseBox=[l,t,r-l,b-t];
 const canvas=box=>{const c=document.createElement('canvas');c.width=box[2]*3;c.height=box[3]*3;const g=c.getContext('2d');g.scale(3,3);return [c,g];};
 const paint=(g,list,box)=>{for(const row of list){const [x,y,w,h]=row.box;g.drawImage(row.image,x-box[0],y-box[1],w,h)}};
 const [base,g]=canvas(baseBox);paint(g,statics,baseBox);
 const fronts=[];
 for(const row of effects){const [x,y,w,h]=row.box;
  const fl=Math.floor(x)-1,ft=Math.floor(y)-1,fr=Math.ceil(x+w)+1,fb=Math.ceil(y+h)+1,box=[fl,ft,fr-fl,fb-ft];
  const above=statics.filter(s=>s.z>row.z&&s.box[0]<fr&&s.box[0]+s.box[2]>fl&&s.box[1]<fb&&s.box[1]+s.box[3]>ft);
  if(!above.length)continue;
  const [c,g]=canvas(box);paint(g,above,box);
  const alpha=g.getImageData(0,0,c.width,c.height).data;
  if(alpha.some((v,i)=>i%4===3&&v>0))fronts.push({id:row.id,ids:above.map(x=>x.id),box,png:c.toDataURL('image/png')});
 }
 return {base:{box:baseBox,png:base.toDataURL('image/png')},fronts,fingerprints,staticCount:statics.length,effectCount:effects.length};
}"""
COMPOSE="""async({rows,split,fixed,base,fronts})=>{
 const stage=document.querySelector('#layered-stage'),s=stage.getBoundingClientRect(),d=devicePixelRatio;
 const left=Math.floor(Math.min(...rows.map(x=>x.rect.left))),top=Math.floor(Math.min(...rows.map(x=>x.rect.top))),right=Math.ceil(Math.max(...rows.map(x=>x.rect.right))),bottom=Math.ceil(Math.max(...rows.map(x=>x.rect.bottom)));
 const chosen=new Set(rows.map(x=>'layered-'+x.id)),min=rows[0].z,max=rows.at(-1).z;
 const conflicts=[...stage.children].filter(e=>{if(chosen.has(e.id))return false;const c=getComputedStyle(e),z=Number(c.zIndex),q=e.getBoundingClientRect();
 return Number.isFinite(z)&&z>=min&&z<=max&&!e.hidden&&c.visibility==='visible'&&c.display!=='none'&&Number(c.opacity)>0&&q.width>0&&q.height>0&&q.left<right&&q.right>left&&q.top<bottom&&q.bottom>top&&(e.matches('canvas,img,svg')||e.querySelector('canvas,img,svg')||c.backgroundImage!=='none');}).map(e=>e.id||e.className);
 if(conflicts.length)throw Error('outside order barriers '+JSON.stringify(conflicts));
 const load=async url=>{const im=new Image();im.src=url;await im.decode();return im};
 const project=box=>{const [x,y,w,h]=box,l=Math.round(s.left+x*s.width/1344),t=Math.round(s.top+y*s.height/756);return [l,t,Math.round(s.left+(x+w)*s.width/1344)-l,Math.round(s.top+(y+h)*s.height/756)-t];};
 const snap=q=>{const l=Math.round(q.left),t=Math.round(q.top);return [l,t,Math.round(q.right)-l,Math.round(q.bottom)-t];};
 const b=await load(base.url),rb=project(base.box);b.id='offline-workshop-static-base';b.setAttribute('aria-hidden','true');
 Object.assign(b.style,{position:'absolute',left:rb[0]-s.left+'px',top:rb[1]-s.top+'px',width:rb[2]+'px',height:rb[3]+'px',zIndex:String(max),pointerEvents:'none'});
 const cv=document.createElement('canvas');cv.width=Math.round((right-left)*d);cv.height=Math.round((bottom-top)*d);
 Object.assign(cv.style,{position:'absolute',left:(left-s.left)+'px',top:(top-s.top)+'px',width:(right-left)+'px',height:(bottom-top)+'px',zIndex:String(max),pointerEvents:'none'});
 cv.id='offline-workshop-moving-effects';cv.setAttribute('aria-hidden','true');const g=cv.getContext('2d'),sx=cv.width/(right-left),sy=cv.height/(bottom-top);g.scale(sx,sy);
 let effectDraws=0,corrections=0;const hashes={};
 for(const row of rows){const c=document.getElementById('layered-'+row.id);
  if(fixed.includes(row.id)){hashes[row.id]=c.toDataURL('image/png');continue;}
  let effect=c;
  if(split.includes(row.id)){const cap=c.workshopSplitCapture();hashes[row.id]=cap.body;effect=await load(cap.effect);}
  const q=snap(row.rect),front=fronts.find(f=>f.id===row.id);
  if(front){
   const im=await load(front.url),f=project(front.box),tmp=document.createElement('canvas');tmp.width=Math.max(1,Math.round(q[2]*sx));tmp.height=Math.max(1,Math.round(q[3]*sy));const c2=tmp.getContext('2d');
   c2.drawImage(effect,0,0,tmp.width,tmp.height);c2.globalCompositeOperation='source-atop';
   c2.drawImage(im,(f[0]-q[0])*tmp.width/q[2],(f[1]-q[1])*tmp.height/q[3],f[2]*tmp.width/q[2],f[3]*tmp.height/q[3]);
   effect=tmp;corrections++;
  }
  g.drawImage(effect,q[0]-left,q[1]-top,q[2],q[3]);effectDraws++;
 }
 document.getElementById('layered-'+rows.at(-1).id).after(b,cv);
 for(const row of rows)document.getElementById('layered-'+row.id).style.visibility='hidden';
 return {box:[left,top,right,bottom],baseImage:1,movingSurfaces:1,presentedSurfaces:2,originalSurfaces:rows.length,effectDraws,corrections,hashes};
}"""
RESTORE="""rows=>{document.getElementById('offline-workshop-static-base').remove();document.getElementById('offline-workshop-moving-effects').remove();for(const row of rows)document.getElementById('layered-'+row.id).style.visibility=row.visibility;}"""
def raw(s):return base64.b64decode(s.split(',')[1])
def hashes(d):return {k:hashlib.sha256(raw(v)).hexdigest() for k,v in d.items()}
def ready(page):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&measure=workshop-bodies',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=60000)
 page.wait_for_function("ids=>ids.every(id=>typeof document.getElementById('layered-'+id).workshopSplitCapture==='function')",arg=split,timeout=15000)
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def resume(page):
 page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def geometry(page):
 rows=page.evaluate(GEOMETRY,ids);assert [r['z'] for r in rows]==sorted(r['z'] for r in rows)
 return rows
def calibrate(metrics,rows,base):
 # Fit one canonical position for every static body edge. The native
 # browser snaps each CSS source independently, while the baked base's
 # edges snap once. Fit across representative DPI/viewport shapes and
 # limit adjustments to a sub-logical-pixel position delta.
 result={}
 for row in rows:
  if row['id'] not in fixed+split:continue
  target=[]
  for axis in (0,1):
   fit=[]
   for end in (False,True):
    original=row['box'][axis]+(row['box'][axis+2] if end else 0)
    values=[]
    for m in metrics:
     sr=m['stage'];screen_origin=sr['left' if axis==0 else 'top'];scale=sr['width' if axis==0 else 'height']/(1344 if axis==0 else 756)
     b0=math.floor(screen_origin+base[axis]*scale+.5);b1=math.floor(screen_origin+(base[axis]+base[axis+2])*scale+.5)
     native=m['rows'][row['id']]['rect'];edge=native['right' if axis==0 and end else 'left' if axis==0 else 'bottom' if end else 'top']
     snapped=math.floor(edge+.5)
     values.append(base[axis]+(snapped-b0)*base[axis+2]/(b1-b0))
    mean=sum(values)/len(values);fit.append(max(original-.6,min(original+.6,mean)))
   target.append(fit)
  result[row['id']]=[target[0][0],target[1][0],target[0][1]-target[0][0],target[1][1]-target[1][0]]
 return result
def write_asset(item,name):
 png=raw(item.pop('png'));source=Image.open(BytesIO(png)).convert('RGBA')
 buffer=BytesIO();source.save(buffer,format='WEBP',lossless=True,method=6,exact=True);data=buffer.getvalue()
 assert Image.open(BytesIO(data)).convert('RGBA').tobytes()==source.tobytes()
 name=name.replace('.png','.webp');(asset_dir/name).write_bytes(data);(a.out/name).write_bytes(data)
 return dict(item,url='/static-base-lab/'+name,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),pngSHA=hashlib.sha256(png).hexdigest(),size=list(source.size))
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  # Collect real layout measurements from two target desktop shapes. No
  # separate runtime assets: one common image is fitted and checked against
  # a third held-out DPI/viewport shape.
  metrics=[]
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   visit=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);visit.add_init_script(GATE)
   ready(visit);freeze(visit);actual=geometry(visit)
   sr=visit.locator('#layered-stage').evaluate('s=>s.getBoundingClientRect().toJSON()')
   metrics.append({'shape':shape,'stage':sr,'rows':{r['id']:r for r in actual}});visit.close()
  page=browser.new_page(viewport={'width':1344,'height':756},device_scale_factor=1);page.add_init_script(GATE)
  ready(page);freeze(page);rows=geometry(page)
  l=math.floor(min(r['box'][0] for r in rows));t=math.floor(min(r['box'][1] for r in rows));rr=math.ceil(max(r['box'][0]+r['box'][2] for r in rows));bb=math.ceil(max(r['box'][1]+r['box'][3] for r in rows))
  adjusted=calibrate(metrics,rows,[l,t,rr-l,bb-t]);out['calibration']=adjusted
  baked=page.evaluate(BAKE,{'rows':rows,'split':split,'fixed':fixed,'adjusted':adjusted});assert baked['staticCount']==15 and baked['effectCount']==10
  raw_bodies=baked.pop('fingerprints');fingerprint=hashes(raw_bodies);base=write_asset(baked['base'],'base.png')
  # Small original source bodies for lazy on-demand hit/depth alpha. They
  # are not extra presentation surfaces and remain RGBA identical.
  body_assets=[write_asset({'id':id,'png':raw_bodies[id]},f'body-{id}.png') for id in split]
  fronts=[write_asset(f,f'foreground-{f["id"]}.png') for f in baked['fronts']]
  manifest={'base':base,'fronts':fronts,'bodies':body_assets,'staticHashes':fingerprint,'sourceGeometry':[{k:r[k] for k in ('id','box','z','width','height')} for r in rows],'staticCount':15,'dynamicCount':10,'adjustedStaticBoxes':adjusted}
  out['manifest']=manifest;(a.out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');page.close()
  for name,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2),('holdout',1396,719,2.75)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    ready(page)
    for pose in ('idle','gear','bench'):
     if pose!='idle':
      id='lab-gear' if pose=='gear' else 'lab-bench';fx,fy=(.5,.53) if pose=='gear' else (.64,.75)
      r=page.locator('#layered-'+id).bounding_box()
      page.mouse.click(r['x']+r['width']*fx,r['y']+r['height']*fy)
      page.wait_for_function("id=>{const s=document.getElementById('layered-'+id).workshopSplitCapture();return s.age>=0&&s.age<1.0}",arg=id,timeout=10000)
      page.wait_for_timeout(120)
     freeze(page);rows=geometry(page);assert [{k:r[k] for k in ('id','box','z','width','height')} for r in rows]==manifest['sourceGeometry']
     x=capture(page,a.out,f'{name}-{pose}-native')
     rendered=page.evaluate(COMPOSE,{'rows':rows,'split':split,'fixed':fixed,'base':base,'fronts':fronts})
     assert hashes(rendered.pop('hashes'))==fingerprint and rendered['presentedSurfaces']==2 and rendered['effectDraws']==10
     page.wait_for_timeout(180);y=capture(page,a.out,f'{name}-{pose}-static')
     l,t,r,b=rendered['box'];crop=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(r*dpr)),min(x.height,math.ceil(b*dpr)))
     cx,cy=x.crop(crop),y.crop(crop);cx.save(a.out/f'{name}-{pose}-native-close.png');cy.save(a.out/f'{name}-{pose}-static-close.png')
     page.evaluate(RESTORE,rows);assert geometry(page)==rows
     sample={'shape':name,'pose':pose,'render':rendered,'full':diff(x,y),'close':diff(cx,cy),'errors':errors.copy()}
     out['samples'].append(sample);print(sample,flush=True);assert not errors and sample['full']['mean']<.25 and sample['close']['mean']<3.5 and sample['close']['fractionAbove10']<.15, sample
     resume(page)
   finally:page.close();(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
  browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n');server.shutdown();server.server_close()
assert len(out['samples'])==9

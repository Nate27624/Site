"""Bake small immutable source bodies into one lossless atlas, compose each
coherent band once at actual viewport registration, never paint static art
again for movement or click poses. Compare native vs three exact geometry
policies; one policy must pass every shape/pose, without relaxing fidelity.
"""
import argparse,base64,hashlib,json,math
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,QUERY,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='f98a04551d80',info
server=server_for(a.root.resolve());out={'artifact':info,'physicalDeviceVerified':False,'samples':[],'manifests':{}}
asset_dir=a.root/'viewport-static-atlas-lab';asset_dir.mkdir(exist_ok=False)
rooms={'workshop': {'ids': ['lab-lining', 'lab-mat', 'server-rack', 'lab-shelf', 'lab-vials', 'lab-displays', 'lab-scope', 'lab-core', 'lab-bin', 'lab-shadow', 'lab-drawers', 'lab-bench', 'lab-tools', 'lab-ivy', 'lab-gear', 'lab-planter', 'lab-puppy'], 'split': ['server-rack', 'lab-shelf', 'lab-displays', 'lab-scope', 'lab-bench', 'lab-tools', 'lab-gear', 'lab-core'], 'fixed': ['lab-lining', 'lab-mat', 'lab-vials', 'lab-bin', 'lab-shadow', 'lab-drawers', 'lab-planter'], 'poses': ['idle', 'lab-gear', 'lab-bench']}, 'study': {'ids': ['study-lamp', 'desk-lamp', 'desk-keys', 'study-books', 'desk-mug', 'crystal-cabinet', 'cabinet-drawer-0', 'cabinet-drawer-1', 'cabinet-globe'], 'split': ['study-lamp', 'desk-lamp', 'desk-keys', 'desk-mug', 'cabinet-globe'], 'fixed': ['crystal-cabinet'], 'poses': ['idle', 'desk-lamp', 'desk-mug']}}
GEOMETRY="""ids=>{const s=document.querySelector('#layered-stage'),base=s.getBoundingClientRect();const rows=ids.map(id=>{
 const e=document.getElementById('layered-'+id),r=e.getBoundingClientRect(),c=getComputedStyle(e);
 if(e.hidden||e.parentElement!==s||c.visibility!=='visible'||c.opacity!=='1'||c.filter!=='none'||c.mixBlendMode!=='normal'||c.transform!=='matrix(1, 0, 0, 1, 0, 0)')throw Error(id+' unsupported style');
 return {id,z:Number(c.zIndex),width:e.width,height:e.height,rect:r.toJSON(),visibility:e.style.visibility};});
 const chosen=new Set(ids.map(id=>'layered-'+id)),min=rows[0].z,max=rows.at(-1).z,l=Math.min(...rows.map(r=>r.rect.left)),t=Math.min(...rows.map(r=>r.rect.top)),rr=Math.max(...rows.map(r=>r.rect.right)),b=Math.max(...rows.map(r=>r.rect.bottom));
 const barriers=[...s.children].filter(e=>{if(chosen.has(e.id))return false;const c=getComputedStyle(e),z=Number(c.zIndex),q=e.getBoundingClientRect();return Number.isFinite(z)&&z>=min&&z<=max&&!e.hidden&&c.visibility==='visible'&&c.display!=='none'&&Number(c.opacity)>0&&q.width>0&&q.height>0&&q.left<rr&&q.right>l&&q.top<b&&q.bottom>t&&(e.matches('canvas,img,svg')||e.querySelector('canvas,img,svg')||c.backgroundImage!=='none');}).map(e=>e.id||e.className);
 if(barriers.length)throw Error('outside order barriers '+JSON.stringify(barriers));return rows;}"""
CAPTURE="""({split,fixed})=>Object.fromEntries([...split,...fixed].map(id=>{const c=document.getElementById('layered-'+id);return [id,split.includes(id)?(c.authoredSplitCapture||c.workshopSplitCapture)().body:c.toDataURL('image/png')]}))"""
COMPOSE="""async({room,rows,split,fixed,manifest,placement})=>{
 const stage=document.querySelector('#layered-stage'),s=stage.getBoundingClientRect(),d=devicePixelRatio,max=rows.at(-1).z;
 const key=room+':'+placement;
 const cache=window.viewportStaticAtlasCache??=new Map();
 let p=cache.get(key);
 const round=placement==='css'?Math.round:placement==='device'?v=>Math.round(v*d)/d:v=>v;
 const lower=placement==='css'?Math.floor:v=>Math.floor(v*d)/d,upper=placement==='css'?Math.ceil:v=>Math.ceil(v*d)/d;
 const box=r=>{const l=round(r.left),t=round(r.top);return [l,t,round(r.right)-l,round(r.bottom)-t]};
 const left=lower(Math.min(...rows.map(x=>x.rect.left))),top=lower(Math.min(...rows.map(x=>x.rect.top))),right=upper(Math.max(...rows.map(x=>x.rect.right))),bottom=upper(Math.max(...rows.map(x=>x.rect.bottom)));
 const [W,H]=[Math.round((right-left)*d),Math.round((bottom-top)*d)],sx=W/(right-left),sy=H/(bottom-top);
 const load=async url=>{const im=new Image();im.src=url;await im.decode();return im;};
 const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 const style=(c,id)=>{c.id=id;c.setAttribute('aria-hidden','true');Object.assign(c.style,{position:'absolute',left:(left-s.left)+'px',top:(top-s.top)+'px',width:(right-left)+'px',height:(bottom-top)+'px',zIndex:String(max),pointerEvents:'none'});};
 const geom=JSON.stringify(rows.map(r=>[r.id,r.z,r.width,r.height,box(r.rect)]));
 if(!p){
  const im=await load(manifest.url),bodies=new Map();
  for(const e of manifest.bodies)bodies.set(e.id,await createImageBitmap(im,...e.rect));
  const base=make(W,H),g=base.getContext('2d');style(base,'viewport-static-base');
  // Canonical art is decoded once. Exactly one fixed paint for this
  // viewport, at each native source's actual registration.
  const statics=rows.filter(r=>bodies.has(r.id));
  const paint=(g,r,x,y,scaleX,scaleY)=>{const [l,t,w,h]=box(r.rect);g.drawImage(bodies.get(r.id),(l-x)*scaleX,(t-y)*scaleY,w*scaleX,h*scaleY)};
  for(const r of statics)paint(g,r,left,top,sx,sy);
  const fronts=new Map();
  for(const r of rows){
   if(fixed.includes(r.id))continue;
   const [l,t,w,h]=box(r.rect),above=statics.filter(q=>q.z>r.z&&q.rect.left<r.rect.right&&q.rect.right>r.rect.left&&q.rect.top<r.rect.bottom&&q.rect.bottom>r.rect.top);
   if(!above.length)continue;
   // Same target geometry as base, resample each source body once.
   const c=make(Math.max(1,Math.round(w*sx)),Math.max(1,Math.round(h*sy))),x=c.getContext('2d');
   for(const q of above)paint(x,q,l,t,c.width/w,c.height/h);
   fronts.set(r.id,c);
  }
  for(const b of bodies.values())b.close();
  p={base,fronts,geom,builds:1};cache.set(key,p);
 }else if(p.geom!==geom)throw Error('Unexpected painter geometry changed during pose');
 const dyn=make(W,H),g=dyn.getContext('2d');style(dyn,'viewport-static-dynamic');
 for(const r of rows){
  if(fixed.includes(r.id))continue;
  const c=document.getElementById('layered-'+r.id),[l,t,w,h]=box(r.rect);
  let image=split.includes(r.id)?await load((c.authoredSplitCapture||c.workshopSplitCapture)().effect):c;
  if(p.fronts.has(r.id)){
   const f=p.fronts.get(r.id),tmp=make(f.width,f.height),x=tmp.getContext('2d');
   x.drawImage(image,0,0,tmp.width,tmp.height);x.globalCompositeOperation='source-atop';x.drawImage(f,0,0);image=tmp;
  }
  g.drawImage(image,(l-left)*sx,(t-top)*sy,w*sx,h*sy);
 }
 document.getElementById('layered-'+rows.at(-1).id).after(p.base,dyn);
 for(const r of rows)document.getElementById('layered-'+r.id).style.visibility='hidden';
 return {box:[left,top,right,bottom],builds:p.builds,baseBacking:[W,H],corrections:p.fronts.size};
}"""
RESTORE="""rows=>{document.getElementById('viewport-static-base').remove();document.getElementById('viewport-static-dynamic').remove();for(const r of rows)document.getElementById('layered-'+r.id).style.visibility=r.visibility;}"""
def raw(s):return base64.b64decode(s.split(',')[1])
def hashes(d):return {k:hashlib.sha256(raw(v)).hexdigest() for k,v in d.items()}
def ready(page,room):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&measure={room}-bodies',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=90000)
 page.wait_for_function("ids=>ids.every(id=>typeof (document.getElementById('layered-'+id)?.authoredSplitCapture||document.getElementById('layered-'+id)?.workshopSplitCapture)==='function')",arg=rooms[room]['split'],timeout=30000)
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def resume(page):page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def shot(page):return Image.open(BytesIO(page.screenshot(scale='device',timeout=30000))).convert('RGB')
def act(page,pose):
 if pose=='idle':return
 if pose=='hover':
  r=page.locator('#layered-observatory-library').bounding_box();page.mouse.move(r['x']+r['width']*.45,r['y']+r['height']*.35);page.wait_for_timeout(400);return
 fx,fy={'observatory-library':(.45,.35),'open-journal':(.5,.35),'garden-glass':(.5,.2),'garden-vines':(.55,.65),'tea-light':(.53,.32),'lab-gear':(.5,.5),'lab-bench':(.4,.7),'desk-lamp':(.5,.5),'desk-mug':(.5,.65)}[pose]
 r=page.locator('#layered-'+pose).bounding_box()
 for x,y in [(fx,fy),(.5,.5),(.3,.4),(.7,.4),(.2,.6),(.8,.6),(.5,.8),(.5,.3)]:
  page.mouse.click(r['x']+r['width']*x,r['y']+r['height']*y)
  try:
   page.wait_for_function("id=>{const e=document.getElementById('layered-'+id),s=(e.authoredSplitCapture||e.workshopSplitCapture)();return s.age>=0&&s.age<1.0}",arg=pose,timeout=1200);page.wait_for_timeout(120);return
  except Exception:pass
 raise AssertionError('no trusted click '+pose)
def atlas(room,bodies):
 ims={id:Image.open(BytesIO(raw(data))).convert('RGBA') for id,data in bodies.items()}
 # One small packed image for all authored bodies; slices RGBA exact.
 width=1024;x=y=1;maxrow=0;entries=[]
 for id,im in ims.items():
  w,h=im.size
  if x+w+1>width:x=1;y+=maxrow+2;maxrow=0
  entries.append({'id':id,'rect':[x,y,w,h]});x+=w+2;maxrow=max(maxrow,h)
 packed=Image.new('RGBA',(width,y+maxrow+1))
 for e in entries:packed.paste(ims[e['id']],tuple(e['rect'][:2]))
 buffer=BytesIO();packed.save(buffer,format='WEBP',lossless=True,method=6,exact=True);data=buffer.getvalue();decoded=Image.open(BytesIO(data)).convert('RGBA')
 for e in entries:
  x,y,w,h=e['rect'];assert decoded.crop((x,y,x+w,y+h)).tobytes()==ims[e['id']].tobytes(),e
 name=room+'-bodies.webp';(asset_dir/name).write_bytes(data);(a.out/name).write_bytes(data)
 return {'url':'/viewport-static-atlas-lab/'+name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'size':list(packed.size),'bodies':entries,'hashes':hashes(bodies)}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for room,config in rooms.items():
   page=browser.new_page(viewport={'width':1344,'height':756},device_scale_factor=1);page.add_init_script(GATE);ready(page,room);freeze(page)
   manifest=atlas(room,page.evaluate(CAPTURE,{k:config[k] for k in ['split','fixed']}));out['manifests'][room]=manifest; assert manifest['hashes']==json.loads((Path(__file__).resolve().parents[1]/'assets/layered'/f'{room}-static-effects'/'provenance.json').read_text())['staticHashes'],room;page.close()
   for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
    page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
     ready(page,room)
     for pose in config['poses']:
      act(page,pose);freeze(page);rows=page.evaluate(GEOMETRY,config['ids'])
      assert hashes(page.evaluate(CAPTURE,{k:config[k] for k in ['split','fixed']}))==manifest['hashes']
      x=shot(page);assert not errors,errors
      for placement in ['css']:
       p=page.evaluate(COMPOSE,{'room':room,'rows':rows,'split':config['split'],'fixed':config['fixed'],'manifest':manifest,'placement':placement})
       assert p['builds']==1
       page.wait_for_timeout(150);y=shot(page)
       l,t,r,b=p['box'];crop=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(r*dpr)),min(x.height,math.ceil(b*dpr)))
       cx,cy=x.crop(crop),y.crop(crop);cx.save(a.out/f'{room}-{shape}-{pose}-{placement}-native-close.png');cy.save(a.out/f'{room}-{shape}-{pose}-{placement}-atlas-close.png')
       page.evaluate(RESTORE,rows);assert page.evaluate(GEOMETRY,config['ids'])==rows
       metrics={'room':room,'shape':shape,'pose':pose,'placement':placement,'render':p,'full':diff(x,y),'close':diff(cx,cy),'errors':errors.copy()}
       metrics['pass']=not errors and metrics['full']['mean']<.25 and metrics['close']['mean']<3.5 and metrics['close']['fractionAbove10']<.15
       out['samples'].append(metrics);print(room,shape,pose,placement,metrics['close'],metrics['pass'],flush=True)
      resume(page)
    finally:page.close();(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
  browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n');server.shutdown();server.server_close()
assert len(out['samples'])==12
qualified=[m for m in ['css'] if all(r['pass'] for r in out['samples'] if r['placement']==m)]
out['qualified']=qualified;(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n');assert qualified,'No single atlas registration passed across both rooms and shapes'

"""Capture actual native fridge/pan artwork with offline transparent source proof.

A deterministic RAF driver advances the original kitchen, using real trusted
clicks. It never modifies the authored drawing, timers, textures or actions.
Verify that extracting the source to the world painter slot does not change
visible overlap. Output a guarded atlas and the native action/registration
evidence; integration is separately gated.
"""
import base64,hashlib,io,json,math,sys
from pathlib import Path
from datetime import datetime,timezone
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY

root,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
assert artifact(root)['revision']=='66848c480d9c'
s=server_for(root)
driver="""()=>{
 const raf=window.requestAnimationFrame.bind(window),caf=window.cancelAnimationFrame.bind(window);
 let manual=false,stamp=0,id=0;const pending=new Map();
 window.requestAnimationFrame=fn=>{const key=++id,entry={fn,native:null};pending.set(key,entry);
 if(!manual)entry.native=raf(t=>{if(manual)return;pending.delete(key);fn(t);});return key};
 window.cancelAnimationFrame=key=>{const entry=pending.get(key);if(entry?.native!==null&&entry?.native!==undefined)caf(entry.native);pending.delete(key)};
 window.freezeKitchen=()=>{manual=true;stamp=performance.now();for(const {native} of pending.values())if(native!==null)caf(native);return stamp};
 window.stepKitchen=ms=>{if(!manual)throw Error('Manual clock not initialized');stamp+=ms;const run=[...pending.entries()];for(const [key] of run){const entry=pending.get(key);if(!entry)continue;pending.delete(key);entry.fn(stamp)}return stamp};
}"""
capture="""name=>{
 const k=document.querySelector('#arched-kitchen'),stage=document.querySelector('#layered-stage'),root=document.querySelector('#kitchen-sprites'),c=k.querySelector('[data-kitchen-part='+name+']');
 if(!c||c.hidden||getComputedStyle(c).visibility==='hidden'||getComputedStyle(c).opacity!=='1')throw Error('Missing visible native source '+name);
 const b=c.getBoundingClientRect(),r=stage.getBoundingClientRect(),p=k.getBoundingClientRect();
 const [x,y,w,h]=c.atlasBox,[u,v]=c.style.transformOrigin.split(' ').map(parseFloat);
 const raw=c.toDataURL().split(',')[1],copy=document.createElement('canvas');copy.width=c.width;copy.height=c.height;
 const g=copy.getContext('2d');g.filter=getComputedStyle(k).filter;g.drawImage(c,0,0);
 return {id:name,box:[p.x-r.x+(x-42)*p.width/488,p.y-r.y+(y-118)*p.height/388,w*p.width/488,h*p.height/388],
       raw,filtered:copy.toDataURL().split(',')[1],pivot:[Number.isFinite(u)?u/100:.5,Number.isFinite(v)?v/100:.5],
       angle:parseFloat(c.style.rotate)||0,atlasBox:c.atlasBox,size:[c.width,c.height],filter:getComputedStyle(k).filter,rootZ:getComputedStyle(root).zIndex};
}"""
def decode(a):return Image.open(io.BytesIO(base64.b64decode(a))).convert('RGBA')
def delta(a,b):
 d=ImageChops.difference(a.convert('RGB'),b.convert('RGB'));mx=ImageChops.lighter(ImageChops.lighter(*d.split()[:2]),d.split()[2])
 return {'mean':sum(ImageStat.Stat(d).mean)/3,'over10':sum(mx.histogram()[11:])/(a.width*a.height),'peak':max(v for _,v in d.getextrema())}
def ease(u):return u*u*(3-2*u)
def inverse(p):
 l,h=0.,1.
 for _ in range(40):
  m=(l+h)/2
  if ease(m)<p:l=m
  else:h=m
 return (l+h)/2
rows=[];placements=[];pan_rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome');q=b.new_page(viewport={'width':1400,'height':862},device_scale_factor=1.5)
  q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.add_init_script('('+driver+')()')
  errs=[];q.on('pageerror',lambda e:errs.append(str(e)))
  q.goto(f'http://127.0.0.1:{s.server_port}/?{QUERY}');q.wait_for_function(READY,timeout=120000)
  q.wait_for_timeout(1500);q.evaluate("""()=>{const k=document.querySelector('#arched-kitchen');if(k.bistroCompositeStats?.().members)k.bistroCompositeInspectNative();document.getAnimations().forEach(a=>a.pause());window.freezeKitchen();window.stepKitchen(60)}""")
  # Trusted clicks still reach the original scene; hide only the avatar
  # and its transient effects in source-art screenshots. The first proof
  # showed exact pans but a blinking/rotating avatar changed comparison
  # pixels. Player overlap is verified separately by runtime replays.
  q.add_style_tag(content='#layered-player,#layered-player-fx{visibility:hidden!important}')
  k=q.locator('#arched-kitchen').bounding_box();stage=q.locator('#layered-stage').bounding_box()
  assert k and stage
  def click(x,y):q.mouse.click(k['x']+(x-42)*k['width']/488,k['y']+(y-118)*k['height']/388)
  def step(ms):q.evaluate('ms=>window.stepKitchen(ms)',ms)
  def source(name):return q.evaluate(capture,name)
  def shot(box):
   img=Image.open(io.BytesIO(q.screenshot())).convert('RGB');x,y,w,h=box
   return img.crop(tuple(round(v*1.5) for v in [stage['x']+x-8,stage['y']+y-8,stage['x']+x+w+8,stage['y']+y+h+8]))
  def prove_placement(row,label):
   # Move only this original source past the nested kitchen stack. Both
   # versions use the exact original canvas and CSS transform/filter.
   a=shot(row['box'])
   q.evaluate("""row=>{
    const k=document.querySelector('#arched-kitchen'),r=document.querySelector('#kitchen-sprites'),c=k.querySelector('[data-kitchen-part='+row.id+']'),copy=document.createElement('canvas');
    copy.id='world-kitchen-proof';copy.width=c.width;copy.height=c.height;copy.getContext('2d').drawImage(c,0,0);
    const [x,y,w,h]=row.box;Object.assign(copy.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',zIndex:'120',pointerEvents:'none',
     filter:getComputedStyle(k).filter,transformOrigin:c.style.transformOrigin,rotate:c.style.rotate});
    c.style.opacity='0';r.after(copy);
   }""",row)
   b=shot(row['box']);q.evaluate("""id=>{document.querySelector('#world-kitchen-proof').remove();document.querySelector('[data-kitchen-part='+id+']').style.removeProperty('opacity')}""",row['id'])
   diff=delta(a,b);a.save(out/(label+'-native.png'));b.save(out/(label+'-moved.png'));placements.append({'label':label,**diff});return diff
  closed=source('refrigerator-door');assert decode(closed['raw']).getbbox() is None, 'Fridge did not start closed'
  for i in range(33):
   if i==0:row=closed
   else:
    # Native auto-closes at 3.3s, finishing after .72s. Reset to a
    # guaranteed paint slot, then click and step to the exact eased age.
    step(4500);assert decode(source('refrigerator-door')['raw']).getbbox() is None
    click(465,321);age=650*inverse(i/32);step(age)
    row=source('refrigerator-door');assert decode(row['raw']).getbbox(),(i,age)
   row['progress']=i/32
   if i in (8,16,24,32):
    result=prove_placement(row,'fridge-'+str(i));print('fridge placement',i,result,flush=True)
   rows.append(row)
  # Actual auto-close and reduced-motion toggles are separately exercised
  # during runtime integration. Here record that authored closing clears.
  step(4500);assert decode(source('refrigerator-door')['raw']).getbbox() is None
  for i in range(4):
   r=source('hanging-pan-'+str(i));assert abs(r['angle'])<.01
   x,y,w,h=r['atlasBox'];click(x+w*.5,y+h*.48);step(140);swing=source(r['id'])
   assert abs(swing['angle'])>1,(i,swing['angle'])
   # CSS rotates the whole transparent sprite around the original hook;
   # raw source pixels must be unchanged, shadow included.
   assert decode(r['raw']).tobytes()==decode(swing['raw']).tobytes(),i
   print('pan placement',i,prove_placement(swing,'pan-'+str(i)),flush=True)
   r['swingAngle']=swing['angle'];pan_rows.append(r);step(3500)
  assert not errs,errs
  b.close()
finally:
 s.shutdown();s.server_close()
assert all(r['rootZ']=='120' for r in rows+pan_rows)
assert all(r['size']==rows[0]['size'] for r in rows)
assert all(r['box']==rows[0]['box'] for r in rows), 'Unstable original projection'
# Pack the exact captured filter result (which includes authored shadow and
# texture), not a new illustration. Alpha safety guard avoids neighbor bleed.
def pack(entries,name,cols):
 w,h=entries[0]['size'];cw,ch=w+2,h+2
 im=Image.new('RGBA',(cols*cw,math.ceil(len(entries)/cols)*ch));meta=[]
 for i,e in enumerate(entries):
  assert e['size']==[w,h]
  f=decode(e.pop('filtered'));raw=decode(e.pop('raw'));x=(i%cols)*cw+1;y=(i//cols)*ch+1
  assert f.size==(w,h)==raw.size
  im.paste(f,(x,y));assert im.crop((x,y,x+w,y+h)).tobytes()==f.tobytes()
  e.update(cell=[x,y,w,h],rawSha256=hashlib.sha256(raw.tobytes()).hexdigest());meta.append(e)
 path=out/name;im.save(path,optimize=True);return {'size':list(im.size),'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'entries':meta}
fridge=pack(rows,'fridge-atlas.png',6)
pans=[]
for i,r in enumerate(pan_rows):pans.append(pack([r],f'pan-{i}.png',1))
report={'referenceRevision':'66848c480d9c','fridge':fridge,'pans':pans,'placements':placements}
(out/'kitchen-actor-proof.json').write_text(json.dumps(report,indent=2)+'\n')
print('Native source extraction',placements,'fridge atlas bytes',fridge['bytes'],flush=True)
# If a source crosses an authored later sibling, do not promote. The
# reference screenshots are retained to diagnose exact painter overlap.
assert max(r['mean'] for r in placements)<1 and max(r['over10'] for r in placements)<.02,placements

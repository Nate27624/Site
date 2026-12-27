"""Exact study body/effect source proof and actual room painter-order inventory."""
import argparse,json,base64,hashlib
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,QUERY,diff,capture
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='a60864fd2ba5',info
server=server_for(a.root.resolve())
split=['study-lamp','desk-lamp','desk-keys','desk-mug','cabinet-globe','desk-keyboard-left','study-palm','balcony-palm']
study=['study-lamp','desk-lamp','desk-keys','study-books','desk-mug','wall-vault','crystal-cabinet','cabinet-drawer-0','cabinet-drawer-1','cabinet-globe','study-balustrade','study-palm','gallery-print','hanging-pot','desk-keyboard-left','study-rug','monitor-glow','desk-succulent','portrait']
fixed=['gallery-print','study-rug','crystal-cabinet']
report={'artifact':info,'physicalDeviceVerified':False,'samples':[],'bodyHashes':{},'fixedHashes':{},'inventory':[]}
def raw(s):return base64.b64decode(s.split(',')[1])
def rgba(s):return Image.open(BytesIO(raw(s))).convert('RGBA')
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def resume(page):
 page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def inventory(page,shape):
 data=page.evaluate("""ids=>{const stage=document.querySelector('#layered-stage'),r=stage.getBoundingClientRect();
 const row=e=>{const c=getComputedStyle(e),q=e.getBoundingClientRect();return {id:e.id,tag:e.tagName,z:Number(c.zIndex),visible:!e.hidden&&c.visibility==='visible'&&c.display!=='none'&&Number(c.opacity)>0,box:[(q.left-r.left)*1344/r.width,(q.top-r.top)*756/r.height,q.width*1344/r.width,q.height*756/r.height],source:[e.width??null,e.height??null],parent:e.parentElement.id,transform:c.transform,opacity:c.opacity};};
 const sources=ids.map(id=>row(document.getElementById('layered-'+id))),l=Math.min(...sources.map(s=>s.box[0])),t=Math.min(...sources.map(s=>s.box[1])),rr=Math.max(...sources.map(s=>s.box[0]+s.box[2])),b=Math.max(...sources.map(s=>s.box[1]+s.box[3])),min=Math.min(...sources.map(s=>s.z)),max=Math.max(...sources.map(s=>s.z));
 const outsiders=[...stage.children].filter(e=>!ids.includes(e.id.replace('layered-',''))&&(e.matches('canvas,img,svg')||e.querySelector('canvas,img,svg'))).map(row).filter(s=>s.visible&&s.z>=min&&s.z<=max&&s.box[0]<rr&&s.box[0]+s.box[2]>l&&s.box[1]<b&&s.box[1]+s.box[3]>t);
 const band=sources.filter(v=>v.z>=680&&v.z<=760),bl=Math.min(...band.map(x=>x.box[0])),bt=Math.min(...band.map(x=>x.box[1])),br=Math.max(...band.map(x=>x.box[0]+x.box[2])),bb=Math.max(...band.map(x=>x.box[1]+x.box[3]));
 const bandBarriers=[...stage.children].filter(e=>!band.some(x=>x.id===e.id)&&(e.matches('canvas,img,svg')||e.querySelector('canvas,img,svg'))).map(row).filter(x=>x.visible&&x.z>=680&&x.z<=760&&x.box[0]<br&&x.box[0]+x.box[2]>bl&&x.box[1]<bb&&x.box[1]+x.box[3]>bt);
 return {sources,roomBounds:[l,t,rr-l,b-t],z:[min,max],outsideOrderBarriers:outsiders,coherentBand:{range:[680,760],sources:band.map(x=>x.id),box:[bl,bt,br-bl,bb-bt],barriers:bandBarriers}};}""",study)
 report['inventory'].append({'shape':shape,**data})
 print('study order barriers',shape,[(r['id'],r['z']) for r in data['outsideOrderBarriers']],flush=True)
def sample(page,shape,pose):
 freeze(page)
 rows=page.evaluate("""async ids=>{const result={};for(const id of ids){const c=document.getElementById('layered-'+id),r=c.authoredSplitCapture(),body=new Image(),effect=new Image();body.src=r.body;effect.src=r.effect;await Promise.all([body.decode(),effect.decode()]);const out=document.createElement('canvas');out.width=c.width;out.height=c.height;const g=out.getContext('2d');g.drawImage(body,0,0);g.drawImage(effect,0,0);result[id]={...r,original:c.toDataURL(),recomposed:out.toDataURL()};}return result;}""",split)
 results=[]
 for id,row in rows.items():
  x,y=rgba(row['original']),rgba(row['recomposed']);effect=rgba(row['effect'])
  body_sha=hashlib.sha256(raw(row['body'])).hexdigest();assert report['bodyHashes'].setdefault(id,body_sha)==body_sha,(shape,pose,id,'body changed')
  errors=[]
  for bg in [(0,0,0,255),(255,255,255,255)]:
   errors.append(diff(Image.alpha_composite(Image.new('RGBA',x.size,bg),x).convert('RGB'),Image.alpha_composite(Image.new('RGBA',y.size,bg),y).convert('RGB')))
  bbox=effect.getchannel('A').getbbox();item={'id':id,'bodySHA':body_sha,'sourceSize':x.size,'effectBox':bbox,'effectAreaRatio':0 if bbox is None else (bbox[2]-bbox[0])*(bbox[3]-bbox[1])/(x.width*x.height),'mean':max(e['mean'] for e in errors),'fractionAbove10':max(e['fractionAbove10'] for e in errors),'max':max(e['max'] for e in errors),'age':row['age']}
  for tag in ('body','effect','original','recomposed'):(a.out/f'{shape}-{pose}-{id}-{tag}.png').write_bytes(raw(row[tag]))
  results.append(item);assert item['mean']<.6 and item['fractionAbove10']<.005,(shape,pose,item)
 found=page.evaluate("ids=>Object.fromEntries(ids.map(id=>[id,document.getElementById('layered-'+id).toDataURL()]))",fixed)
 for id,value in found.items():
  sha=hashlib.sha256(raw(value)).hexdigest();assert report['fixedHashes'].setdefault(id,sha)==sha,(id,'fixed source changed')
 report['samples'].append({'shape':shape,'pose':pose,'metrics':results});print(shape,pose,[(r['id'],r['mean'],r['effectAreaRatio']) for r in results],flush=True)
 resume(page)
def run(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&measure=study-bodies',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=60000)
  print('split availability', page.evaluate("ids=>ids.map(id=>{const e=document.getElementById('layered-'+id);return {id,tag:e?.tagName,hidden:e?.hidden,method:typeof e?.authoredSplitCapture,source:typeof e?.workshopSplitCapture,style:e?.style.cssText,ready:document.querySelector('#layered-stage').realmVisualReady?.(id)}})",split),flush=True)
  inventory(page,shape)
  page.wait_for_function("ids=>ids.every(id=>typeof document.getElementById('layered-'+id)?.authoredSplitCapture==='function')",arg=split,timeout=15000)
  sample(page,shape,'idle')
  for id,fx,fy in [('desk-lamp',.5,.5),('cabinet-globe',.5,.3),('desk-mug',.5,.85)]:
   r=page.locator('#layered-'+id).bounding_box()
   page.mouse.click(r['x']+r['width']*fx,r['y']+r['height']*fy)
   page.wait_for_function("id=>{const s=document.getElementById('layered-'+id).authoredSplitCapture();return s.age>=0&&s.age<1.0}",arg=id,timeout=10000)
   page.wait_for_timeout(120);sample(page,shape,id)
  assert not errors,errors;capture(page,a.out,f'{shape}-scene')
 except Exception:
  print('study failure',shape,errors,page.evaluate("ids=>({stage:{...document.querySelector('#layered-stage')?.dataset},sources:ids.map(id=>{const e=document.getElementById('layered-'+id);return {id,tag:e?.tagName,hidden:e?.hidden,method:typeof e?.authoredSplitCapture,style:e?.style.cssText,ready:document.querySelector('#layered-stage').realmVisualReady?.(id)}})})",split),flush=True);raise
 finally:page.close()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for args in [('windows',1536,791,2.5),('compact',1280,720,2)]:run(browser,*args)
  browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(report,indent=2)+'\n');server.shutdown();server.server_close()
assert len(report['samples'])==8

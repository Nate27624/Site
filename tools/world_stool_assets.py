"""Offline proof: capture original kitchen stool art and pressure poses.

No production runtime changes. Check whether removing the three sprites
from the kitchen subtree and drawing them at the same world z preserves
the actual rendered original; if not, require a split plate.
"""
import base64,hashlib,io,json,sys,math
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
from native_device_gate import QUERY,READY
root,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
assert artifact(root)['revision']=='66848c480d9c'
server=server_for(root)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome');q=b.new_page(viewport={'width':1400,'height':862},device_scale_factor=1.5)
  q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
  q.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
  q.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}');q.wait_for_function(READY,timeout=120000)
  q.wait_for_timeout(1500);q.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
  native=q.evaluate("""()=>{
   const s=document.querySelector('#layered-stage'),k=document.querySelector('#arched-kitchen'),r=s.getBoundingClientRect(),root=document.querySelector('#kitchen-sprites');
   // The reference is the exact published native static renderer.
   if(k.bistroCompositeStats?.().members)k.bistroCompositeInspectNative();
   const result=[];
   for(let i=0;i<3;i++){
     const c=k.querySelector('[data-kitchen-part=cherry-stool-'+i+']'),b=c.getBoundingClientRect(),seat=s.kitchenStoolSeat(i);
     if(!c||!seat||getComputedStyle(c).visibility==='hidden')throw Error('Unsupported native stool source '+i);
     const small=document.createElement('canvas');small.width=c.width;small.height=c.height;const g=small.getContext('2d');
     const still=document.createElement('canvas');still.width=c.width;still.height=c.height;const sg=still.getContext('2d');
     if(!c.depthSprite)throw Error('Missing original stool depth source');
     const density=c.width/60/2;sg.shadowColor='#38142d66';sg.shadowOffsetX=2.5*density;sg.shadowOffsetY=5*density;sg.shadowBlur=5*density;sg.drawImage(c.depthSprite,0,0);
     // Exactly the source row-displacement algorithm in bistro-stools.js.
     const scale=c.width/60,foot=Math.round(61*scale/2),frames=[]; 
     if(![1,2].includes(scale))throw Error('Unexpected stool scale '+scale);
     for(let n=-18;n<=60;n++){
      const pressure=n/24;g.clearRect(0,0,small.width,small.height);g.drawImage(still,0,0);
      g.clearRect(0,0,small.width,foot);
      for(let row=0;row<foot;row++){const edge=Math.sin(Math.PI*row/foot),src=row-pressure*scale/2*edge*edge;if(src>=0)g.drawImage(still,0,src,small.width,1,0,row,small.width,1);}
      frames.push({n,png:small.toDataURL().split(',')[1]});
     }
     const shape=c.depthSprite??c;
     result.push({i,box:[b.x-r.x,b.y-r.y,b.width,b.height],size:[c.width,c.height],source:c.toDataURL().split(',')[1],unloaded:still.toDataURL().split(',')[1],nativePressure:Math.round(Number(c.dataset.compression??0)*24),hit:shape.toDataURL().split(',')[1],seat:{x:seat.x,y:seat.y,dir:seat.dir,area:seat.area},opacity:getComputedStyle(c).opacity,frames});
   }
   return {kitchenZ:getComputedStyle(root).zIndex,kitchenFilter:getComputedStyle(k).filter,rootFilter:getComputedStyle(root).filter,stage:[r.x,r.y,r.width,r.height],stools:result};
  }""")
  assert native['kitchenZ']=='120',native['kitchenZ']
  r=native['stage'];crop=tuple(round(v*1.5) for v in (r[0]+225,r[1]+280,r[0]+385,r[1]+400))
  def snap(name):
   im=Image.open(io.BytesIO(q.screenshot())).convert('RGB');close=im.crop(crop);close.save(out/(name+'.png'));return close
  original=snap('native')
  q.evaluate("""rows=>{
   const s=document.querySelector('#layered-stage'),root=document.querySelector('#kitchen-sprites'),k=document.querySelector('#arched-kitchen');
   let last=root;
   for(const row of rows){
    const c=k.querySelector('[data-kitchen-part=cherry-stool-'+row.i+']'),copy=document.createElement('canvas');
    copy.width=c.width;copy.height=c.height;copy.getContext('2d').drawImage(c,0,0);
    const [x,y,w,h]=row.box;
    Object.assign(copy.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',zIndex:'120',pointerEvents:'none',filter:getComputedStyle(k).filter});
    c.style.opacity='0';last.after(copy);last=copy;
   }
  }""",[{k:v for k,v in row.items() if k in ('i','box')} for row in native['stools']])
  split=snap('split')
  delta=ImageChops.difference(original,split);delta.save(out/'placement-diff.png')
  maxch=ImageChops.lighter(ImageChops.lighter(*delta.split()[:2]),delta.split()[2])
  placement={'mean':sum(ImageStat.Stat(delta).mean)/3,'over10':sum(maxch.histogram()[11:])/(delta.width*delta.height),'peak':max(v for _,v in delta.getextrema())}
  b.close()
finally:server.shutdown();server.server_close()
rows=[]
for row in native['stools']:
 W,H=row['size'];guard=1;cell=(W+2*guard,H+2*guard)
 src=base64.b64decode(row.pop('source'));hit=Image.open(io.BytesIO(base64.b64decode(row.pop('hit')))).convert('RGBA')
 native_im=Image.open(io.BytesIO(src)).convert('RGBA');im=Image.open(io.BytesIO(base64.b64decode(row.pop('unloaded')))).convert('RGBA');assert im.size==(W,H)==hit.size and im.getbbox()
 sheet=Image.new('RGBA',(cell[0]*10,cell[1]*8));proof=[]
 for idx,frame in enumerate(row.pop('frames')):
  f=Image.open(io.BytesIO(base64.b64decode(frame['png']))).convert('RGBA');assert f.size==im.size
  sheet.paste(f,((idx%10)*cell[0]+guard,(idx//10)*cell[1]+guard))
  # All rows below the cushion envelope remain exact, including legs/shadow.
  foot=math.floor(61*(W/60)/2+.5)
  assert f.crop((0,foot,W,H)).tobytes()==im.crop((0,foot,W,H)).tobytes(),frame['n']
  if frame['n']==0:assert f.tobytes()==im.tobytes()
  if frame['n']==row['nativePressure']:
   d=ImageChops.difference(f,native_im);row['nativeReconstructionPeak']=max(v for _,v in d.getextrema())
   assert row['nativeReconstructionPeak']<=1,(row['i'],row['nativePressure'],row['nativeReconstructionPeak'])
  proof.append(frame['n'])
 path=out/f'stool-{row["i"]}.png';sheet.save(path,optimize=True)
 blob=path.read_bytes();mask=bytes(int(v>70) for v in hit.getchannel('A').getdata());assert 0<sum(mask)<len(mask)
 (out/f'stool-{row["i"]}-hit.bin').write_bytes(mask)
 assert 'nativeReconstructionPeak' in row
 row.update(sourceSha256=hashlib.sha256(src).hexdigest(),sha256=hashlib.sha256(blob).hexdigest(),hitSha256=hashlib.sha256(mask).hexdigest(),sheetSize=list(sheet.size),cell=list(cell),bytes=len(blob),poses=proof);rows.append(row)
report={'referenceRevision':'66848c480d9c','placement':placement,'kitchenFilter':native['kitchenFilter'],'rootFilter':native['rootFilter'],'stools':rows}
(out/'stool-proof.json').write_text(json.dumps(report,indent=2)+'\n')
print('Actual native painter-slot placement',placement,'atlas bytes',sum(s['bytes'] for s in rows),'seat anchors',[s['seat'] for s in rows],flush=True)
# Placement error is reported, not accepted: if it exceeds these precise
# limits the next branch must split the kitchen's original painter order.
assert placement['mean']<1 and placement['over10']<.02,placement

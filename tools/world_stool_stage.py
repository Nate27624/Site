"""Import native stool frames, capture exact graded CSS raster at world registration.

Use the same browser source canvas, CSS filter, fractional position and 1.5x
capture resolution as the immutable house plates. No runtime rasterization.
"""
import base64,hashlib,io,json,math,sys
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
proof,out=map(Path,sys.argv[1:3]);d=json.loads((proof/'stool-proof.json').read_text())
assert d['referenceRevision']=='66848c480d9c' and d['placement']['peak']<=5 and d['placement']['over10']==0 and d['placement']['mean']<.05
m=json.loads((out/'world.json').read_text());assert len(m['stools'])==len(d['stools'])==3
captures=[]
for slot,src in zip(m['stools'],d['stools']):
 i=src['i'];name=f'stool-{i}'
 assert src['nativeReconstructionPeak']==0 and src['nativePressure']==40
 assert i==slot['i'] and src['size']==slot['size']==[60,78] and slot['sourceSha256']==src['sourceSha256']
 assert max(abs(a-b) for a,b in zip(slot['box'],src['box']))<.03,(slot,src)
 assert slot['filter']==d['kitchenFilter']=='saturate(0.76) brightness(0.97) contrast(0.91)' and d['rootFilter']=='none'
 raw=(proof/(name+'.png')).read_bytes();assert hashlib.sha256(raw).hexdigest()==src['sha256'] and src['poses']==list(range(-18,61))
 x,y,w,h=slot['box'];px,py=(x+28)*1.5,(y+53)*1.5
 l,t,r,b=math.floor(px),math.floor(py),math.ceil(px+w*1.5),math.ceil(py+h*1.5)
 width,height=r-l,b-t;cell=[width+2,height+2];shift=120*i
 slot['rasterBox']=[l/1.5-28,t/1.5-53,width/1.5,height/1.5];slot['rasterCell']=cell
 captures.append({'slot':slot,'src':src,'name':name,'url':'data:image/png;base64,'+base64.b64encode(raw).decode(),'css':[x+28+shift,y+53,w,h],'crop':(l+shift*3//2,t,r+shift*3//2,b),'sheet':Image.new('RGBA',(cell[0]*10,cell[1]*8)),'cell':cell,'leg':math.ceil(py-t+31*h*1.5/78)+2})
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome');q=browser.new_page(viewport={'width':1400,'height':862},device_scale_factor=1.5)
 q.set_content('<style>html,body{margin:0;background:transparent;overflow:hidden}</style>')
 q.evaluate("""async rows=>{
  window.stools=await Promise.all(rows.map(async row=>{
   const im=new Image();im.src=row.url;await im.decode();
   const c=document.createElement('canvas');c.width=60;c.height=78;const [x,y,w,h]=row.css;Object.assign(c.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',filter:row.filter});document.body.append(c);
   return {im,ctx:c.getContext('2d')};
  }));
 }""",[{'url':r['url'],'css':r['css'],'filter':r['slot']['filter']} for r in captures])
 for k in range(79):
  q.evaluate("""i=>window.stools.forEach(({im,ctx})=>{ctx.clearRect(0,0,60,78);ctx.drawImage(im,(i%10)*62+1,Math.floor(i/10)*80+1,60,78,0,0,60,78)})""",k)
  frame=Image.open(io.BytesIO(q.screenshot(omit_background=True))).convert('RGBA')
  assert frame.size==(2100,1293)
  for a in captures:
   cell=a['cell'];tile=frame.crop(a['crop']);assert tile.size==(cell[0]-2,cell[1]-2) and tile.getbbox()
   a['sheet'].paste(tile,(k%10*cell[0]+1,k//10*cell[1]+1))
 browser.close()
for a in captures:
 slot,src,name,z,cell,leg=(a[k] for k in ('slot','src','name','sheet','cell','leg'))
 i=slot['i'];width,height=cell[0]-2,cell[1]-2;fixed=None;stable_peak=0;stable_premul=0;stable_alpha=0;count=0
 for k in range(79):
  bx=k%10*cell[0];by=k//10*cell[1];tile=z.crop((bx,by,bx+cell[0],by+cell[1]));alpha=tile.getchannel('A').getbbox()
  assert alpha and alpha[0]>=1 and alpha[1]>=1 and alpha[2]<=width+1 and alpha[3]<=height+1
  bottom=tile.crop((1,leg+1,width+1,height+1))
  if fixed is None:fixed=bottom
  diff=ImageChops.difference(bottom,fixed);peak=max(v for _,v in diff.getextrema());stable_peak=max(stable_peak,peak)
  if peak:
   for f,g in zip(bottom.getdata(),fixed.getdata()):
    if f==g:continue
    count+=1;stable_alpha=max(stable_alpha,abs(f[3]-g[3]))
    stable_premul=max(stable_premul,*[abs(round(f[c]*f[3]/255)-round(g[c]*g[3]/255)) for c in range(3)])
  z.paste(fixed,(bx+1,by+leg+1))
 print('Stool',i,'native CSS fixed leg raw/premul/alpha max',stable_peak,stable_premul,stable_alpha,'differing pixels',count,flush=True)
 assert stable_premul<=2 and stable_alpha<=2,(i,stable_peak,stable_premul,stable_alpha,count)
 buf=io.BytesIO();z.save(buf,format='PNG',optimize=True);png=buf.getvalue()
 (out/(name+'.png')).write_bytes(png)
 m['boxes'][name]=slot['rasterBox']
 mask=(proof/(name+'-hit.bin')).read_bytes();assert len(mask)==60*78 and hashlib.sha256(mask).hexdigest()==src['hitSha256']
 (out/(name+'-hit.bin')).write_bytes(mask)
 m['mediaMasks'][name]={'box':slot['box'],'size':slot['size'],'sha256':src['hitSha256']}
 slot.update(sha256=hashlib.sha256(png).hexdigest(),rawSha256=src['sha256'],sheetSize=list(z.size),cell=src['cell'],poses=79)
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print('Verified 237 native CSS pressure cells with exact capture geometry')

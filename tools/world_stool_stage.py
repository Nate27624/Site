"""Bake the proven native upholstery pressure cells with the exact CSS color grade."""
import base64,hashlib,io,json,math,sys
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
proof,out=map(Path,sys.argv[1:3]);d=json.loads((proof/'stool-proof.json').read_text())
assert d['referenceRevision']=='66848c480d9c' and d['placement']['peak']<=5 and d['placement']['over10']==0 and d['placement']['mean']<.05
m=json.loads((out/'world.json').read_text());assert len(m['stools'])==len(d['stools'])==3
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome');q=b.new_page()
 for slot,src in zip(m['stools'],d['stools']):
  i=src['i'];name=f'stool-{i}'
  assert src['nativeReconstructionPeak']==0 and src['nativePressure']==40
  assert i==slot['i'] and src['size']==slot['size']==[60,78] and slot['sourceSha256']==src['sourceSha256']
  assert max(abs(a-b) for a,b in zip(slot['box'],src['box']))<.03,(slot,src)
  assert slot['filter']==d['kitchenFilter']=='saturate(0.76) brightness(0.97) contrast(0.91)' and d['rootFilter']=='none'
  raw=(proof/(name+'.png')).read_bytes();assert hashlib.sha256(raw).hexdigest()==src['sha256'] and src['poses']==list(range(-18,61))
  x,y,w,h=slot['box'];px,py=(x+28)*1.5,(y+53)*1.5
  l,t,r,bottom=math.floor(px),math.floor(py),math.ceil(px+w*1.5),math.ceil(py+h*1.5)
  width,height=r-l,bottom-t;cell=[width+2,height+2]
  # First sample exactly into the original capture raster, including the
  # fractional native registration; the game then scales it just like the
  # immutable surrounding plates. Color-grade and resample offline.
  filtered=q.evaluate("""async({url,filter,width,height,dx,dy,dw,dh})=>{
   const im=new Image();im.src=url;await im.decode();
   const c=document.createElement('canvas');c.width=(width+2)*10;c.height=(height+2)*8;
   const tile=document.createElement('canvas');tile.width=width;tile.height=height;
   const src=document.createElement('canvas');src.width=60;src.height=78;
   const source=src.getContext('2d'),g=tile.getContext('2d'),out=c.getContext('2d');
   for(let i=0;i<79;i++){
     // Normalize every authored cell to an independent zero-origin source
     // before the fractional filtered sampling; avoid position-dependent
     // texture coordinate precision and neighboring cell interpolation.
     source.clearRect(0,0,60,78);source.drawImage(im,(i%10)*62+1,Math.floor(i/10)*80+1,60,78,0,0,60,78);
     g.clearRect(0,0,width,height);g.filter=filter;
     g.drawImage(src,dx,dy,dw,dh);
     out.drawImage(tile,(i%10)*(width+2)+1,Math.floor(i/10)*(height+2)+1);
   }
   return c.toDataURL().split(',')[1];
  }""",{'url':'data:image/png;base64,'+base64.b64encode(raw).decode(),'filter':slot['filter'],'width':width,'height':height,'dx':px-l,'dy':py-t,'dw':w*1.5,'dh':h*1.5})
  png=base64.b64decode(filtered);z=Image.open(io.BytesIO(png)).convert('RGBA')
  assert z.size==(cell[0]*10,cell[1]*8)
  # Guarded tiles and all fixed leg rows remain pixel-identical despite the
  # pressure-dependent upper fabric. Native source proof already exact.
  leg=math.ceil(py-t+31*h*1.5/78)+2;fixed=None;stable_peak=0;stable_premul=0;stable_alpha=0;stable_count=0
  for k in range(79):
   bx=k%10*cell[0];by=k//10*cell[1]
   tile=z.crop((bx,by,bx+cell[0],by+cell[1]));alpha=tile.getchannel('A').getbbox()
   assert alpha and alpha[0]>=1 and alpha[1]>=1 and alpha[2]<=width+1 and alpha[3]<=height+1
   bottom=tile.crop((1,leg+1,width+1,height+1))
   if fixed is None:fixed=bottom
   diff=ImageChops.difference(bottom,fixed);peak=max(v for _,v in diff.getextrema());stable_peak=max(stable_peak,peak)
   if peak:
    for f,g in zip(bottom.getdata(),fixed.getdata()):
     if f==g:continue
     stable_count+=1;stable_alpha=max(stable_alpha,abs(f[3]-g[3]))
     stable_premul=max(stable_premul,*[abs(round(f[c]*f[3]/255)-round(g[c]*g[3]/255)) for c in range(3)])
   # Source rows below the cushion were independently byte-identical.
   # Eliminate only color-grade sampling roundoff in those fixed rows.
   z.paste(fixed,(bx+1,by+leg+1))
  print('Stool',i,'fixed leg resample raw/premul/alpha max',stable_peak,stable_premul,stable_alpha,'differing pixels',stable_count,flush=True)
  assert stable_premul<=2 and stable_alpha<=2,(i,stable_peak,stable_premul,stable_alpha,stable_count)
  out_png=io.BytesIO();z.save(out_png,format='PNG',optimize=True);png=out_png.getvalue()
  (out/(name+'.png')).write_bytes(png)
  # Cross-viewport registration calibration (run 52506465587) measured
  # all three stools: this common quarter-pixel correction reduces the
  # worst fixed-leg mean to 1.951 and worst whole crop mean to 3.244,
  # without changing authored hit geometry or any animation cell.
  slot['rasterBox']=[l/1.5-28-.25,t/1.5-53-.25,width/1.5,height/1.5]
  slot['rasterCell']=cell
  m['boxes'][name]=slot['rasterBox']
  mask=(proof/(name+'-hit.bin')).read_bytes();assert len(mask)==60*78 and hashlib.sha256(mask).hexdigest()==src['hitSha256']
  (out/(name+'-hit.bin')).write_bytes(mask)
  m['mediaMasks'][name]={'box':slot['box'],'size':slot['size'],'sha256':src['hitSha256']}
  slot.update(sha256=hashlib.sha256(png).hexdigest(),rawSha256=src['sha256'],sheetSize=list(z.size),cell=src['cell'],poses=79)
 b.close()
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print('Verified 237 pressure cells, exact original source and placement, prefiltered PNGs')

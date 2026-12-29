"""Bake the proven native upholstery pressure cells with the exact CSS color grade."""
import base64,hashlib,io,json,sys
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
  assert i==slot['i'] and src['size']==slot['size']==[60,78] and slot['sourceSha256']==src['sourceSha256']
  assert max(abs(a-b) for a,b in zip(slot['box'],src['box']))<.03,(slot,src)
  assert slot['filter']==d['kitchenFilter']=='saturate(0.76) brightness(0.97) contrast(0.91)' and d['rootFilter']=='none'
  raw=(proof/(name+'.png')).read_bytes();assert hashlib.sha256(raw).hexdigest()==src['sha256'] and src['poses']==list(range(-18,61))
  filtered=q.evaluate("""async({url,filter})=>{
   const im=new Image();im.src=url;await im.decode();
   const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
   const g=c.getContext('2d');g.filter=filter;g.drawImage(im,0,0);
   return c.toDataURL().split(',')[1];
  }""",{'url':'data:image/png;base64,'+base64.b64encode(raw).decode(),'filter':slot['filter']})
  png=base64.b64decode(filtered);a=Image.open(io.BytesIO(raw)).convert('RGBA');z=Image.open(io.BytesIO(png)).convert('RGBA')
  assert a.size==z.size==(620,640)
  assert ImageChops.difference(a.getchannel('A'),z.getchannel('A')).getbbox() is None
  assert ImageChops.difference(a,z).convert('RGB').getbbox()
  (out/(name+'.png')).write_bytes(png)
  mask=(proof/(name+'-hit.bin')).read_bytes();assert len(mask)==60*78 and hashlib.sha256(mask).hexdigest()==src['hitSha256']
  (out/(name+'-hit.bin')).write_bytes(mask)
  m['mediaMasks'][name]={'box':slot['box'],'size':slot['size'],'sha256':src['hitSha256']}
  slot.update(sha256=hashlib.sha256(png).hexdigest(),rawSha256=src['sha256'],sheetSize=src['sheetSize'],cell=src['cell'],poses=79)
 b.close()
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print('Verified 237 pressure cells, exact original source and placement, prefiltered PNGs')

"""Bake the original lifted table and cup via its exact authored legacy interaction.

Only this offline authoring tool reads pixels. The game loads immutable PNGs and
the CPU rim vector; no runtime GPU readback, surface swaps or DOM animation.
"""
import base64,hashlib,io,json,sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from native_device_gate import QUERY,READY
ref,out=map(Path,sys.argv[1:3])
m=json.loads((out/'world.json').read_text())
assert m['mugs']=={} and m['tableSprite']['size']==[300,216]
sizes={'left':(59,51),'right':(40,39)}
s=server_for(ref)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  q=b.new_page(viewport={'width':1400,'height':862})
  q.goto(f'http://127.0.0.1:{s.server_port}/?{QUERY}')
  q.wait_for_function(READY,timeout=120000)
  for side in sizes:
   q.get_by_role('button',name=f'Drink from the {side} coffee mug').press('Enter')
   q.wait_for_function("side=>document.getElementById('layered-stage').dataset.loungeLiftedMug===side",arg=side)
   data=q.evaluate("""()=>{
    const c=document.getElementById('realm-coffee-table-clear'),g=c.getContext('2d'),a=g.getImageData(0,0,c.width,c.height).data;
    const rear=Array.from({length:c.width},(_,i)=>{let j=0;while(j<c.height&&a[(j*c.width+i)*4+3]<96)j++;return j;});
    return {rear,clean:c.toDataURL().split(',')[1],cup:document.querySelector('.sip-mug image').getAttribute('href').split(',')[1]};
   }""")
   row={'rear':data['rear']}
   assert len(row['rear'])==300 and min(row['rear'])<100
   for name,key,size in [('cup','cup',sizes[side]),('table-clean','clean',(300,216))]:
    raw=base64.b64decode(data[key]);im=Image.open(io.BytesIO(raw)).convert('RGBA');assert im.size==size
    (out/f'{name}-{side}.png').write_bytes(raw);row[name]={'sha256':hashlib.sha256(raw).hexdigest(),'size':list(size)}
   m['mugs'][side]=row
   q.wait_for_function("!document.getElementById('layered-stage').dataset.loungeLiftedMug")
  b.close()
finally:s.shutdown();s.server_close()
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')

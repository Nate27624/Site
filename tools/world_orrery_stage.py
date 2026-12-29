"""Import native-proven orrery atlas and derive a static silhouette hit mask."""
import hashlib,json,math,sys
from pathlib import Path
from PIL import Image
proof,out=map(Path,sys.argv[1:3]);d=json.loads((proof/'orrery-proof.json').read_text())
assert d['sourceSha256']==hashlib.sha256(Path('assets/layered/accent-atlas.webp').read_bytes()).hexdigest()
assert len(d['proof'])==80 and max(r['mean'] for r in d['proof'])<.6 and max(r['over10'] for r in d['proof'])<.022
raw=(proof/'orrery-atlas.png').read_bytes();assert hashlib.sha256(raw).hexdigest()==d['sha256']
im=Image.open(proof/'orrery-atlas.png').convert('RGBA');assert list(im.size)==d['size']==[1024,580]
mask_image=Image.new('RGBA',(339,344))
for p in d['parts']:
 if p['dynamic'] or p['alpha']:continue
 x,y,w,h=p['cell'];src=im.crop((x,y,x+w,y+h));q=p['quad']
 l,t,r,b=(round(q[0]*339),round(q[1]*343.5),round(q[2]*339),round(q[5]*343.5))
 mask_image.alpha_composite(src.resize((r-l,b-t),Image.Resampling.BILINEAR),(l,t))
mask=bytes(int(v>70) for v in mask_image.getchannel('A').getdata())
assert 0<sum(mask)<len(mask)
(out/'orrery-atlas.png').write_bytes(raw);(out/'orrery-hit.bin').write_bytes(mask)
m=json.loads((out/'world.json').read_text())
assert m['orrery']=={};w,h=m['boxes']['orrery'][2:]
assert abs(w-226)<.03 and abs(h-229)<.03,m['boxes']['orrery']
m['orrery']={'size':d['size'],'parts':d['parts'],'sha256':d['sha256'],'hitSha256':hashlib.sha256(mask).hexdigest()}
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')

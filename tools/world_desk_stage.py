"""Import the exact independently verified native desk atlas, offline hit mask."""
import hashlib,json,sys
from pathlib import Path
from PIL import Image
proof,out=map(Path,sys.argv[1:3]);data=json.loads((proof/'desk-proof.json').read_text())
source=Path('assets/layered/prepared-furniture/desk-chair.png')
assert data['sourceSha256']==hashlib.sha256(source.read_bytes()).hexdigest()
assert data['count']==96 and len(data['proof'])==96
assert max(p['split']['mean'] for p in data['proof'])<.4 and max(p['split']['over10'] for p in data['proof'])<.012
assert max(p['adjacent']['mean'] for p in data['proof'])<4.1
m=json.loads((out/'world.json').read_text());assert m['desk'];assets={}
images=[]
for n,meta in data['tiles'].items():
 name=f'desk-{n}.png';raw=(proof/name).read_bytes()
 assert hashlib.sha256(raw).hexdigest()==meta['sha256']
 (out/name).write_bytes(raw);assets[name]=meta;im=Image.open(proof/name).convert('RGBA')
 images.append(im.crop((1,1,160,162)))
mask=bytes(int(a>70) for a in Image.alpha_composite(*images).getchannel('A').getdata())
assert 0<sum(mask)<len(mask)
(out/'desk-hit.bin').write_bytes(mask);assets['desk-hit.bin']={'size':[159,161],'sha256':hashlib.sha256(mask).hexdigest()}
m['deskAssets']=assets;(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')

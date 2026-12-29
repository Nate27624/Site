"""Import native-proven exterior and scope atlases with offline hit masks."""
import hashlib,json,sys
from pathlib import Path
from PIL import Image
ext,scope,out=map(Path,sys.argv[1:4])
m=json.loads((out/'world.json').read_text())
source=hashlib.sha256(Path('assets/layered/realm-concept.webp').read_bytes()).hexdigest()
for key,p,prefix,native,mask,size,expected in [
 ('exterior',ext,'exterior','city-0-native.png','city-hit.bin',[333,165],{'city':(.016,.00004),'windmill':(.009,.000001)}),
 ('telescope',scope,'scope','scope-0-native.png','scope-hit.bin',[158,203],{'scope':(.44,.023)})]:
 d=json.loads((p/(prefix+'-proof.json')).read_text());assert d['sourceSha256']==source
 for kind,(mean,tail) in expected.items():
  rows=[r for r in d['proof'] if key=='telescope' or r['kind']==kind];assert len(rows)>=40 and max(r['mean'] for r in rows)<=mean and max(r['over10']for r in rows)<=tail
 raw=(p/(prefix+'-atlas.png')).read_bytes();assert hashlib.sha256(raw).hexdigest()==d['sha256']
 (out/(prefix+'-atlas.png')).write_bytes(raw)
 im=Image.open(p/native).convert('RGBA');assert list(im.size)==size
 a=bytes(int(v>70) for v in im.getchannel('A').getdata());assert 0<sum(a)<len(a)
 (out/mask).write_bytes(a)
 m[key]={'tiles':d['tiles'],'size':d['size'],'sha256':d['sha256'],'hitSha256':hashlib.sha256(a).hexdigest()}
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')

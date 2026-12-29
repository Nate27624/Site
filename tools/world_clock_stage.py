"""Import the exact original wall clock face from the verified browser proof."""
import hashlib,json,sys
from pathlib import Path
from PIL import Image
proof,out=map(Path,sys.argv[1:3]);data=json.loads((proof/'clock-proof.json').read_text())
assert data['sourcePeak']==0 and data['placement']['peak']==0
m=json.loads((out/'world.json').read_text());s=m['clock'];assert s['size']==data['size']==[34,46] and s['rootFilter']==data['rootFilter']=='none'
assert max(abs(a-b) for a,b in zip(s['box'],data['box']))<.03
raw=(proof/'clock-face.png').read_bytes();assert Image.open(proof/'clock-face.png').size==(34,46)
assert hashlib.sha256(raw).hexdigest()=='a7477a2e33089d8730828fc0eaca380dc3fbe137dc8254451e07535333b6a838'
(out/'clock-face.png').write_bytes(raw);s['faceSha256']=hashlib.sha256(raw).hexdigest()
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')

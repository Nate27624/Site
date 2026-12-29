"""Import only exact verified native kitchen actor sources and registration."""
import hashlib,json
from pathlib import Path
import sys
from PIL import Image
proof,out=map(Path,sys.argv[1:3]);d=json.loads((proof/'kitchen-actor-proof.json').read_text());m=json.loads((out/'world.json').read_text());k=m['kitchenActors']
assert d['referenceRevision']=='66848c480d9c' and len(d['fridge']['entries'])==33 and len(d['pans'])==4
assert max(r['mean']for r in d['placements'])<1 and max(r['over10']for r in d['placements'])<.02
assert len({r['rawSha256']for r in d['fridge']['entries']})==33
rows={r['name']:r for r in k.pop('rows')}
def copy(name,data,key):
 row=rows[key];entry=data['entries'][0];assert row['id']==entry['id'] and row['size']==entry['size']
 assert row['rawSha256']==entry['rawSha256'],key
 assert max(abs(a-b)for a,b in zip(row['box'],entry['box']))<.03,(row,entry)
 assert entry['filter']==k['filter']=='saturate(0.76) brightness(0.97) contrast(0.91)'
 raw=(proof/name).read_bytes();assert hashlib.sha256(raw).hexdigest()==data['sha256']
 assert list(Image.open(proof/name).size)==data['size'];(out/name).write_bytes(raw)
copy('fridge-atlas.png',d['fridge'],'kitchen-fridge')
for i,a in enumerate(d['pans']):copy(f'pan-{i}.png',a,f'kitchen-pan-{i}')
k.update(fridge=d['fridge'],pans=d['pans'])
(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print('All 33 native fridge poses and four exact original pan sprites registered')

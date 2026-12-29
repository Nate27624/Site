"""Offline merge of immutable base plates, proving no later plate occludes a sprite.

No additional runtime texture or canvas. Only accept an effect reordering if
the entire projected rectangle, including a sampling guard, is transparent in
every later static plate. Retain exact source provenance and fail closed.
"""
import hashlib,json,math,shutil,sys
from pathlib import Path
from PIL import Image
src,out=map(Path,sys.argv[1:3]);p=src/'test'
m=json.loads((p/'world.json').read_text());slots=m['painterBands']['base']
plates={l[0]:l[1:] for l in m['layers']}
names=[s['plate'] for s in slots if 'plate' in s]
assert len(names)>1
images={n:Image.open(p/(n+'.webp')).convert('RGBA') for n in names}
proof=[]
for i,s in enumerate(slots):
 if 'effect' not in s:continue
 effect=s['effect']
 assert effect=='desk-chair-model' or effect.startswith('stool-'),effect
 x,y,w,h=m['boxes'][effect]
 # Source capture projection is exactly 1.5x with 28/53px origin padding.
 box=(math.floor((x+28)*1.5)-3,math.floor((y+53)*1.5)-3,math.ceil((x+w+28)*1.5)+3,math.ceil((y+h+53)*1.5)+3)
 for after in slots[i+1:]:
  if 'plate' not in after:continue
  n=after['plate'];l,t,r,b=plates[n]
  overlap=(max(l,box[0]),max(t,box[1]),min(r,box[2]),min(b,box[3]))
  nonzero=0
  if overlap[2]>overlap[0] and overlap[3]>overlap[1]:
   a=images[n].getchannel('A').crop((overlap[0]-l,overlap[1]-t,overlap[2]-l,overlap[3]-t))
   nonzero=sum(a.histogram()[1:])
  proof.append({'effect':effect,'laterPlate':n,'support':box,'nonzeroAlpha':nonzero})
  assert nonzero==0,proof[-1]
box=[min(plates[n][0] for n in names),min(plates[n][1] for n in names),max(plates[n][2] for n in names),max(plates[n][3] for n in names)]
merged=Image.new('RGBA',(box[2]-box[0],box[3]-box[1]))
for n in names:
 l,t,r,b=plates[n];assert images[n].size==(r-l,b-t)
 merged.alpha_composite(images[n],(l-box[0],t-box[1]))
shutil.copytree(src,out)
q=out/'test';target=q/'base-merged.webp';merged.save(target,lossless=True,method=3,exact=True)
assert Image.open(target).convert('RGBA').tobytes()==merged.tobytes()
oldBytes=sum((p/(n+'.webp')).stat().st_size for n in names);oldPixels=sum(im.width*im.height for im in images.values())
m['baseMerge']={'sources':{n:hashlib.sha256((p/(n+'.webp')).read_bytes()).hexdigest() for n in names},'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'proof':proof,'oldBytes':oldBytes,'newBytes':target.stat().st_size,'oldPixels':oldPixels,'newPixels':merged.width*merged.height}
for n in names:(q/(n+'.webp')).unlink()
m['painterBands']['base']=[{'plate':'base-merged'}]+[s for s in slots if 'effect'in s]
m['layers']=[['base-merged',*box]]+[l for l in m['layers'] if l[0] not in names]
(q/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print(json.dumps(m['baseMerge'],indent=2))

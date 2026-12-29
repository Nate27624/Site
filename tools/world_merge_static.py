"""Offline effect-aware plate consolidation in the original painter bands.

An immutable later plate may commute before intervening dynamic sprites only
when its alpha is zero over the entire conservatively padded effect envelope.
Static plate internal order never changes. No new runtime canvas or texture;
merged sheets replace, rather than duplicate, their source plates.
"""
import hashlib,json,math,shutil,sys
from pathlib import Path
from PIL import Image
src,out=map(Path,sys.argv[1:3]);p=src/'test'
m=json.loads((p/'world.json').read_text());rects={l[0]:l[1:] for l in m['layers']}
images={n:Image.open(p/(n+'.webp')).convert('RGBA') for n in rects if n!='player'}
def support(effect):
 if effect not in m['boxes']:raise ValueError(effect)
 x,y,w,h=m['boxes'][effect]
 v=[(x,y,w,h)]
 if effect in {'mailbox','mail-door','mail-flag','mail-letter'}:v.append(m['mailDamage'])
 if effect=='printer':v.extend(m['printerDamage'])
 x=min(r[0] for r in v);y=min(r[1] for r in v)
 w=max(r[0]+r[2] for r in v)-x;h=max(r[1]+r[3] for r in v)-y
 # Beanbag also draws its seated avatar in the same painter slot; include
 # the entire player sprite, squash and hair/hat as well as the cushion.
 if effect=='beanbag':
  l=min(x-9,328-36);t=min(y-9,467.6-49);r=max(x+w+9,328+36);b=max(y+h+9,467.6+29);x,y,w,h=l,t,r-l,b-t
 # The coffee-table draws the visiting avatar and lifted cup before/after
 # the table; its support is larger than the table source.
 if effect=='coffee-table':x,y,w,h=410,345,190,185
 # Motion source painters are clipped to their declared boxes. Six CSS
 # pixels beyond these bounds account for sampling and rounding.
 pad=20 if effect.startswith("kitchen-pan-") else 6
 return (math.floor((x+28-pad)*1.5),math.floor((y+53-pad)*1.5),math.ceil((x+w+28+pad)*1.5),math.ceil((y+h+53+pad)*1.5))
def overlap(n,e):
 l,t,r,b=rects[n];x,y,a,z=support(e);roi=(max(l,x),max(t,y),min(r,a),min(b,z))
 if roi[2]<=roi[0] or roi[3]<=roi[1]:return 0
 alpha=images[n].getchannel('A').crop((roi[0]-l,roi[1]-t,roi[2]-l,roi[3]-t))
 return sum(alpha.histogram()[1:])
shutil.copytree(src,out);q=out/'test';groups=[];rejected=[];new_rects=[];removed=set()
for band,slots in m['painterBands'].items():
 output=[];group=[];crossed=[];group_index=None;checks=[];index=0
 def flush():
  global index
  if not group:return
  if len(group)>1:
   name=f'{band}-consolidated-{len(groups)}'
   box=[min(rects[n][0] for n in group),min(rects[n][1] for n in group),max(rects[n][2] for n in group),max(rects[n][3] for n in group)]
   im=Image.new('RGBA',(box[2]-box[0],box[3]-box[1]))
   for n in group:
    l,t,r,b=rects[n];im.alpha_composite(images[n],(l-box[0],t-box[1]))
   target=q/(name+'.webp');im.save(target,lossless=True,method=3,exact=True)
   assert Image.open(target).convert('RGBA').tobytes()==im.tobytes()
   groups.append({'band':band,'name':name,'sources':{n:hashlib.sha256((p/(n+'.webp')).read_bytes()).hexdigest() for n in group},'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'checks':checks.copy(),'oldPixels':sum(images[n].width*images[n].height for n in group),'newPixels':im.width*im.height,'oldBytes':sum((p/(n+'.webp')).stat().st_size for n in group),'newBytes':target.stat().st_size})
   output[group_index]={'plate':name};new_rects.append([name,*box]);removed.update(group)
  else:output[group_index]={'plate':group[0]}
  group.clear();crossed.clear();checks.clear()
 for s in slots:
  if 'effect' in s:
   output.append(s)
   if group:crossed.append(s['effect'])
   continue
  n=s['plate'];evidence=[{'effect':e,'laterPlate':n,'support':support(e),'nonzeroAlpha':overlap(n,e)} for e in crossed]
  if any(r['nonzeroAlpha'] for r in evidence):
   rejected.extend(r for r in evidence if r['nonzeroAlpha']);flush()
  if not group:group_index=len(output);output.append({'plate':n})
  else:checks.extend(evidence)
  group.append(n)
 flush()
 m['painterBands'][band]=output
assert groups and all(r['nonzeroAlpha']==0 for g in groups for r in g['checks'])
m['layers']=[l for l in m['layers'] if l[0] not in removed]+new_rects
for n in removed:(q/(n+'.webp')).unlink()
m['staticMerge']={'groups':groups,'rejected':rejected,'oldPlateCount':len(rects)-1,'newPlateCount':len(m['layers'])-1,'oldPixels':sum(images[n].width*images[n].height for n in images),'newPixels':sum((l[3]-l[1])*(l[4]-l[2]) for l in m['layers'] if l[0]!='player')}
(q/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print(json.dumps(m['staticMerge'],indent=2))

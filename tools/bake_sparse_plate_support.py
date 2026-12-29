"""Conservative sparse source support metadata; never edit a texture."""
import argparse,json,hashlib
from pathlib import Path
from PIL import Image
p=argparse.ArgumentParser();p.add_argument("root",type=Path);a=p.parse_args()
root=a.root;path=root/'test/world.json';m=json.loads(path.read_text());supports={};details={}
for name,*_ in m['layers']:
 if name=='player':continue
 f=root/'test'/f'{name}.webp'
 with Image.open(f) as im:
  alpha=im.convert('RGBA').getchannel('A')
 w,h=alpha.size;tile=128;rows=[];occupied=0;total=((w+tile-1)//tile)*((h+tile-1)//tile)
 # Coalesce exactly adjacent horizontal nonempty tiles. Merge equal
 # horizontal runs across consecutive rows, no omitted nonzero pixels.
 active={}
 for y in range(0,h,tile):
  runs=[];start=None
  for x in range(0,w,tile):
   nonempty=bool(alpha.crop((x,y,min(w,x+tile),min(h,y+tile))).getbbox())
   occupied+=nonempty
   if nonempty and start is None:start=x
   if not nonempty and start is not None:runs.append((start,x));start=None
  if start is not None:runs.append((start,w))
  next_active={}
  for l,r in runs:
   old=active.pop((l,r),None)
   next_active[(l,r)]=(l,old[1] if old else y,r,min(h,y+tile))
  rows.extend(active.values());active=next_active
 rows.extend(active.values())
 if not rows or occupied/total>.65:continue
 supports[name]=[[l/w,t/h,(r-l)/w,(b-t)/h] for l,t,r,b in rows]
 details[name]={'size':[w,h],'tiles':[occupied,total],'rectangles':len(rows),'sha256':hashlib.sha256(f.read_bytes()).hexdigest()}
m['alphaSupport']=supports;path.write_text(json.dumps(m,separators=(',',':'))+'\n')
assert supports
print(json.dumps(details,indent=2))

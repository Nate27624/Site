"""Lossless trim and common packing for the 256 original cursor poses."""
import hashlib,json,sys
from pathlib import Path
from PIL import Image
p=Path(sys.argv[1])/'test';m=json.loads((p/'world.json').read_text());parts=[];sources={};oldbytes=0
for kind in ('headings','seated'):
 name=f'player-{kind}.webp';raw=(p/name).read_bytes();sources[kind]=hashlib.sha256(raw).hexdigest();oldbytes+=len(raw)
 im=Image.open(p/name).convert('RGBA');assert im.size==(1344,720)
 for i in range(128):
  x=i%16*84;y=i//16*90;full=im.crop((x,y,x+84,y+90));l,t,r,b=full.getchannel('A').getbbox()
  l,t,r,b=max(0,l-2),max(0,t-2),min(84,r+2),min(90,b+2)
  tile=full.crop((l,t,r,b));restore=Image.new('RGBA',(84,90));restore.paste(tile,(l,t))
  assert all(a==b or a[3]==b[3]==0 for a,b in zip(full.getdata(),restore.getdata()))
  parts.append({'kind':kind,'i':i,'tile':tile,'offset':[l,t],'w':tile.width+2,'h':tile.height+2})
width=1536;rows=[]
for q in sorted(parts,key=lambda x:(-x['h'],-x['w'],x['kind'],x['i'])):
 possible=[r for r in rows if r['height']>=q['h'] and r['used']+q['w']<=width]
 r=min(possible,key=lambda r:width-r['used']-q['w']) if possible else None
 if r is None:r={'height':q['h'],'used':0,'top':sum(s['height']for s in rows)};rows.append(r)
 q['cell']=[r['used']+1,r['top']+1,q['tile'].width,q['tile'].height];r['used']+=q['w']
height=sum(r['height']for r in rows);im=Image.new('RGBA',(width,height));entries={n:[None]*128 for n in sources}
for q in parts:
 x,y,w,h=q['cell'];im.paste(q['tile'],(x,y));entries[q['kind']][q['i']]={'cell':q['cell'],'offset':q['offset']}
 assert im.crop((x,y,x+w,y+h)).tobytes()==q['tile'].tobytes()
out=p/'player-compact.webp';im.save(out,lossless=True,method=3,exact=True)
assert Image.open(out).convert('RGBA').tobytes()==im.tobytes()
oldpixels=2*1344*720;newpixels=width*height;assert newpixels<oldpixels*.7
meta={'size':[width,height],'oldPixels':oldpixels,'newPixels':newpixels,'oldBytes':oldbytes,'newBytes':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'sourceHashes':sources,'entries':entries}
for k in sources:(p/f'player-{k}.webp').unlink()
m['playerCompact']=meta;(p/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print(json.dumps({k:v for k,v in meta.items()if k!='entries'},indent=2))

"""Lossless trim/pack of all 192 original chair part cells.

Keep every nontransparent texel plus two transparent source-pixel guards.
Store original cell offsets so runtime maps each cropped source through the
exact same affine geometry. No new angle, color, texture or canvas at runtime.
"""
import hashlib,json,shutil,sys
from pathlib import Path
from PIL import Image
src,out=map(Path,sys.argv[1:3]);p=src/'test';m=json.loads((p/'world.json').read_text());assert m['desk'] and m['deskAssets']
pieces=[]
for side in ('rear','front'):
 n=f'desk-{side}.png';raw=(p/n).read_bytes();assert hashlib.sha256(raw).hexdigest()==m['deskAssets'][n]['sha256']
 im=Image.open(p/n).convert('RGBA');assert im.size==(1932,1304)
 for i in range(96):
  x=i%12*161+1;y=i//12*163+1
  full=im.crop((x,y,x+159,y+161));bbox=full.getchannel('A').getbbox();assert bbox
  l,t,r,b=bbox;l=max(0,l-2);t=max(0,t-2);r=min(159,r+2);b=min(161,b+2)
  tile=full.crop((l,t,r,b));reconstructed=Image.new('RGBA',(159,161));reconstructed.paste(tile,(l,t))
  # Transparent RGB is irrelevant; canonicalize it for a byte proof.
  assert all(a==b or (a[3]==b[3]==0) for a,b in zip(full.getdata(),reconstructed.getdata())),(side,i)
  pieces.append({'side':side,'i':i,'offset':[l,t],'tile':tile,'w':tile.width+2,'h':tile.height+2})
# Deterministic best-fit shelf by decreasing height then width.
width=2048;rows=[]
for p0 in sorted(pieces,key=lambda p:(-p['h'],-p['w'],p['side'],p['i'])):
 viable=[r for r in rows if r['height']>=p0['h'] and r['used']+p0['w']<=width]
 row=min(viable,key=lambda r:width-r['used']-p0['w']) if viable else None
 if row is None:
  row={'height':p0['h'],'used':0,'top':sum(r['height']for r in rows)};rows.append(row)
 p0['cell']=[row['used']+1,row['top']+1,p0['tile'].width,p0['tile'].height];row['used']+=p0['w']
height=sum(r['height']for r in rows);sheet=Image.new('RGBA',(width,height));entries={s:[None]*96 for s in ('rear','front')}
for p0 in pieces:
 x,y,w,h=p0['cell'];sheet.paste(p0['tile'],(x,y));entries[p0['side']][p0['i']]={'cell':p0['cell'],'offset':p0['offset']}
 assert sheet.crop((x,y,x+w,y+h)).tobytes()==p0['tile'].tobytes()
shutil.copytree(src,out);q=out/'test';target=q/'desk-compact.png';sheet.save(target,optimize=True)
assert Image.open(target).convert('RGBA').tobytes()==sheet.tobytes()
old_pixels=2*1932*1304;new_pixels=width*height
assert new_pixels<old_pixels*.65,(old_pixels,new_pixels,height)
meta={'size':[width,height],'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'oldPixels':old_pixels,'newPixels':new_pixels,'oldBytes':sum((p/f'desk-{s}.png').stat().st_size for s in ('rear','front')),'newBytes':target.stat().st_size,'entries':entries,'sourceHashes':{s:m['deskAssets'][f'desk-{s}.png']['sha256'] for s in ('rear','front')}}
for side in ('rear','front'):(q/f'desk-{side}.png').unlink()
m['deskCompact']=meta;(q/'world.json').write_text(json.dumps(m,indent=2)+'\n')
print(json.dumps({k:v for k,v in meta.items()if k!='entries'},indent=2))

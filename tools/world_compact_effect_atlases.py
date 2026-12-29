"""Offline lossless packing of exact blossom, journal, koi and stool cells.

Reconstruct every original cell byte-for-byte wherever alpha is visible.
Keep two source pixels of original transparent guard inside each trimmed
cell, plus a separate one-pixel atlas guard. Destinations are not rescaled.
"""
import hashlib,json,shutil,subprocess,sys
from pathlib import Path
from PIL import Image
root,out=map(Path,sys.argv[1:3]);shutil.copytree(root,out)
p=out/'test';m=json.loads((p/'world.json').read_text())
js="""import {branchBounds} from './src/rooms/pond/blossom-composite.js';
import {journalCell} from './labs/world/journal-atlas.js';
import {KOI_ATLAS} from './labs/world/koi-atlas.js';
console.log(JSON.stringify({branchBounds,journal:Array.from({length:63},(_,i)=>journalCell(i+1)),koi:KOI_ATLAS}));"""
spec=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],text=True))
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def plan(parts,width):
 rows=[];cells={}
 for i,q in sorted(enumerate(parts),key=lambda pair:(-pair[1].height,-pair[1].width,pair[0])):
  w,h=q.width+2,q.height+2;possible=[r for r in rows if r['height']>=h and r['used']+w<=width]
  row=min(possible,key=lambda r:width-r['used']-w) if possible else None
  if row is None:
   row={'height':h,'used':0,'top':sum(r['height'] for r in rows)};rows.append(row)
  cells[i]=[row['used']+1,row['top']+1,q.width,q.height];row['used']+=w
 return max(r['used'] for r in rows),sum(r['height'] for r in rows),cells
def compact(path,rects):
 old=Image.open(path).convert('RGBA');oldsha=digest(path);oldbytes=path.stat().st_size
 tiles=[];offsets=[];full=[]
 for x,y,w,h in rects:
  src=old.crop((x,y,x+w,y+h));box=src.getchannel('A').getbbox()
  assert box,('empty cell',path,x,y,w,h)
  l,t,r,b=box;l,t,r,b=max(0,l-2),max(0,t-2),min(w,r+2),min(h,b+2)
  tile=src.crop((l,t,r,b));restore=Image.new('RGBA',(w,h));restore.paste(tile,(l,t))
  assert all(a==b or a[3]==b[3]==0 for a,b in zip(src.getdata(),restore.getdata())),(path,x,y)
  tiles.append(tile);offsets.append([l,t]);full.append([w,h])
 sizes=[plan(tiles,w) for w in (512,640,768,896,1024,1280,1536,1792,2048) if max(t.width+2 for t in tiles)<=w]
 w,h,cells=min((x for x in sizes if x[1]<=2048),key=lambda s:s[0]*s[1]);im=Image.new('RGBA',(w,h));entries=[]
 for i,tile in enumerate(tiles):
  x,y,tw,th=cells[i];im.paste(tile,(x,y))
  assert im.crop((x,y,x+tw,y+th)).tobytes()==tile.tobytes()
  entries.append({'cell':cells[i],'offset':offsets[i],'full':full[i]})
 im.save(path,optimize=True);assert Image.open(path).convert('RGBA').tobytes()==im.tobytes()
 oldpixels=old.width*old.height;newpixels=w*h;assert newpixels<oldpixels,(path,oldpixels,newpixels)
 return {'size':[w,h],'sha256':digest(path),'sourceSha256':oldsha,'oldPixels':oldpixels,'newPixels':newpixels,'oldBytes':oldbytes,'newBytes':path.stat().st_size,'entries':entries}
branch_path=out/'assets/layered/blossom-branches.png'
rects=[[0,0,260,241]]+[[((i+1)%4)*260+x,((i+1)//4)*241+y,w,h] for i,(x,y,w,h) in enumerate(spec['branchBounds'])]
m['blossomCompact']=compact(branch_path,rects)
m['journalCompact']=compact(p/'journal-atlas.png',spec['journal'])
m['journalAtlas'].update(size=m['journalCompact']['size'],sha256=m['journalCompact']['sha256'])
a=spec['koi'];rects=[[(i%a['columns'])*a['width'],(i//a['columns'])*a['height'],a['width'],a['height']] for i in range(128)]
m['koiCompact']={}
for n in ('orange','blue'):
 name=n+'-atlas';meta=compact(p/'pond'/(name+'.png'),rects);m['koiCompact'][n]=meta
 m['koiAtlas'][name].update(size=meta['size'],sha256=meta['sha256'],bytes=meta['newBytes'])
m['stoolCompact']=[]
for s in m['stools']:
 w,h=s['rasterCell'];rects=[[(i%10)*w+1,(i//10)*h+1,w-2,h-2] for i in range(79)]
 meta=compact(p/f"stool-{s['i']}.png",rects);m['stoolCompact'].append(meta)
 s.update(sha256=meta['sha256'],sheetSize=meta['size'])
(p/'world.json').write_text(json.dumps(m,indent=2)+'\n')
r={'blossom':m['blossomCompact'],'journal':m['journalCompact'],**m['koiCompact'],**{f'stool-{i}':s for i,s in enumerate(m['stoolCompact'])}}
report={k:{a:b for a,b in v.items()if a!='entries'} for k,v in r.items()}
report['total']={k:sum(v[k]for v in r.values())for k in ('oldPixels','newPixels','oldBytes','newBytes')}
print(json.dumps(report,indent=2))

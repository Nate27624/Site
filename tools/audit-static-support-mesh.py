"""Exact selected original alpha support tiles, merged source rectangles.
Not a renderer change, no opaque cross-layer assumption or performance claim."""
import pathlib,hashlib,zipfile,json,numpy as np
from PIL import Image,ImageFilter
P=pathlib.Path;z=P("normal.zip");assert hashlib.sha256(z.read_bytes()).hexdigest()=="7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b"
with zipfile.ZipFile(z) as f:f.extractall("_normal")
d=P("_normal/stage/test");plates=[("base-0",[55,206,2045,482],"west-isle-variant/base-0.webp"),("base-consolidated-0",[61,22,2058,1262],"sakura-variant/base-consolidated-0.webp"),("pond-0",[70,817,717,1183],"pond-0.webp"),("pond-1",[106,902,361,1293],"pond-1.webp"),("house-consolidated-1",[184,33,1340,850],"dial-variant/house-consolidated-1.webp"),("house-3",[258,205,1214,855],"projector-variant/house-3.webp"),("sofa-0",[519,573,1053,773],"sofa-0.webp"),("table-consolidated-2",[159,219,1952,1176],"gear-variant/table-consolidated-2.webp"),("rails-0",[788,787,1211,1147],"rails-0.webp")]
stats={};rows={};plan={"32":[],"64":[]}
def tile_rects(s,step):
 h,w=s.shape;open_spans={};res=[]
 for y in range(0,h,step):
  endy=min(y+step,h);spans=[];x=0
  while x<w:
   end=min(x+step,w)
   if not s[y:endy,x:end].any():x=end;continue
   left=x;x=end
   while x<w:
    end=min(x+step,w)
    if not s[y:endy,x:end].any():break
    x=end
   spans.append((left,x))
  nxt={}
  for span in spans:
   prev=open_spans.get(span)
   nxt[span]=[span[0],prev[1] if prev else y,span[1],endy]
  for span,rect in open_spans.items():
   if span not in nxt:res.append(rect)
  open_spans=nxt
 res.extend(open_spans.values())
 covered=np.zeros((h,w),dtype=np.uint8)
 for l,t,r,b in res:covered[t:b,l:r]+=1
 assert covered.max()<=1 and not np.any(s&(covered==0))
 return res,int(covered.sum())
for name,box,file in plates:
 x,y,r,b=box;im=Image.open(d/file).convert("RGBA");a=np.array(im)[:,:,3];assert a.shape==(b-y,r-x)
 support=np.array(Image.fromarray((a>0).astype(np.uint8)*255).filter(ImageFilter.MaxFilter(7)))>0
 entry={"rectPixels":int(a.size),"nonzero":int((a>0).sum()),"guardedSupport":int(support.sum()),"tiles":{}}
 for step in (16,32,48,64,96):
  rects,pixels=tile_rects(support,step)
  assert not np.any(a[(np.array(Image.fromarray((a>0).astype(np.uint8)*255).filter(ImageFilter.MaxFilter(7)))==0)])
  entry["tiles"][step]={"rects":len(rects),"pixels":pixels}
  if step in (32,64):plan[str(step)].append({"id":name,"box":box,"size":[int(a.shape[1]),int(a.shape[0])],"sha256":hashlib.sha256((d/file).read_bytes()).hexdigest(),"rects":rects})
  x=stats.setdefault(step,{"rects":0,"pixels":0,"source":0})
  x["rects"]+=len(rects);x["pixels"]+=pixels;x["source"]+=int(a.size)
 rows[name]=entry
print("SUPPORT",json.dumps(rows,separators=(",",":")))
print("TOTALS",json.dumps(stats,separators=(",",":")))

print("TILE_PLAN",json.dumps(plan,separators=(",",":")))

print("ASSET_INVENTORY",json.dumps(sorted([[p.relative_to(P("_normal/stage")).as_posix(),p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest()] for p in P("_normal/stage").rglob("*") if p.is_file()],key=lambda x:x[1],reverse=True),separators=(",",":")))

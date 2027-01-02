"""Build a deterministic sparse exact source/matte pack from pinned original c75 captures."""
import gzip,hashlib,json,math,pathlib,struct,sys
from PIL import Image,ImageChops
P=pathlib.Path;src=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir(exist_ok=True)
W,H=716,427;SW,SH=473,280
lo=Image.open(src/"lower.png").convert("RGBA");u0=Image.open(src/"upper-0.52.png").convert("RGBA");u1=Image.open(src/"upper-0.6.png").convert("RGBA")
mask=Image.open(src/"dome-dynamic-mask.png").convert("L");idle=Image.open(src/"dome-idle.png").convert("RGBA")
assert lo.size==u0.size==u1.size==(W,H) and mask.size==idle.size==(SW,SH)
assert sum(v>0 for v in mask.getdata())==14461
haloBoxes=[(205,310,269,372),(415,310,479,372)]
outside=ImageChops.difference(u0,u1)
for b in haloBoxes:outside.paste((0,0,0,0),b)
assert not any(x.getbbox() for x in outside.split()),"Upper rail endpoints exceed original support"
def pm(q):return tuple(round(q[i]*q[3]/255) for i in range(3))+(q[3],)
def sourceCoords(x,y):
 px=(x+.5-3.5)/1.5-.5;py=(y+.5-3.5)/1.5-.5
 ix=math.floor(px);iy=math.floor(py)
 return [(max(0,min(SW-1,ix+dx)),max(0,min(SH-1,iy+dy))) for dy in (0,1) for dx in (0,1)],(px-ix,py-iy)
projected=[];used=set();m=mask.load()
for y in range(H):
 for x in range(W):
  # Exact original DOM's projected rectangle; transparent outside.
  if not (3.5<=x+.5<=713 and 3.5<=y+.5<=423.5):continue
  coords,f=sourceCoords(x,y)
  if any(m[q] for q in coords):
   projected.append(y*W+x);used.update(q[1]*SW+q[0] for q in coords)
source=sorted(used)
assert len(projected)<65535 and len(source)<24000
sourceMap=[0]*(SW*SH);projectMap=[0]*(W*H)
for i,j in enumerate(source,1):sourceMap[j]=i
for i,j in enumerate(projected,1):projectMap[j]=i
pidx=[(j%W,j//W) for j in projected]
matte=bytes(v for image in (lo,u0,u1) for q in pidx for v in pm(image.getpixel(q)))
# Static hit alpha from exact cached original source. Original radius3 threshold20.
hit=idle.getchannel("A").tobytes()
raw=b"DOMERIB1"+struct.pack("<IIIIII",SW,SH,W,H,len(source),len(projected))+struct.pack("<"+"H"*len(sourceMap),*sourceMap)+struct.pack("<"+"H"*len(projectMap),*projectMap)+matte+hit
asset=gzip.compress(raw,compresslevel=9,mtime=0);(out/"dome-ribs.bin.gz").write_bytes(asset)
# CPU witness of exact sparse projected interpolation, using original source readbacks and captured ordered mattes.
report={"format":"DOMERIB1","rawBytes":len(raw),"bytes":len(asset),"sha256":hashlib.sha256(asset).hexdigest(),"sourcePixels":len(source),"projectedPixels":len(projected),"sourceColumns":256,"sourceRows":math.ceil(len(source)/256),"matteColumns":256,"matteRows":math.ceil(len(projected)/256),"sourceProof":53265457174,"samples":[]}
def over(fg,bg):return tuple(fg[k]+(1-fg[3]/255)*bg[k] for k in range(4))
proof=json.loads((src/"report.json").read_text())
for i,row in enumerate(proof["samples"]):
 raw=Image.open(src/f"active-{i}.png").convert("RGBA");full=Image.open(src/f"full-{i}.png").convert("RGBA")
 assert raw.size==(SW,SH)
 err=[];count=0
 for q in pidx:
  coords,(fx,fy)=sourceCoords(*q);weights=((1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy)
  d=tuple(sum(pm(raw.getpixel(c))[k]*w for c,w in zip(coords,weights))*row["opacity"] for k in range(4))
  lower=pm(lo.getpixel(q));a0=pm(u0.getpixel(q));a1=pm(u1.getpixel(q))
  n=next((n for n,b in enumerate(haloBoxes) if b[0]<=q[0]<b[2] and b[1]<=q[1]<b[3]),None)
  blend=.5+.5*math.sin(row["t"]+(670,810)[n]) if n is not None else 0
  upper=tuple(x+(y-x)*blend for x,y in zip(a0,a1))
  predicted=over(upper,over(d,lower));ref=pm(full.getpixel(q))
  err.extend(abs(round(x)-y) for x,y in zip(predicted,ref))
 err.sort();r={"age":row["age"],"time":row["t"],"mean":sum(err)/len(err),"p95":err[int(.95*len(err))],"peak":max(err)};report["samples"].append(r);print("DOME_SPARSE_CPU",json.dumps(r),flush=True)
(out/"manifest.json").write_text(json.dumps(report,indent=2));print("DOME_SPARSE_PACK",json.dumps(report),flush=True)

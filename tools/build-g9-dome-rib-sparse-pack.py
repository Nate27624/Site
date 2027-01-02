"""Build exact projected sparse dome source pack; compare active math to actual original source."""
import gzip,hashlib,json,math,pathlib,struct,sys
from PIL import Image,ImageChops
P=pathlib.Path;src=P(sys.argv[1]);roof=P(sys.argv[2]);out=P(sys.argv[3]);out.mkdir(exist_ok=True)
W,H=716,427;SW,SH=473,280
lo=Image.open(src/"lower.png").convert("RGBA");u0=Image.open(src/"upper-0.52.png").convert("RGBA");u1=Image.open(src/"upper-0.6.png").convert("RGBA")
mask=Image.open(src/"dome-dynamic-mask.png").convert("L");pmask=Image.open(src/"projected-dynamic-mask.png").convert("L");idle=Image.open(src/"dome-idle.png").convert("RGBA")
assert lo.size==u0.size==u1.size==pmask.size==(W,H) and mask.size==idle.size==(SW,SH)
assert sum(v>0 for v in mask.getdata())==14461 and sum(v>0 for v in pmask.getdata())==53980
atlas=Image.open(roof/"dome-rail-endpoints.webp").convert("RGBA");assert atlas.size==(853,858)
guard=atlas.load()
def roofMarked(x,y):return bool(guard[721+x//8,131+y][0]&(1<<(x%8)))
def mapNative(x,y):
 p=(x+.5-3.5)/1.5-.5;q=(y+.5-3.5)/1.5-.5
 return any(mask.getpixel((max(0,min(SW-1,math.floor(p)+dx)),max(0,min(SH-1,math.floor(q)+dy)))) for dy in (0,1) for dx in (0,1))
# Independent mathematically conservative support from native dilated mask through the exact projected bilinear footprint.
# Compare against full geometric projection guard, then actual source phases, and retain selected roof stencil only.
native=set(y*W+x for y in range(H) for x in range(W) if 3.5<=x+.5<=713 and 3.5<=y+.5<=423.5 and mapNative(x,y))
geometric=set(i for i,v in enumerate(pmask.getdata()) if v)
allDiff=set()
for i in range(8):
 d=ImageChops.difference(Image.open(src/f"projected-{i}.png").convert("RGBA"),Image.open(src/f"idle-projected-{i}.png").convert("RGBA"));allDiff.update(j for j,v in enumerate(d.getdata()) if any(v))
print("DOME_PROJECTED_MASK_COUNTS",len(native),len(geometric),len(allDiff),len(allDiff-native),len(allDiff-geometric),sum(not roofMarked(j%W,j//W) for j in allDiff),flush=True)
assert allDiff<=geometric and all(roofMarked(j%W,j//W) for j in allDiff),"Original active source escapes exact roof stencil"
selected=sorted(j for j in (native if allDiff<=native else geometric) if roofMarked(j%W,j//W))
assert set(selected)>=allDiff
rank=[0]*(W*H)
for n,j in enumerate(selected,1):rank[j]=n
assert len(selected)<65535
def pm(q):return tuple(round(q[i]*q[3]/255) for i in range(3))+(q[3],)
pidx=[(j%W,j//W) for j in selected]
matte=bytes(v for im in (lo,u0,u1) for xy in pidx for v in pm(im.getpixel(xy)))
hit=idle.getchannel("A").tobytes()
raw=b"DOMERIB2"+struct.pack("<IIIII",SW,SH,W,H,len(selected))+struct.pack("<"+"H"*len(rank),*rank)+matte+hit
packed=gzip.compress(raw,compresslevel=9,mtime=0);(out/"dome-ribs-projected.bin.gz").write_bytes(packed)
report={"format":"DOMERIB2","rawBytes":len(raw),"bytes":len(packed),"sha256":hashlib.sha256(packed).hexdigest(),"pixels":len(selected),"nativeProjectionMask":len(native),"geometricMask":len(geometric),"actualUnion":len(allDiff),"actualOutsideNative":len(allDiff-native),"oldStencilEscape":0,"sourceProof":53267620054,"samples":[]}
haloBoxes=[(205,310,269,372),(415,310,479,372)]
def over(f,b,quant=False):
 q=tuple(f[k]+(1-f[3]/255)*b[k] for k in range(4));return tuple(round(x) for x in q) if quant else q
def errs(a,b):return tuple(abs(round(x)-y) for x,y in zip(a,b))
proof=json.loads((src/"report.json").read_text())
for i,row in enumerate(proof["samples"]):
 one=Image.open(src/f"projected-one-{i}.png").convert("RGBA");projected=Image.open(src/f"projected-{i}.png").convert("RGBA");full=Image.open(src/f"full-{i}.png").convert("RGBA")
 hist={k:[] for k in ("continuous","quantized","projectedDirect","projectedDirectQuantized")}
 for xy in pidx:
  n=next((n for n,b in enumerate(haloBoxes) if b[0]<=xy[0]<b[2] and b[1]<=xy[1]<b[3]),None);blend=.5+.5*math.sin(row["t"]+(670,810)[n]) if n is not None else 0
  lower=pm(lo.getpixel(xy));a0=pm(u0.getpixel(xy));a1=pm(u1.getpixel(xy));upper=tuple(x+(y-x)*blend for x,y in zip(a0,a1));d=tuple(x*row["opacity"] for x in pm(one.getpixel(xy)));direct=pm(projected.getpixel(xy));ref=pm(full.getpixel(xy))
  hist["continuous"].extend(errs(over(upper,over(d,lower)),ref));hist["quantized"].extend(errs(over(tuple(round(x) for x in upper),over(tuple(round(x) for x in d),lower,True),True),ref))
  hist["projectedDirect"].extend(errs(over(upper,over(direct,lower)),ref));hist["projectedDirectQuantized"].extend(errs(over(tuple(round(x) for x in upper),over(direct,lower,True),True),ref))
 r={"time":row["t"],"age":row["age"]}
 for k,e in hist.items():e.sort();r[k]={"mean":sum(e)/len(e),"p95":e[int(.95*len(e))],"peak":max(e)}
 report["samples"].append(r);print("DOME_PROJECTED_CPU",json.dumps(r),flush=True)
(out/"manifest.json").write_text(json.dumps(report,indent=2));print("DOME_PROJECTED_PACK",json.dumps(report),flush=True)

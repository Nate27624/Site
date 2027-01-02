"""Read-only nominal static alpha overdraw in exact selected authored pixel grid."""
import pathlib,hashlib,zipfile,json,numpy as np
from PIL import Image,ImageFilter
P=pathlib.Path;z=P("normal.zip");assert hashlib.sha256(z.read_bytes()).hexdigest()=="133e36c4a54fa6956389acacdfa8a8ed6b94f87dd7270d03a535559d1f0c904c"
with zipfile.ZipFile(z) as f:f.extractall("_normal")
d=P("_normal/stage/test")
# Exact original source order and authored source coordinates independently derived
# from selected full73 runtime map in 53256415337. These are x0,y0,x1,y1, not width/height.
plates=[("base-0",[55,206,2045,482],"base-0.webp"),("base-consolidated-0",[61,22,2058,1262],"sakura-variant/base-consolidated-0.webp"),("pond-0",[70,817,717,1183],"pond-0.webp"),("pond-1",[106,902,361,1293],"pond-1.webp"),("house-consolidated-1",[184,33,1340,850],"dial-variant/house-consolidated-1.webp"),("house-3",[258,205,1214,855],"projector-variant/house-3.webp"),("sofa-0",[519,573,1053,773],"sofa-0.webp"),("table-consolidated-2",[159,219,1952,1176],"gear-variant/table-consolidated-2.webp"),("rails-0",[788,787,1211,1147],"rails-0.webp")]
w=max(b[2] for _,b,_ in plates);h=max(b[3] for _,b,_ in plates)
later=np.zeros((h,w),dtype=bool);coverage=np.zeros((h,w),dtype=np.uint8);out=[]
for name,box,file in reversed(plates):
 x,y,r,b=box;rgba=np.array(Image.open(d/file).convert("RGBA"));assert rgba.shape==(b-y,r-x,4),(name,rgba.shape,box)
 a=rgba[:,:,3];opaque=(a==255);nonzero=(a>0)
 # 3px erosion on each side conservatively protects linear interpolation
 # and rounding in later opaque layers. This is a nominal source estimate,
 # NOT a shader or actual rendered-pixel acceptance proof.
 safe=np.array(Image.fromarray(np.pad(later.astype(np.uint8)*255,3)).filter(ImageFilter.MinFilter(7)))[3:-3,3:-3]==255
 covered=safe[y:b,x:r];q={"plate":name,"bounds":box,"rectPixels":int(a.size),"nonzero":int(nonzero.sum()),"fullyOpaque":int(opaque.sum()),"nonzeroOccludedByLaterOpaque":int((covered&nonzero).sum()),"tilePotential":{}}
 for step in (32,64,96,128):
  removed=0;runs=0;total=0
  for ty in range(0,b-y,step):
   kept=False
   for tx in range(0,r-x,step):
    ys=slice(ty,min(ty+step,b-y));xs=slice(tx,min(tx+step,r-x));n=covered[ys,xs].size;total+=n
    skip=bool(covered[ys,xs].all())
    if skip:removed+=n;kept=False
    elif not kept:runs+=1;kept=True
  q["tilePotential"][step]={"opaqueOccludedPixelsSkipped":removed,"keptHorizontalRuns":runs,"total":total}
 later[y:b,x:r]|=opaque;coverage[y:b,x:r]+=nonzero.astype(np.uint8);out.append(q)
print("PLATE_AUDIT",json.dumps(list(reversed(out)),separators=(",",":")))
print("TOTALS",json.dumps({"authoredGrid":[w,h],"rectPixels":sum(x["rectPixels"] for x in out),"nonzeroSamples":sum(x["nonzero"] for x in out),"opaqueOverdrawCovered":sum(x["nonzeroOccludedByLaterOpaque"] for x in out),"overlap2PlusPixels":int((coverage>=2).sum()),"overlap3PlusPixels":int((coverage>=3).sum()),"maxStaticLayerCoverage":int(coverage.max()),"tile64CoveredPixels":sum(x["tilePotential"][64]["opaqueOccludedPixelsSkipped"] for x in out),"tile64KeptRuns":sum(x["tilePotential"][64]["keptHorizontalRuns"] for x in out),"scope":"nominal source alpha overdraw only; no actual runtime order, shader performance, or visual pass claim"}))

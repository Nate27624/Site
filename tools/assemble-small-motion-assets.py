"""Copy immutable e236 stage to isolated output and apply reviewed clean captures.
This produces authoring assets only, not runnable until the exact source is
rebundled and manifest/profile stamps updated. Never write original stage.
"""
import argparse,hashlib,io,json,shutil,zipfile
from pathlib import Path,PurePosixPath
from PIL import Image,ImageChops
sha=lambda b:hashlib.sha256(b).hexdigest()
ARTIFACT="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
MANIFEST="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
MAP="e62c3bbfdb422c10f7d05bca5714d7bf51d9c819dabae3cd873c862f3e6abca2"
KNOWN={"rocket":("rocket-thruster","base-consolidated-0","base",54,"rocketMotion"),
       "puppy":("lab-puppy","table-consolidated-2","table",160,"puppyMotion")}
def sparse(alpha):
 # Exact existing bake_sparse_plate_support algorithm; only affected plates.
 w,h=alpha.size;tile=128;rows=[];occupied=0;total=((w+tile-1)//tile)*((h+tile-1)//tile);active={}
 for y in range(0,h,tile):
  runs=[];start=None
  for x in range(0,w,tile):
   nonempty=bool(alpha.crop((x,y,min(w,x+tile),min(h,y+tile))).getbbox());occupied+=nonempty
   if nonempty and start is None:start=x
   if not nonempty and start is not None:runs.append((start,x));start=None
  if start is not None:runs.append((start,w))
  next_active={}
  for l,r in runs:
   old=active.pop((l,r),None);next_active[(l,r)]=(l,old[1]if old else y,r,min(h,y+tile))
  rows.extend(active.values());active=next_active
 rows.extend(active.values())
 if not rows or occupied/total>.65:return None
 return [[l/w,t/h,(r-l)/w,(b-t)/h]for l,t,r,b in rows]
def copy_verified(archive,out):
 assert sha(archive.read_bytes())==ARTIFACT and not out.exists()
 with zipfile.ZipFile(archive)as z:
  assert sha(z.read("fixed/stage.sha256"))==MANIFEST
  rows=dict((n,h)for h,n in (line.split(maxsplit=1)for line in z.read("fixed/stage.sha256").decode().splitlines()))
  assert len(rows)==82
  assert {n for n in z.namelist()if n.startswith("fixed/stage/")and not n.endswith("/")}=={"fixed/"+n for n in rows}
  for n,h in rows.items():
   p=PurePosixPath(n);assert not p.is_absolute() and ".." not in p.parts and p.parts[0]=="stage"
   data=z.read("fixed/"+n);assert sha(data)==h
   f=out/Path(*p.parts[1:]);f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data)
 assert sha((out/"test/world.json").read_bytes())==MAP
 return rows
def apply_target(root,capture,m,name,proof):
 effect,plate,band,order,key=KNOWN[name]
 assert proof["target"]==name and proof["plate"]==plate and proof["source"]["order"]==order
 assert proof["guardPeakRGBA"]==proof["outsidePeakRGBA"]==proof["nativeRemovalOutsidePeakRGBA"]==0
 assert proof["splitCompositePeakRGBA"]<=1 and proof["originalVsCleanCropPeakRGBA"]>0
 assert key not in m and effect not in m["boxes"]
 old=next(l for l in m["layers"]if l[0]==plate);_,x,y,r,b=old
 a,c,d,e=proof["sourceROI"];assert x<=a<d<=r and y<=c<e<=b
 path=root/"test"/(plate+".webp");source=path.read_bytes()
 assert sha(source)==proof["originalPlateSha256"]
 new=(capture/(plate+".webp")).read_bytes();assert sha(new)==proof["newPlateSha256"]
 im=Image.open(io.BytesIO(source)).convert("RGBA");replacement=Image.open(io.BytesIO(new)).convert("RGBA")
 assert replacement.size==im.size==(r-x,b-y)
 delta=ImageChops.difference(im,replacement);delta.paste((0,0,0,0),(a-x,c-y,d-x,e-y))
 assert all(v==0 for _,v in delta.getextrema()),"Modified unrelated source pixels"
 path.write_bytes(new)
 if name=="rocket":
  # Native canvas geometry differs from host CSS image by 1/64 px in
  # height. Preserve the actual measured source canvas affine at runtime;
  # capture ROI guarded both projections, no new pixels outside it.
  nx,ny,nw,nh=proof["native"]["box"];runtimeBox=[nx+120*nw/473,ny+44*nh/166,180*nw/473,92*nh/166]
 else:runtimeBox=proof["box"]
 m["boxes"][effect]=runtimeBox
 slots=m["painterBands"][band];idx=next(i for i,s in enumerate(slots)if s=={"plate":plate})
 slots.insert(idx+1,{"effect":effect})
 f=proof.get("foreground")
 assert bool(proof["laterNonzero"])==bool(f)
 if f:
  assert f["layer"]==[f["name"],*proof["sourceROI"]]
  data=(capture/(f["name"]+".webp")).read_bytes();assert sha(data)==f["sha256"]
  imF=Image.open(io.BytesIO(data)).convert("RGBA");assert imF.size==(d-a,e-c)and sum(imF.getchannel("A").histogram()[1:])==proof["laterNonzero"]
  (root/"test"/(f["name"]+".webp")).write_bytes(data);m["layers"].append(f["layer"]);slots.insert(idx+2,{"plate":f["name"]})
  support=sparse(imF.getchannel("A"))
  if support:m["alphaSupport"][f["name"]]=support
 support=sparse(replacement.getchannel("A"))
 if support:m["alphaSupport"][plate]=support
 else:m["alphaSupport"].pop(plate,None)
 # Preserve original proof and explicitly record the localized authored
 # restoration instead of silently passing a new asset off as an old bake.
 original=next(g for g in m["staticMerge"]["groups"]if g["name"]==plate)
 assert original["sha256"]==proof["originalPlateSha256"]
 original["referenceSha256"]=original["sha256"];original["sha256"]=proof["newPlateSha256"];original["nativeSmallMotion"]=effect
 member=next(q for q in m["captureMembers"]if q["order"]==order);assert member==proof["source"]
 member["capture"]="live"
 m["effectSources"].append({**proof["source"],"band":band,"box":proof["box"],"visible":True,"originallyHidden":False,"axisAligned":True,"nativeSmallMotion":effect})
 if name=="puppy":
  info=proof["sprite"];sprite=(capture/"puppy.png").read_bytes();alpha=(capture/"puppy-alpha.bin").read_bytes()
  assert sha(sprite)==info["sha256"]and sha(alpha)==info["alphaSha256"]and len(alpha)==80*65 and info["size"]==[80,65]and info["roundTripPeak"]==0
  image=Image.open(io.BytesIO(sprite)).convert("RGBA");assert image.getchannel("A").tobytes()==alpha
  l,t,r,b=image.getchannel("A").getbbox();assert [l,t,r-l,b-t]==info["alphaBounds"]
  (root/"test"/"puppy.png").write_bytes(sprite);(root/"test"/"puppy-alpha.bin").write_bytes(alpha)
 m[key]={**proof,"runtimeBox":runtimeBox,"nativeSource":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1"}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument("archive",type=Path);p.add_argument("capture",type=Path);p.add_argument("out",type=Path);a=p.parse_args()
 proof=json.loads((a.capture/"capture-proof.json").read_text());assert proof["pass"]is True and proof["source"]=="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"and proof["frozenStage"]==MANIFEST
 assert proof["nativeBuild"]["revision"]=="66848c480d9c"and proof["nativeBuild"]["main_sha256"]=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
 assert set(proof["targets"])and set(proof["targets"])<=set(KNOWN)
 rows=copy_verified(a.archive,a.out);mapPath=a.out/"test/world.json";m=json.loads(mapPath.read_text())
 for name,target in proof["targets"].items():apply_target(a.out,a.capture,m,name,target)
 mapPath.write_text(json.dumps(m,separators=(",",":"))+"\n")
 changed={n for n,h in rows.items()if sha((a.out/Path(*PurePosixPath(n).parts[1:])).read_bytes())!=h}
 assert changed=={"stage/test/world.json",*("stage/test/"+KNOWN[n][1]+".webp"for n in proof["targets"])}
 print("Localized native assets verified; NOT executable until source bundle + profile stamp + strict acceptance.")
if __name__=="__main__":main()

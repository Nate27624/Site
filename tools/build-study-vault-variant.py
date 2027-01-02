"""Reproduce exact original vault-clean rack-composed table asset and bounded source."""
import hashlib,json,pathlib,sys,shutil
from PIL import Image,ImageChops
P=pathlib.Path
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def build(repo,out):
 root=repo/"labs/world/art/optional-study-vault";meta=json.loads((root/"manifest.json").read_text())
 assert meta["schema"]=="original-study-vault-clean-source-v1" and meta["cleanCaptureRun"]==53241493144
 for row in meta["sources"]:
  p=root/row["name"];assert p.stat().st_size==row["bytes"] and sha(p)==row["sha256"],row["name"]
 p=repo/"labs/world/art/frozen-c75/base-consolidated-0.webp"
 assert sha(p)==meta["canonicalBasePlate"]["sha256"]
 source=Image.open(p).convert("RGBA");assert source.size==(1997,1240)
 patch=Image.open(root/"vault-clean-patch.png").convert("RGBA");mask=Image.open(root/"vault-clean-mask.png").convert("L")
 assert patch.size==mask.size==(111,212) and set(mask.getdata())<={0,255} and sum(x==255 for x in mask.getdata())==18628
 rect=tuple(meta["cleanPlate"]["patchRect"]);before=source.crop(rect)
 for old,new,a in zip(before.getdata(),patch.getdata(),mask.getdata()):
  assert a or old==new,"Unrelated plate pixel changed"
 clean=source.copy();clean.paste(patch,rect[:2]);out.mkdir(parents=True,exist_ok=True)
 dest=out/"base-consolidated-0.webp";clean.save(dest,lossless=True,method=2,exact=True)
 assert dest.stat().st_size==2191744 and sha(dest)==meta["cleanPlate"]["sha256"],"Clean table asset is not exact"
 assert Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 diff=ImageChops.difference(source,clean)
 diff.paste((0,0,0,0),rect);assert not any(c.getbbox() for c in diff.split())
 print("Exact vault clean base",sha(dest))
if __name__=="__main__":build(P(sys.argv[1]),P(sys.argv[2]))

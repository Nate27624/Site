"""Reproduce exact original study-clean rack-composed table asset and bounded source."""
import hashlib,json,pathlib,sys,shutil
from PIL import Image,ImageChops
P=pathlib.Path
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def build(repo,out):
 root=repo/"labs/world/art/optional-study-books";meta=json.loads((root/"manifest.json").read_text())
 assert meta["schema"]=="original-study-books-clean-source-v1" and meta["cleanCaptureRun"]==53240242369 and meta["sourceCaptureRun"]==53240417813
 for row in meta["sources"]:
  p=root/row["name"];assert p.stat().st_size==row["bytes"] and sha(p)==row["sha256"],row["name"]
 p=repo/"labs/world/art/optional-server-rack/table-consolidated-2.webp"
 assert sha(p)==meta["canonicalRackPlate"]["sha256"] and p.stat().st_size==594260
 source=Image.open(p).convert("RGBA");assert source.size==(1793,957)
 patch=Image.open(root/"study-clean-patch.png").convert("RGBA");mask=Image.open(root/"study-clean-mask.png").convert("L")
 assert patch.size==mask.size==(124,73) and set(mask.getdata())<={0,255} and sum(x==255 for x in mask.getdata())==6169
 rect=tuple(meta["cleanPlate"]["patchRect"]);before=source.crop(rect)
 for old,new,a in zip(before.getdata(),patch.getdata(),mask.getdata()):
  assert a or old==new,"Unrelated plate pixel changed"
 clean=source.copy();clean.paste(patch,rect[:2]);out.mkdir(parents=True,exist_ok=True)
 dest=out/"table-consolidated-2.webp";clean.save(dest,lossless=True,method=2,exact=True)
 assert dest.stat().st_size==585058 and sha(dest)==meta["cleanPlate"]["sha256"],"Clean table asset is not exact"
 assert Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 diff=ImageChops.difference(source,clean)
 diff.paste((0,0,0,0),rect);assert not any(c.getbbox() for c in diff.split())
 shutil.copyfile(root/"study-source.png",out/"study-source.png")
 assert Image.open(out/"study-source.png").size==(137,83)
 print("Exact study source/clean table",sha(dest),sha(out/"study-source.png"))
if __name__=="__main__":build(P(sys.argv[1]),P(sys.argv[2]))

"""Exact pinned source clean house-3 region, no other pixel changes."""
import hashlib,json,pathlib,sys
from PIL import Image,ImageChops
P=pathlib.Path
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def build(repo,out):
 root=repo/"labs/world/art/optional-star-beam";meta=json.loads((root/"manifest.json").read_text())
 assert meta["schema"]=="original-star-beam-clean-source-v1" and meta["captureRun"]==53244415344
 for row in meta["sources"]:
  p=root/row["name"];assert p.stat().st_size==row["bytes"] and sha(p)==row["sha256"],row["name"]
 p=repo/"labs/world/art/frozen-c75/house-3.webp";assert sha(p)==meta["canonical"]["sha256"] and p.stat().st_size==176978
 source=Image.open(p).convert("RGBA");assert source.size==(956,650)
 patch=Image.open(root/"beam-clean-patch.png").convert("RGBA");mask=Image.open(root/"beam-clean-mask.png").convert("L")
 assert patch.size==mask.size==(83,200) and set(mask.getdata())<={0,255} and sum(x==255 for x in mask.getdata())==13411
 rect=tuple(meta["clean"]["rect"])
 for old,new,a in zip(source.crop(rect).getdata(),patch.getdata(),mask.getdata()):assert a or old==new,"Unrelated plate pixel changed"
 clean=source.copy();clean.paste(patch,rect[:2]);out.mkdir(parents=True,exist_ok=True)
 dest=out/"house-3.webp";clean.save(dest,lossless=True,method=2,exact=True)
 assert dest.stat().st_size==164296 and sha(dest)==meta["clean"]["sha256"]
 assert Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 diff=ImageChops.difference(source,clean);diff.paste((0,0,0,0),rect);assert not any(c.getbbox() for c in diff.split())
 print("Exact beam clean source",sha(dest))
if __name__=="__main__":build(P(sys.argv[1]),P(sys.argv[2]))

"""Exact original sakura selected clean base and immutable resident textures.
Keep vault and dish source support disjoint, one final selected base only.
"""
import hashlib,json,pathlib,shutil,sys
from PIL import Image
P=pathlib.Path
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def build(repo,out):
 root=repo/"labs/world/art/optional-sakura-isle";m=json.loads((root/"manifest.json").read_text())
 assert m["schema"]=="original-sakura-isle-source-v1" and m["captureRun"]==53251728751 and m["repeatedCaptureJob"]==164910819315
 for r in m["sources"]:
  p=root/r["name"];assert p.stat().st_size==r["bytes"] and sha(p)==r["sha256"]
 p=repo/"labs/world/art/frozen-c75/base-consolidated-0.webp";assert sha(p)==m["parent"];base=Image.open(p).convert("RGBA");assert base.size==(1997,1240)
 rect=tuple(m["clean"]["rect"]);assert rect==(1821,919,1982,1141) and rect[1]>740
 mask=Image.open(root/"sakura-clean-mask.png").convert("L");patch=Image.open(root/"sakura-clean-patch.png").convert("RGBA");later=Image.open(root/"sakura-native-later.png").convert("RGBA")
 assert mask.size==patch.size==later.size==(161,222) and set(mask.getdata())<={0,255} and sum(x==255 for x in mask.getdata())==28427
 assert base.crop(rect).tobytes()==Image.open(root/"sakura-canonical-parent.png").convert("RGBA").tobytes()
 changed=occupied=0
 for i,(a,b,c,d) in enumerate(zip(base.crop(rect).getdata(),patch.getdata(),later.getdata(),mask.getdata())):
  if d:assert b==c;changed+=a!=b;occupied+=c[3]>0
  else:assert a==b
 assert (changed,occupied)==(12711,425)
 clean=base.copy();clean.paste(patch,rect[:2]);assert hashlib.sha256(clean.tobytes()).hexdigest()==m["clean"]["decodedSha256"]
 out.mkdir(parents=True,exist_ok=False);dest=out/"base-consolidated-0.webp";clean.save(dest,lossless=True,method=2,exact=True)
 assert sha(dest)==m["clean"]["sha256"] and dest.stat().st_size==m["clean"]["bytes"] and Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 for name,dims in (("sakura-body-source.png",(242,228)),("sakura-water-source.png",(32,184))):
  assert Image.open(root/name).size==dims;shutil.copy2(root/name,out/name)
 print("Exact selected sakura clean base",sha(dest),dest.stat().st_size)
if __name__=="__main__":build(P(sys.argv[1]).resolve(),P(sys.argv[2]).resolve())

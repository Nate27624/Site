"""Deterministically reconstruct the two clean original base-0 supports.
Preserve all canonical pixels outside exact source support and packed RAW sky.
"""
import hashlib,json,pathlib,shutil,sys
from PIL import Image
P=pathlib.Path;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def build(repo,out):
 root=repo/"labs/world/art/optional-outer-isles";m=json.loads((root/"manifest.json").read_text())
 assert m["schema"]=="original-west-east-isles-v1" and m["captureRun"]==53256528687 and m["repeatedCaptureJob"]==164925905263
 for r in m["sources"]:
  p=root/r["name"];assert p.stat().st_size==r["bytes"] and sha(p)==r["sha256"]
 p=repo/"labs/world/art/frozen-c75/base-0.webp";assert sha(p)==m["parent"] and p.stat().st_size==m["parentBytes"]
 base=Image.open(p).convert("RGBA");assert base.size==(1990,276)
 clean=base.copy();changed=0
 assert m["clean"]["supports"]=={"west-isle":[0,0,132,239],"east-isle":[1879,108,1990,276]}
 for id,rect in m["clean"]["supports"].items():
  patch=Image.open(root/(id+"-clean.png")).convert("RGBA");under=Image.open(root/(id+"-under.png")).convert("RGBA");parent=Image.open(root/(id+"-parent.png")).convert("RGBA")
  assert base.crop(rect).tobytes()==parent.tobytes() and patch.tobytes()==under.tobytes() and under.getchannel("A").getbbox() is None
  changed+=sum(a!=b for a,b in zip(parent.getdata(),patch.getdata()));clean.paste(patch,rect[:2])
 assert changed==m["clean"]["changed"]==47073 and hashlib.sha256(clean.tobytes()).hexdigest()==m["clean"]["decodedSha256"]
 out.mkdir(parents=True,exist_ok=False);dest=out/"base-0.webp";clean.save(dest,lossless=True,method=2,exact=True)
 assert sha(dest)==m["clean"]["sha256"] and dest.stat().st_size==m["clean"]["bytes"] and Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 print("SELECTED_OUTER_BASE",sha(dest),dest.stat().st_size,"nonzeroAlpha",sum(x>0 for x in clean.getchannel("A").getdata()),"alphaBBox",clean.getchannel("A").getbbox())
 for id,spec in m["original"].items():
  for role,dims in (("body",spec["bodyGrid"][2:]),("water",[2*x for x in spec["water"][2:]])):
   name=id+"-"+role+"-source.png";assert Image.open(root/name).size==tuple(dims);shutil.copy2(root/name,out/name)
if __name__=="__main__":build(P(sys.argv[1]).resolve(),P(sys.argv[2]).resolve())

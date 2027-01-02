"""Deterministic source-only clean west island plate, exact untouched east."""
import hashlib,json,pathlib,shutil,sys
from PIL import Image
P=pathlib.Path;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def build(repo,out):
 root=repo/"labs/world/art/optional-west-isle";m=json.loads((root/"manifest.json").read_text())
 assert m["schema"]=="original-west-isle-v1" and m["captureRun"]==53256528687 and m["repeatedCaptureJob"]==164925905263
 for r in m["sources"]:
  p=root/r["name"];assert p.stat().st_size==r["bytes"] and sha(p)==r["sha256"]
 p=repo/"labs/world/art/frozen-c75/base-0.webp";assert sha(p)==m["parent"]=="175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1" and p.stat().st_size==m["parentBytes"]==30088
 base=Image.open(p).convert("RGBA");assert base.size==(1990,276)
 rect=tuple(m["support"]);assert rect==(0,0,132,239)
 patch=Image.open(root/"west-isle-clean.png").convert("RGBA");under=Image.open(root/"west-isle-under.png").convert("RGBA");parent=Image.open(root/"west-isle-parent.png").convert("RGBA")
 assert base.crop(rect).tobytes()==parent.tobytes() and patch.tobytes()==under.tobytes() and under.getchannel("A").getbbox() is None
 clean=base.copy();clean.paste(patch,rect[:2])
 east=(1879,108,1990,276);assert clean.crop(east).tobytes()==base.crop(east).tobytes()
 changed=sum(a!=b for a,b in zip(parent.getdata(),patch.getdata()));assert changed>0
 out.mkdir(parents=True,exist_ok=False);dest=out/"base-0.webp";clean.save(dest,lossless=True,method=2,exact=True)
 assert Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 report={"sha256":sha(dest),"bytes":dest.stat().st_size,"decodedSha256":hashlib.sha256(clean.tobytes()).hexdigest(),"changed":changed,"nonzeroAlpha":sum(x>0 for x in clean.getchannel("A").getdata()),"eastSHA256":hashlib.sha256(clean.crop(east).tobytes()).hexdigest()}
 if "clean" in m:assert report==m["clean"],(report,m["clean"])
 print("WEST_CLEAN",json.dumps(report),flush=True)
 for role,dims in (("body",[290,240]),("water",[38,394])):
  name="west-isle-"+role+"-source.png";assert Image.open(root/name).size==tuple(dims);shutil.copy2(root/name,out/name)
if __name__=="__main__":build(P(sys.argv[1]).resolve(),P(sys.argv[2]).resolve())

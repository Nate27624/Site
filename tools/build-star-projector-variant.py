"""Exact selected house3 beam+projector decomposition from native source.
Rebuild parent beam plate offline; only final plate and original chart emitted.
"""
import hashlib,json,pathlib,subprocess,sys,tempfile,shutil
from PIL import Image
P=pathlib.Path
sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
def build(repo,out):
 root=repo/"labs/world/art/optional-star-projector";m=json.loads((root/"manifest.json").read_text())
 assert m["schema"]=="original-star-projector-clean-source-v1" and m["captureRun"]==53249426899
 for row in m["sources"]:
  p=root/row["name"];assert p.stat().st_size==row["bytes"] and sha(p)==row["sha256"]
 rect=tuple(m["clean"]["rect"]);mask=Image.open(root/"projector-clean-mask.png").convert("L");patch=Image.open(root/"projector-clean-patch.png").convert("RGBA");later=Image.open(root/"projector-native-later.png").convert("RGBA")
 assert mask.size==patch.size==later.size==(143,119) and later.getchannel("A").getbbox() is None and set(mask.getdata())<={0,255} and sum(x==255 for x in mask.getdata())==10395
 assert rect[0]>558 and m["clean"]["thresholdOverlap"]==0
 with tempfile.TemporaryDirectory() as td:
  subprocess.run([sys.executable,str(repo/"tools/build-star-beam-variant.py"),str(repo),td],check=True)
  p=P(td)/"house-3.webp";assert sha(p)==m["beamParentSha256"]
  parent=Image.open(p).convert("RGBA");assert parent.crop(rect).tobytes()==Image.open(root/"projector-beam-parent.png").convert("RGBA").tobytes()
  changed=0
  for a,b,c,d in zip(parent.crop(rect).getdata(),patch.getdata(),later.getdata(),mask.getdata()):
   if d:assert b==c;changed+=a!=b
   else:assert a==b
  assert changed==8934
  clean=parent.copy();clean.paste(patch,rect[:2]);assert hashlib.sha256(clean.tobytes()).hexdigest()==m["clean"]["decodedSha256"]
  out.mkdir(parents=True,exist_ok=False);dest=out/"house-3.webp";clean.save(dest,lossless=True,method=2,exact=True)
  assert sha(dest)==m["clean"]["sha256"] and dest.stat().st_size==m["clean"]["bytes"] and Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
  chart=root/"projector-chart-source.png";assert Image.open(chart).size==(114,54);shutil.copy2(chart,out/chart.name)
  print("Exact ordered beam/projector clean house3",sha(dest),dest.stat().st_size,"chart",sha(out/chart.name))
if __name__=="__main__":build(P(sys.argv[1]).resolve(),P(sys.argv[2]).resolve())

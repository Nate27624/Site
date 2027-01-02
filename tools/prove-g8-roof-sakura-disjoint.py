"""Decoded exact selected Sakura plate vs canonical, roof mask and guarded ROI."""
from pathlib import Path as P
from PIL import Image,ImageChops,ImageFilter
import hashlib,zipfile,io,json
sha=lambda b:hashlib.sha256(b).hexdigest()
a=P("stage.zip").read_bytes();assert sha(a)=="ab8fdb409469009a069ca3702050cab2391dd376d93b0773d6d29addcd8c2c51"
z=zipfile.ZipFile(io.BytesIO(a))
c=P("labs/world/art/frozen-c75/base-consolidated-0.webp").read_bytes();s=z.read("patch/test/sakura-variant/base-consolidated-0.webp")
assert sha(c)=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3" and sha(s)=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"
canonical=Image.open(io.BytesIO(c)).convert("RGBA");selected=Image.open(io.BytesIO(s)).convert("RGBA");assert canonical.size==selected.size==(1997,1240)
d=ImageChops.difference(canonical,selected);m=Image.new("L",canonical.size)
for b in d.split():m=ImageChops.lighter(m,b.point(lambda x:255 if x else 0))
assert m.getbbox() and m.getbbox()[0]>=1821 and m.getbbox()[1]>=919 and m.getbbox()[2]<=1982 and m.getbbox()[3]<=1141,m.getbbox()
r=(750,54,1466,481);guardRect=(748,52,1468,483);assert m.crop(guardRect).getbbox() is None and canonical.crop(guardRect).tobytes()==selected.crop(guardRect).tobytes()
a=P("roof.zip").read_bytes();assert sha(a)=="859cabb251e44692ea09be4c88e0a052bd083f57fe68bf2b64131c2cb5464a34"
z=zipfile.ZipFile(io.BytesIO(a));mask=Image.open(io.BytesIO(z.read("mask.png"))).convert("L");assert mask.size==(716,427)
guard=mask.filter(ImageFilter.MaxFilter(5));lift=Image.new("L",canonical.size);lift.paste(guard,r[:2]);assert ImageChops.multiply(lift,m).getbbox() is None
report={"stageSHA256":sha(P("stage.zip").read_bytes()),"canonical":sha(c),"sakura":sha(s),"changedPixels":sum(x!=0 for x in m.getdata()),"sakuraSupport":m.getbbox(),"roofROI":r,"roofGuardRect":guardRect,"roofGuardPixels":sum(x!=0 for x in guard.getdata()),"overlap":0,"pass":True}
P("_disjoint").mkdir();P("_disjoint/report.json").write_text(json.dumps(report,indent=2));print("ROOF_SAKURA_DISJOINT",json.dumps(report))

"""Offline exact source atlas plus compact immutable stencil admission mask."""
from pathlib import Path as P
from PIL import Image,ImageFilter
import hashlib,zipfile,json,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
src=P(sys.argv[1]);out=P(sys.argv[2]);assert sha(src.read_bytes())=="859cabb251e44692ea09be4c88e0a052bd083f57fe68bf2b64131c2cb5464a34"
z=zipfile.ZipFile(src);out.mkdir()
from io import BytesIO
raw=z.read("dome-rail-endpoints.webp");assert sha(raw)=="b721f57ae3a68f9b5605352f1956566881f42d366c83f2463202055d8b146c9b"
orig=Image.open(BytesIO(raw)).convert("RGBA");assert orig.size==(853,858)
mask=Image.open(BytesIO(z.read("mask.png"))).convert("L");assert mask.size==(716,427) and set(mask.getdata())=={0,255} and sum(x==255 for x in mask.getdata())==205286
guard=mask.filter(ImageFilter.MaxFilter(5));assert guard.getbbox()[0]>=52 and guard.getbbox()[1]>=1 and guard.getbbox()[2]<=671 and guard.getbbox()[3]<=402,guard.getbbox()
p=Image.new("RGBA",(90,427));a=guard.load();b=p.load()
for y in range(427):
 for x in range(90):
  bits=sum((1<<i) for i in range(8) if x*8+i<716 and a[x*8+i,y]);b[x,y]=(bits,0,0,255)
assert orig.crop((721,131,811,558)).getbbox() is None
image=orig.copy();image.paste(p,(721,131));dest=out/"dome-rail-endpoints.webp";image.save(dest,lossless=True,exact=True,method=2)
decoded=Image.open(dest).convert("RGBA");assert decoded.tobytes()==image.tobytes()
check=decoded.copy();check.paste((0,0,0,0),(721,131,811,558));assert check.tobytes()==orig.tobytes()
for y in range(427):
 for x in range(716):
  assert bool(decoded.getpixel((721+x//8,131+y))[0]&(1<<(x%8)))==bool(a[x,y])
report={"sourceArchive":sha(src.read_bytes()),"sourceAtlas":sha(raw),"maskedPixels":205286,"guardedPixels":sum(x==255 for x in guard.getdata()),"guardBounds":guard.getbbox(),"maskRect":[721,131,90,427],"atlas":{"size":image.size,"bytes":dest.stat().st_size,"sha256":sha(dest.read_bytes())},"pass":True}
(out/"report.json").write_text(json.dumps(report,indent=2));print("ROOF_MASK",json.dumps(report))

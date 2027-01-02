"""Build only the exact original coffee-table-light clean variant.
Source capture 53242547321 proves native no-light alpha is empty within
the original authored dirty rectangle, and all other native/plate pixels
are unchanged. The rack variant remains the pinned source; no other
artwork is recomposed or altered.
"""
import hashlib,pathlib,sys
from PIL import Image,ImageChops
p=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2])
sha=lambda q:hashlib.sha256(q.read_bytes()).hexdigest()
assert sha(p)=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c" and p.stat().st_size==594260
prior=Image.open(p).convert("RGBA");assert prior.size==(1793,957)
r=(557,465,740,565)
assert prior.crop(r).getchannel("A").getbbox()==(15,3,161,94)
v=prior.copy();v.paste((0,0,0,0),r)
out.parent.mkdir(parents=True,exist_ok=True);v.save(out,lossless=True,method=2,exact=True)
dec=Image.open(out).convert("RGBA");assert ImageChops.difference(v,dec).getextrema()==((0,0),)*4
compare=dec.copy();compare.paste(prior.crop(r),r);assert ImageChops.difference(compare,prior).getextrema()==((0,0),)*4
assert out.stat().st_size==581504 and sha(out)=="f2d228f391664752c0da48e8225993d8dfd3b97333e6eddbc8a9c7787d62bf98"
print("Exact clean coffee-table variant",sha(out),out.stat().st_size)

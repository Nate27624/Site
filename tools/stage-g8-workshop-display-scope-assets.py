"""Deterministic exact G8 workshop clean backing and static post source.
No network/authoring dependency. The original verified rack predecessor and
small pinned capture patches reconstruct the precise source variant.
"""
import hashlib,json,pathlib,sys,shutil
from PIL import Image,ImageChops,ImageDraw
P=pathlib.Path
sha=lambda b:hashlib.sha256(b).hexdigest()
root=P(sys.argv[1]);stage=P(sys.argv[2]);src=root/"labs/world/art/optional-workshop-display-scope";dest=stage/"test/workshop-variant";dest.mkdir(parents=True,exist_ok=False)
m=json.loads((src/"manifest.json").read_text())
assert m["source"]=="465a3e0416a4e32a55339a77a1b290f27d6ffcc1" and m["captureRun"]==53240370213
for name,pin in m["assets"].items():assert sha((src/name).read_bytes())==pin,name
original=root/"labs/world/art/optional-server-rack/table-consolidated-2.webp";assert sha(original.read_bytes())==m["predecessor"]=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
a=Image.open(original).convert("RGBA");z=a.copy();assert a.size==(1793,957)
mask=Image.new("L",a.size);draw=ImageDraw.Draw(mask)
for r in m["rows"]:
 key=r["id"];roi=r["plateROI"];clean=Image.open(src/(key+"-clean.png")).convert("RGBA");post=Image.open(src/(key+"-post.png")).convert("RGBA")
 assert clean.size==post.size==(roi[2]-roi[0],roi[3]-roi[1])
 z.paste(clean,tuple(roi[:2]));draw.rectangle((roi[0],roi[1],roi[2]-1,roi[3]-1),fill=255)
 raw=bytes(v for px in post.getdata() for v in tuple(round(px[k]*px[3]/255) for k in range(3))+(px[3],))
 assert len(raw)==r["post"]["bytes"] and sha(raw)==r["post"]["sha256"]
 (dest/(key+"-post.rgba")).write_bytes(raw);raw=(src/(key+"-hit.bin")).read_bytes();assert len(raw)==r["hit"]["bytes"] and sha(raw)==r["hit"]["sha256"] and sum(raw)==r["hit"]["allowed"]
 (dest/(key+"-hit.bin")).write_bytes(raw)
delta=ImageChops.difference(a,z);outside=ImageChops.invert(mask)
assert max(v for b in delta.split() for v in ImageChops.multiply(b,outside).getextrema())==0
f=dest/"table-consolidated-2.webp";z.save(f,format="WEBP",lossless=True,exact=True,method=2)
assert Image.open(f).convert("RGBA").tobytes()==z.tobytes()
assert f.stat().st_size==m["plate"]["bytes"] and sha(f.read_bytes())==m["plate"]["sha"],(f.stat().st_size,sha(f.read_bytes()))
f=src/"world.json";assert f.stat().st_size==m["map"]["bytes"] and sha(f.read_bytes())==m["map"]["sha"];shutil.copy2(f,dest/"world.json")
print("workshop exact stage",m["map"],m["plate"],flush=True)

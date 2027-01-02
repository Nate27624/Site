"""Read-only source-exact lossless transfer alternatives; never change product assets."""
import pathlib,hashlib,zipfile,json,zlib,io
from PIL import Image
P=pathlib.Path;z=P("normal.zip")
assert hashlib.sha256(z.read_bytes()).hexdigest()=="7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b"
with zipfile.ZipFile(z) as f:
 names=f.namelist();assert len(names)==len(set(names)) and all(not P(n).is_absolute() and ".." not in P(n).parts for n in names);f.extractall("_normal")
root=P("_normal/stage");manifest={r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}
sha=lambda b:hashlib.sha256(b).hexdigest()
assert manifest=={"stage/"+p.relative_to(root).as_posix():sha(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
out=P("_audit");out.mkdir();rows=[]
for p in sorted(root.rglob("*")):
 if not p.is_file():continue
 k=p.suffix.lower();size=p.stat().st_size
 if not (k==".png" and size>40000 or k==".bin" and size>100000):continue
 raw=p.read_bytes();idx=len(rows);row={"source":p.relative_to(root).as_posix(),"sourceBytes":size,"sourceSHA":sha(raw),"kind":k,"index":idx}
 if k==".png":
  im=Image.open(io.BytesIO(raw)).convert("RGBA");f=io.BytesIO();im.save(f,format="WEBP",lossless=True,quality=100,method=6,exact=True);new=f.getvalue();d=Image.open(io.BytesIO(new)).convert("RGBA")
  row["exactDecodedRGBA"]=d.size==im.size and d.tobytes()==im.tobytes();row["size"]=im.size
  if not row["exactDecodedRGBA"]:rows.append(row);continue
  (out/(str(idx)+".png")).write_bytes(raw);(out/(str(idx)+".webp")).write_bytes(new)
 else:
  new=zlib.compress(raw,9);assert zlib.decompress(new)==raw;(out/(str(idx)+".bin")).write_bytes(raw);(out/(str(idx)+".zlib")).write_bytes(new);row["exactDecodedRGBA"]=True
 row.update({"candidateBytes":len(new),"candidateSHA":sha(new),"savingsBytes":size-len(new)})
 rows.append(row)
(out/"plan.json").write_text(json.dumps(rows,indent=2));print("LOSSLESS_SOURCE",json.dumps(rows,separators=(",",":")))

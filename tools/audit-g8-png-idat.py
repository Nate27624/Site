"""Preserve every original PNG non-IDAT chunk and exact filtered scanline bytes.
Read-only feasibility, not a product/asset edit."""
import pathlib,hashlib,struct,zlib,zipfile,json,io
import zopfli.zlib
from PIL import Image
P=pathlib.Path;z=P("normal.zip");sha=lambda a:hashlib.sha256(a).hexdigest()
assert sha(z.read_bytes())=="7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b"
with zipfile.ZipFile(z) as f:f.extractall("_normal")
root=P("_normal/stage");manifest={r.split("  ",1)[1]:r.split("  ",1)[0] for r in P("_normal/stage.sha256").read_text().splitlines()}
assert manifest=={"stage/"+p.relative_to(root).as_posix():sha(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
out=P("_audit");out.mkdir();rows=[]
def chunks(raw):
 assert raw[:8]==b"\x89PNG\r\n\x1a\n";i=8;result=[]
 while i<len(raw):
  n=struct.unpack(">I",raw[i:i+4])[0];end=i+12+n;k=raw[i+4:i+8];d=raw[i+8:i+8+n]
  assert end<=len(raw) and struct.unpack(">I",raw[i+8+n:end])[0]==zlib.crc32(k+d)
  result.append((k,d,raw[i:end]));i=end
 assert result[-1][0]==b"IEND" and i==len(raw)
 return result
def chunk(k,d):return struct.pack(">I",len(d))+k+d+struct.pack(">I",zlib.crc32(k+d))
for p in sorted(root.rglob("*.png")):
 raw=p.read_bytes()
 if len(raw)<=100000:continue
 parts=chunks(raw);original=zlib.decompress(b"".join(d for k,d,c in parts if k==b"IDAT"))
 def encode(s):
  out=zlib.compressobj(9,zlib.DEFLATED,15,9,s);return out.compress(original)+out.flush()
 options={name:encode(s) for name,s in [("default",zlib.Z_DEFAULT_STRATEGY),("filtered",zlib.Z_FILTERED),("rle",zlib.Z_RLE)]}
 # Zopfli is offline asset planning; no browser runtime cost.
 options["zopfli"]=zopfli.zlib.compress(original,numiterations=5)
 choose=min(options,key=lambda k:len(options[k]));idx=len(rows);encoded=options[choose];assert zlib.decompress(encoded)==original
 output=bytearray(raw[:8]);wrote=False
 for k,d,c in parts:
  if k==b"IDAT":
   if not wrote:output.extend(chunk(k,encoded));wrote=True
  else:output.extend(c)
 new=bytes(output);verify=chunks(new)
 assert [x[2] for x in parts if x[0]!=b"IDAT"]==[x[2] for x in verify if x[0]!=b"IDAT"] and zlib.decompress(b"".join(d for k,d,c in verify if k==b"IDAT"))==original
 a=Image.open(io.BytesIO(raw)).convert("RGBA");b=Image.open(io.BytesIO(new)).convert("RGBA");assert a.size==b.size and a.tobytes()==b.tobytes()
 (out/(str(idx)+"-base.png")).write_bytes(raw);(out/(str(idx)+"-candidate.png")).write_bytes(new)
 rows.append({"index":idx,"source":p.relative_to(root).as_posix(),"size":a.size,"baseBytes":len(raw),"candidateBytes":len(new),"baseSHA":sha(raw),"candidateSHA":sha(new),"filterSHA":sha(original),"method":choose,"sourceExact":True})
(out/"plan.json").write_text(json.dumps(rows,indent=2));print("PNG_IDAT_SOURCE",json.dumps(rows,separators=(",",":")))

"""Tiny independent actual browser source oracle; no scene load or runtime changes."""
import argparse,base64,hashlib,json,mimetypes
from pathlib import Path
from PIL import Image
from io import BytesIO
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
p=argparse.ArgumentParser();p.add_argument("native",type=Path);p.add_argument("out",type=Path);p.add_argument("--executable");p.add_argument("--captured",type=Path);a=p.parse_args()
native=a.native.resolve();design=Path(__file__).parent.resolve();a.out.mkdir(parents=True,exist_ok=True);target=a.out.resolve()
path="M1094 769L1101 759L1103 753L1109 751L1112 754L1120 751L1125 756Q1142 751 1152 758Q1160 748 1165 759L1162 761L1158 757L1155 761L1159 771L1158 778L1164 792L1162 798L1156 798L1151 784L1146 784L1142 792L1136 791L1137 782L1132 783L1128 803L1123 808L1118 805L1121 781L1115 780L1106 801L1098 802L1097 797L1106 780Q1092 781 1094 769Z"
blob=lambda b:hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
assert blob((native/"assets/layered/accent-atlas.webp").read_bytes())=="e85217abfd95851d59e2efdf0e16197958f74587"
assert blob((native/"src/rooms/exterior/exterior.js").read_bytes())=="6acd82bc498b38b650860237aed23677d6b4b969"
assert blob((native/"src/rooms/workshop/workshop.js").read_bytes())=="8129c5ca7bff6a0fc8750844b2cd2205aa58efff"
with sync_playwright()as p:
 b=p.chromium.launch(**({"executable_path":a.executable}if a.executable else {"channel":"chrome"}),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
 q=b.new_page(viewport={"width":320,"height":240});errors=[]
 q.on("pageerror",lambda e:errors.append(str(e)))
 def route(r):
  name=urlparse(r.request.url).path
  if name=="/":return r.fulfill(body="<!doctype html><meta charset=utf-8><body></body>",content_type="text/html")
  if name.startswith("/native/src/")or name=="/native/assets/layered/accent-atlas.webp":
   file=(native/name.removeprefix("/native/")).resolve();assert file.is_relative_to(native)
  elif name in ("/candidate/native-small-motion.mjs","/candidate/native-small-motion-reference.mjs"):
   file=(design.parent/"labs/world/native-small-motion.js") if name=="/candidate/native-small-motion.mjs" and not (design/"native-small-motion.mjs").exists() else design/Path(name).name
  elif name in ("/candidate/puppy.png","/candidate/puppy-alpha.bin"):
   file=target/Path(name).name
  else:return r.abort()
  r.fulfill(path=str(file),content_type="text/javascript"if file.suffix in (".js",".mjs")else mimetypes.guess_type(file)[0]or"application/octet-stream")
 q.route("http://oracle.invalid/**",route);q.goto("http://oracle.invalid/")
 png=q.evaluate("""async path=>{
 const a=new Image();a.src='/native/assets/layered/accent-atlas.webp';await a.decode();
 const c=document.createElement('canvas');c.width=80;c.height=65;const g=c.getContext('2d');
 g.translate(-1089,-745);g.clip(new Path2D(path),'evenodd');g.filter='saturate(80%) brightness(104%)';
 g.drawImage(a,1089,745,80,65,1089,745,80,65);return c.toDataURL('image/png').split(',')[1];
 }""",path)
 data=base64.b64decode(png);im=Image.open(BytesIO(data)).convert("RGBA");assert im.size==(80,65)
 if a.captured:
  capture=json.loads((a.captured/"capture-proof.json").read_text());assert capture["pass"]and capture["source"]=="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"
  meta=capture["targets"]["puppy"]["sprite"];auth=(a.captured/"puppy.png").read_bytes();alpha=(a.captured/"puppy-alpha.bin").read_bytes()
  assert hashlib.sha256(auth).hexdigest()==meta["sha256"]and hashlib.sha256(alpha).hexdigest()==meta["alphaSha256"]
  authoritative=Image.open(BytesIO(auth)).convert("RGBA");assert im.tobytes()==authoritative.tobytes(),"Exact fresh source cutout differs from captured native artwork"
  data=auth;im=authoritative
 (target/"puppy.png").write_bytes(data);(target/"puppy-alpha.bin").write_bytes(im.getchannel("A").tobytes())
 q.evaluate("async()=>{await import('/candidate/native-small-motion-reference.mjs')}")
 report=q.evaluate("nativeSmallMotionReference");report.update({"headless":True,"browser":b.version,"errors":errors,"assetBlob":"e85217abfd95851d59e2efdf0e16197958f74587","puppySha256":hashlib.sha256(data).hexdigest(),"alphaSha256":hashlib.sha256(im.getchannel("A").tobytes()).hexdigest()})
 (target/"source-oracle.json").write_text(json.dumps(report,indent=2))
 print(json.dumps({"pass":report["pass"],"errors":errors,"rocketRows":len(report["rocket"]),"dogRows":len(report["puppy"]),"rocketPeak":max(r["peak"]for r in report["rocket"]),"dogPeak":max(r["peak"]for r in report["puppy"]),"dogHitMiss":sum(r["miss"]for r in report["puppy"]),"dogFalseHit":sum(r["falseHit"]for r in report["puppy"]),"dogLevelMismatch":sum(r["levelMismatch"]for r in report["puppy"]),"dogAlphaPeak":max(r["alphaPeak"]for r in report["puppy"])},indent=2));b.close()
raise SystemExit(0 if report["pass"]and not errors else 1)

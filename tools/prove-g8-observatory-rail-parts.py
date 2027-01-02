"""Literal original retained rail source parts vs exact original source paint."""
import base64,hashlib,io,json,pathlib,sys,shutil,subprocess
from PIL import Image
from playwright.sync_api import sync_playwright
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
src=P("native/candidate-site").resolve();dst=P("native/rail-proof-site").resolve();info=json.loads((src/"build-info.json").read_text())
assert info["revision"]=="66848c480d9c";original=sha((src/info["main"]).read_bytes());assert original=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
shutil.copytree(src,dst)
path="src/rooms/observatory/observatory-instruments.js";p=dst/path;before=p.read_text();assert sha(p.read_bytes())==sha((P("native")/path).read_bytes())
needle="sprite('observatory-rail','Observatory • curved balustrade'"
assert before.count(needle)==1
hook=P("harness/tools/g8-observatory-rail-probe.js").read_text()
p.write_text(before.replace(needle,hook+"\n"+needle))
subprocess.run([str(P("native/node_modules/.bin/esbuild").resolve()),"src/app/main.js","--bundle","--format=esm","--target=es2022","--platform=browser","--minify","--legal-comments=eof","--outfile="+info["main"]],cwd=dst,check=True)
assert sha((src/info["main"]).read_bytes())==original and sha((dst/info["main"]).read_bytes())!=original
server=server_for(dst);out=P("_railparts");out.mkdir()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel="chrome")
  p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5);errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("typeof window.__nativeRailPartsProof==='function'",timeout=90000);p.wait_for_timeout(1200)
  q=p.evaluate("__nativeRailPartsProof()");assert q and q["sourceCount"]==660 and len(q["tiles"])==5 and not errors,errors
  b.close()
finally:server.shutdown();server.server_close()
atlas=Image.new("RGBA",(512,128));x=y=1;rows=[]
for r in q.pop("tiles"):
 im=Image.open(io.BytesIO(base64.b64decode(r.pop("png")))).convert("RGBA");w,h=im.size
 assert [w,h]==r["rect"][2:]
 if x+w+1>atlas.width:x=1;y+=92
 assert y+h+1<=atlas.height
 atlas.paste(im,(x,y));rows.append({**r,"atlas":[x,y,w,h],"decodedSHA256":sha(im.tobytes())});x+=w+2
atlas.save(out/"rail-parts.webp",lossless=True,exact=True,method=2);assert Image.open(out/"rail-parts.webp").convert("RGBA").tobytes()==atlas.tobytes()
for row in rows:
 x,y,w,h=row["atlas"];assert sha(atlas.crop((x,y,x+w,y+h)).tobytes())==row["decodedSHA256"]
q.update({"nativeSource":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","originalBundle":original,"proofBundle":sha((dst/info["main"]).read_bytes()),"atlas":{"size":[512,128],"sha256":sha((out/"rail-parts.webp").read_bytes()),"bytes":(out/"rail-parts.webp").stat().st_size},"parts":rows})
(out/"report.json").write_text(json.dumps(q,indent=2));print("RAIL_PARTS",json.dumps(q),flush=True)
assert q["maxMean"]<=.8 and q["maxP95"]<=3 and q["maxPeak"]<=10 and q["maxAlpha"]<=10,q

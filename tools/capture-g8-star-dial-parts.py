"""Actual original retained parts vs literal native painter, sealed clean plate proof."""
import base64,hashlib,io,json,pathlib,sys,zipfile
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/dial-proof-site").resolve();original=P("native/candidate-site").resolve()
out=P("_dial_parts");out.mkdir()
sha=lambda b:hashlib.sha256(b).hexdigest()
seal=json.loads(P("dial-proof-seal.json").read_text());assert artifact(original)["revision"]==seal["originalRevision"]=="66848c480d9c" and artifact(original)["main_sha256"]==seal["originalBundle"] and artifact(root)["main_sha256"]==seal["proofBundle"]!=seal["originalBundle"]
assert sha(P("dial-capture.zip").read_bytes())=="b8eecd926fe01daaff41dd9463ec0bcac70cec206ad65e16101923dcecdb699e"
zipfile.ZipFile("dial-capture.zip").extractall("_dial_capture")
cap=P("_dial_capture");report=json.loads((cap/"report.json").read_text());assert report["earlierOverlapPixels"]==report["foregroundOverlapPixels"]==0
for n in ("native-clean.png","native-earlier-background.png","native-later-foreground.png"):assert Image.open(cap/n).convert("RGBA").getchannel("A").getbbox() is None
canonical=P("harness/labs/world/art/frozen-c75/house-consolidated-1.webp");assert sha(canonical.read_bytes())=="1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1"
old=Image.open(canonical).convert("RGBA");rect=report["plateRegion"];assert rect==[807,426,1156,600] and old.size==(1156,817)
assert old.crop(rect).tobytes()==Image.open(cap/"original-canonical.png").convert("RGBA").tobytes()
clean=old.copy();clean.paste((0,0,0,0),rect);clean.save(out/"house-consolidated-1.webp",lossless=True,method=2,exact=True)
assert Image.open(out/"house-consolidated-1.webp").convert("RGBA").tobytes()==clean.tobytes()
delta=ImageChops.difference(old,clean);changed=sum(1 for x,y in zip(old.getdata(),clean.getdata()) if x!=y);delta.paste((0,0,0,0),rect);assert not any(x.getbbox() for x in delta.split())
server=server_for(root)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel="chrome")
  p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5);errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("typeof window.__nativeDialPartsProof==='function'",timeout=90000)
  p.wait_for_timeout(1200);q=p.evaluate("__nativeDialPartsProof()");assert q and q["sourceCount"]==660 and len(q["statics"])==11 and not errors,(q and {k:v for k,v in q.items() if k!="statics"},errors)
  b.close()
finally:server.shutdown();server.server_close()
diag=q.get("peakDiagnostic");
if diag:
 for name in ("reference","retained"):
  (out/("peak-"+name+".png")).write_bytes(base64.b64decode(diag.pop(name)))
# Pack exact original source tiles with transparent one-pixel guard in one
# small resident texture; independently verify every tile round trip.
atlas=Image.new("RGBA",(512,256),(0,0,0,0));x=y=1;rowh=0;rows=[]
for r in q.pop("statics"):
 im=Image.open(io.BytesIO(base64.b64decode(r.pop("png")))).convert("RGBA");w,h=im.size
 assert [w,h]==r["rect"][2:]
 if x+w+1>atlas.width:x=1;y+=rowh+2;rowh=0
 assert y+h+1<=atlas.height,(r["id"],x,y,w,h)
 atlas.paste(im,(x,y));rows.append({**r,"atlas":[x,y,w,h],"decodedSha256":sha(im.tobytes())});x+=w+2;rowh=max(rowh,h)
atlas.save(out/"dial-parts.webp",lossless=True,method=2,exact=True)
roundtrip=Image.open(out/"dial-parts.webp").convert("RGBA");assert atlas.tobytes()==roundtrip.tobytes()
for r in rows:
 x,y,w,h=r["atlas"];assert sha(roundtrip.crop((x,y,x+w,y+h)).tobytes())==r["decodedSha256"]
manifest={"schema":"original-star-dial-retained-parts-v1","nativeSource":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","captureRun":53247840398,"captureSha256":"b8eecd926fe01daaff41dd9463ec0bcac70cec206ad65e16101923dcecdb699e","box":[635,255,238,112],"sourceSize":[238,112],"plateRect":rect,"removedPixels":changed,"atlasSize":[512,256],"parts":rows,"wave":q["wave"],"proof":q,"files":{f.name:{"bytes":f.stat().st_size,"sha256":sha(f.read_bytes())} for f in out.glob("*.webp")}}
(out/"manifest.json").write_text(json.dumps(manifest,separators=(",",":")));print("DIAL_PARTS",json.dumps(manifest),flush=True)
# This checks source compositing only, not contextual runtime. Honest
# bounded numerical quantization in the already-authored retained parts.
assert q["maxMean"]<=0.8 and q["maxP95"]<=3 and q["maxPeak"]<=10 and q["maxAlpha"]<=10,("Original retained source split parity",q)

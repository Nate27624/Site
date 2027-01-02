"""Source-only east island proof. Actual original host canvas (not prior split oracle).
No current G8 product code changes; GPU prototype and strict original comparisons."""
import json,pathlib,sys,hashlib,base64,traceback,io
from PIL import Image
from playwright.sync_api import sync_playwright
P=pathlib.Path;sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();out=P("_east-proof");out.mkdir()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
report={"scope":"Actual original DOM-author 79×119 canvas, bounded premult GPU FBO source proof; not full world or physical performance", "rows":[],"behavior":[],"pass":False}
src=P("harness/tools/east-isle-fbo-source-proof.js").read_text()
server=server_for(root)
def save(): (out/"report.json").write_text(json.dumps(report,indent=2))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for reduced in [False,True]:
   ctx=b.new_context(viewport={"width":1400,"height":862},device_scale_factor=1.5,reduced_motion="reduce" if reduced else "no-preference")
   p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
   p.add_init_script("""window.__trusted=[];document.addEventListener('click',e=>__trusted.push({trust:e.isTrusted,x:e.clientX,y:e.clientY}),true);""")
   p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
   p.wait_for_function(READY if not reduced else "document.querySelector('#layered-stage')?.dataset.scenePainted==='true'&&document.querySelector('#layered-stage')?.dataset.sceneV2==='native-static'",timeout=120000)
   p.wait_for_function("window.__eastPose&&window.__eastBodyAtlas?.height===544&&document.getElementById('layered-east-isle')?.width===79",timeout=30000)
   atlas_bytes=base64.b64decode(p.evaluate("window.__eastBodyAtlas.toDataURL().split(',')[1]"))
   atlas=Image.open(io.BytesIO(atlas_bytes)).convert("RGBA");assert atlas.size==(79,544)
   for i in range(8):
    tile=atlas.crop((0,68*i,79,68*(i+1)));assert tile.getchannel("A").getbbox() and tile.getchannel("A").getbbox()[3]<66
   decoded=hashlib.sha256(atlas.tobytes()).hexdigest()
   if reduced: assert decoded==report["bodyAtlas"]["decodedSHA256"]
   else:
    dest=out/"east-isle-authored-body-atlas.png";atlas.save(dest,format="PNG",compress_level=9)
    report["bodyAtlas"]={"sha256":sha(dest),"decodedSHA256":decoded,"bytes":dest.stat().st_size,"size":[79,544],"subpixelPhases":8,"tileSize":[79,68]}
    print("SEALED_BODY_ATLAS",json.dumps(report["bodyAtlas"]),flush=True)
   # Prototype defines a pure evaluate function. No native source paint changes other than the exact t/age receipt.
   p.evaluate(src)
   p.evaluate("window.__initEastProof()")
   def sample(label):
    row=p.evaluate("label=>window.__sampleEastProof(label)",label)
    report["rows"].append(row);print("ROW",json.dumps(row),flush=True);save()
    return row
   sample("reduced" if reduced else "idle")
   loc=p.locator("#layered-east-isle");r=loc.bounding_box();assert r
   click=(r["x"]+40*r["width"]/79,r["y"]+48*r["height"]/119)
   before=p.evaluate("({pose:__eastPose,hit:document.querySelector('#layered-stage').staticAtlasLastInteraction??null})")
   p.mouse.click(*click)
   p.wait_for_timeout(180)
   if not reduced:
    p.wait_for_function("__eastPose.age>=0&&__eastPose.age<2.6",timeout=30000)
    sample("active-first")
    p.wait_for_function("__eastPose.age>=.65",timeout=30000);sample("active-middle")
    p.wait_for_function("__eastPose.age>=1.3",timeout=30000);sample("active-late")
   else: sample("reduced-after-click")
   after=p.evaluate("({pose:__eastPose,hit:document.querySelector('#layered-stage').staticAtlasLastInteraction??null,trusted:__trusted})")
   assert after["trusted"] and after["trusted"][-1]["trust"] and not errors,errors
   if not reduced:assert after["hit"] and after["hit"]["id"]=="east-isle" and after["pose"]["age"]<3,after
   else:assert before["pose"]==after["pose"],(before,after)
   report["behavior"].append({"reduced":reduced,"before":before,"after":after})
   ctx.close()
  b.close()
 report["pass"]=len(report["rows"])==6 and all(r["pass"] for r in report["rows"]);save()
 print("FINAL",json.dumps(report),flush=True);assert report["pass"],"Original author source pixel gate failed"
except BaseException as e:
 report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
finally:server.shutdown();server.server_close()

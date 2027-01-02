"""Pinned native cabinet drawer painter/click and overlapping local composition witness."""
import base64,hashlib,io,json,pathlib,subprocess,sys
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
native=P("native").resolve();root=native/"candidate-site"
sys.path.insert(0,str(native/"tools"))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
assert artifact(root)["revision"]=="66848c480d9c"
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha((root/"src/app/main.66848c480d9c.js").read_bytes())=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
source=root/"src/engine/render/layered-editor.js"
assert source.read_bytes()==(native/"src/engine/render/layered-editor.js").read_bytes()
needle="const paint=createRoomVisualPainter({setContext:context=>{g=context},revealVisual,overridePaints,profiling,costs});"
assert source.read_text().count(needle)==1
hook="""globalThis.__cabinetOriginalCapture={
 step(a0,a1){for(const [i,a] of [[0,a0],[1,a1]]){if(!Number.isFinite(a)||a<0||a>1.9)throw Error('Invalid drawer source age');paint(visuals.get('cabinet-drawer-'+i),0,a,true);}},
 blockers(){const r=visuals.get('cabinet-drawer-0').c.getBoundingClientRect(),rows=[];for(const z of [740,750]){const candidates=[...objects].filter(o=>!o.id.startsWith('cabinet-drawer-')&&Number(o.c.style.zIndex)>z),out=[];for(let y=0;y<72;y++)for(let x=0;x<61;x++){const e={clientX:r.left+(x+.5)*r.width/61,clientY:r.top+(y+.5)*r.height/72};out.push(pickRoomVisual(candidates,e,pond.canFeed)?.id??'');}rows.push(out);}return rows;},\n state(){return [0,1].map(i=>{const o=visuals.get('cabinet-drawer-'+i),r=o.c.getBoundingClientRect(),s=getComputedStyle(o.c);return {id:o.id,at:o.at,clock:clock.time,box:[r.x,r.y,r.width,r.height],size:[o.c.width,o.c.height],z:+s.zIndex,transform:s.transform,visible:s.visibility,canvas:o.c.toDataURL()};})}
};"""
source.write_text(source.read_text().replace(needle,needle+"\n"+hook))
(root/"index.html").write_bytes((native/"index.html").read_bytes())
subprocess.run(["node",str(native/"tools/build_runtime.mjs"),str(root),"66848c480d9c"],cwd=native,check=True)
out=P("_cabinet");out.mkdir()
server=server_for(root)
def bits(values):
 values=list(values);assert len(values)==4392
 result=bytearray(549)
 for i,x in enumerate(values):
  if x:result[i//8]|=1<<(i%8)
 return bytes(result)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome");p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("!!window.__cabinetOriginalCapture");p.wait_for_timeout(1500)
 p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
 blockers=p.evaluate("__cabinetOriginalCapture.blockers()")
 report={"sourceCommit":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","size":[61,72],"radius":3,"alphaThreshold":20,"frameCountPerDrawer":58,"bytesPerMask":549,"blockerCounts":[sum(bool(v) for v in x) for x in blockers],"blockerIds":[sorted(set(x)-{""}) for x in blockers]}
 frames=[[],[]];raw=[[],[]]
 for i in range(58):
  age=min(i/30,1.9);p.evaluate("a=>__cabinetOriginalCapture.step(a,a)",age);states=p.evaluate("__cabinetOriginalCapture.state()")
  for j,q in enumerate(states):
   im=Image.open(io.BytesIO(base64.b64decode(q["canvas"].split(",")[1]))).convert("RGBA")
   assert im.size==(61,72)
   frames[j].append(bits(a>20 for a in im.getchannel("A").getdata()))
   raw[j].append(sha(im.tobytes()))
 assert all(x[0]==x[-1] for x in frames) and all(x[0]==x[-1] for x in raw)
 data=b"".join(frames[0]+frames[1]+[bits(bool(x) for x in row) for row in blockers]);assert len(data)==64782
 (out/"cabinet-hit.bin").write_bytes(data);report.update({"bytes":len(data),"sha256":sha(data),"sourceCanvasFrameSHA256":raw})
 (out/"cabinet-hit.json").write_text(json.dumps(report,separators=(",",":")))
 print("HIT_REPORT",json.dumps({k:v for k,v in report.items() if k!="sourceCanvasFrameSHA256"}),flush=True)
 b.close()
server.shutdown();server.server_close()

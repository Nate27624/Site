"""Original source browser capture only. No live publication."""
import base64,json,pathlib,sys,time
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(pathlib.Path("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=pathlib.Path("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=pathlib.Path("_dish");out.mkdir()
server=server_for(root)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
 p.wait_for_function(READY,timeout=120000)
 p.wait_for_timeout(1500)
 p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
 data=p.evaluate("""()=>{const root=document.querySelector('#kitchen-sprites'),stage=document.querySelector('#layered-stage'),r=stage.getBoundingClientRect();
 const rows=[...root.querySelectorAll('*')].map(el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return {tag:el.tagName,id:el.id,part:el.dataset.part??el.dataset.kitchenPart??null,motion:el.dataset.motion??null,attrs:[...el.attributes].map(x=>[x.name,x.value]),box:[b.x-r.x,b.y-r.y,b.width,b.height],filter:s.filter,opacity:s.opacity,display:s.display,visibility:s.visibility,size:[el.width??null,el.height??null]};});
 return {stage:[r.x,r.y,r.width,r.height],root:root.getBoundingClientRect().toJSON(),filter:getComputedStyle(root).filter,rows:rows.filter(x=>JSON.stringify(x).match(/dish|receiver|solar/i)),all:rows.map(x=>({tag:x.tag,id:x.id,part:x.part,motion:x.motion,box:x.box}))};}""")
 (out/"registration.json").write_text(json.dumps(data,indent=2));print(json.dumps({k:v for k,v in data.items() if k!="all"},indent=2))
 for i,row in enumerate(data["rows"]):
  if row["tag"]!="CANVAS":continue
  raw=p.evaluate("""i=>{const root=document.querySelector('#kitchen-sprites');const rows=[...root.querySelectorAll('*')].filter(el=>[...el.attributes].some(a=>/dish|receiver|solar/i.test(a.value)));const c=rows[i];return c?.tagName==='CANVAS'?c.toDataURL('image/png').split(',')[1]:null;}""",i)
  if raw:(out/f"part-{i}.png").write_bytes(base64.b64decode(raw))
 p.screenshot(path=str(out/"whole.png"));b.close()
 server.shutdown();server.server_close()

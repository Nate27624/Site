"""Original c75 dome click source, real trusted event and exact active local pixel authority."""
import base64,hashlib,io,json,pathlib,sys,shutil,subprocess
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;sha=lambda b:hashlib.sha256(b).hexdigest()
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import server_for
from native_device_gate import QUERY,READY
src=P("native/candidate-site").resolve();dst=P("native/dome-rib-site").resolve();info=json.loads((src/"build-info.json").read_text())
assert sha((src/info["main"]).read_bytes())=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
shutil.copytree(src,dst)
path="src/engine/render/layered-editor.js";f=dst/path;s=f.read_text();assert f.read_bytes()==(P("native")/path).read_bytes()
marker="stage.addEventListener('click',e=>{";assert s.count(marker)==1
s=s.replace(marker,'''globalThis.__roofAudit={
 hit:(x,y)=>{const r=stage.getBoundingClientRect();return pickRoomVisual(objects,{clientX:r.left+x*r.width/1344,clientY:r.top+y*r.height/756},pond.canFeed)?.id??null;},
 state:()=>{const o=visuals.get('dome-lights'),e=o.c,r=stage.getBoundingClientRect(),b=e.getBoundingClientRect();return {at:o.at,time:clock.time,painted:o.painted,settled:o.settled,hidden:e.hidden,density:o.density,canvas:[e.width,e.height],style:[e.style.zIndex,getComputedStyle(e).opacity],stage:[r.left,r.top,r.width,r.height],box:[b.left,b.top,b.width,b.height],cache:observatoryRoof.hasCache(),reduce:reduce.matches};},
 paint:(t,a)=>{const o=visuals.get('dome-lights');paint(o,t,a,true);return o.c.toDataURL('image/png').split(',')[1];}
};
stage.addEventListener('click',e=>{''')
s=s.replace("const hit=pickRoomVisual(objects,e,pond.canFeed);","const hit=pickRoomVisual(objects,e,pond.canFeed);globalThis.__roofAuditLast={id:hit?.id??null,trusted:e.isTrusted,at:clock.time};")
f.write_text(s)
subprocess.run([str(P("native/node_modules/.bin/esbuild").resolve()),"src/app/main.js","--bundle","--format=esm","--target=es2022","--platform=browser","--minify","--legal-comments=eof","--outfile="+info["main"]],cwd=dst,check=True)
server=server_for(dst);out=P("_audit");out.mkdir();report={"original":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","source":"0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d","cohorts":[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel="chrome")
  for reduced in (False,True):
   p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5,reduced_motion="reduce" if reduced else "no-preference")
   p.add_init_script("const raf=requestAnimationFrame;window.requestAnimationFrame=f=>raf(t=>{if(!window.stopRoofAudit)f(t)});")
   p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
   if not reduced:p.wait_for_function(READY,timeout=120000)
   p.wait_for_function("window.__roofAudit&&Number.isFinite(__roofAudit.state().painted)&&!__roofAudit.state().hidden",timeout=60000)
   if not reduced:p.wait_for_function("window.__roofAudit?.state().cache")
   s=p.evaluate("__roofAudit.state()");points=p.evaluate("""()=>{const out=[];for(let y=10;y<250;y+=10)for(let x=540;x<960;x+=10)if(__roofAudit.hit(x,y)==='dome-lights')out.push([x,y]);return out;}""");assert points,"Original roof has no actual registered hit"
   # select broad stable interior point closest to 700,100, not a synthetic target.
   xy=min(points,key=lambda q:(q[0]-700)**2+(q[1]-100)**2)
   xx,yy,ww,hh=s["stage"];p.mouse.click(xx+xy[0]*ww/1344,yy+xy[1]*hh/756);p.wait_for_timeout(180)
   z=p.evaluate("__roofAudit.state()");hit=p.evaluate("__roofAuditLast")
   assert hit["trusted"] and hit["id"]=="dome-lights",(xy,hit)
   assert (z["at"]!=s["at"])== (not reduced),(s,z)
   row={"reduced":reduced,"initial":s,"after":z,"hit":hit,"point":xy,"hitPoints":points}
   grid=p.evaluate("""()=>{const out={};for(let y=10;y<250;y+=10)for(let x=540;x<960;x+=10){const id=__roofAudit.hit(x,y)??"none";(out[id]??=[]).push([x,y]);}return out;}""");row["allHits"]=grid
   print("DOME_ORIGINAL_PRIORITY",json.dumps({k:len(v) for k,v in grid.items()}),flush=True)
   (out/"priority.json").write_text(json.dumps(row,indent=2))
   if not reduced:
    p.evaluate("window.stopRoofAudit=true")
    mask=bytearray(473*280);center=bytearray(473*280);owners={}
    for y0 in range(0,280,16):
     data=p.evaluate("""y0=>{const center=[],safe=[],counts={};for(let y=y0;y<Math.min(y0+16,280);y++)for(let x=0;x<473;x++){const id=__roofAudit.hit(515+x+.5,y+.5);counts[id??"none"]=(counts[id??"none"]??0)+1;center.push(id==="dome-lights"?255:0);let ok=id==="dome-lights";if(ok)for(const dx of [.005,.995])for(const dy of [.005,.995])if(__roofAudit.hit(515+x+dx,y+dy)!=="dome-lights")ok=false;safe.push(ok?255:0);}return {center,safe,counts};}""",y0)
     center[y0*473:(y0*473)+len(data["center"])]=bytes(data["center"]);mask[y0*473:y0*473+len(data["safe"])]=bytes(data["safe"])
     for k,v in data["counts"].items():owners[k]=owners.get(k,0)+v
     print("DOME_DENSE_ROW",y0,sum(v>0 for v in data["center"]),flush=True)
    Image.frombytes("L",(473,280),bytes(center)).save(out/"dome-hit-center.png");Image.frombytes("L",(473,280),bytes(mask)).save(out/"dome-hit-conservative.png");row["denseOwners"]=owners;row["denseCenters"]=sum(v>0 for v in center);row["denseConservative"]=sum(v>0 for v in mask)
    print("DOME_DENSE_COUNTS",json.dumps({"owners":owners,"center":row["denseCenters"],"safe":row["denseConservative"]}),flush=True)

   if not reduced:
    p.evaluate("window.stopRoofAudit=true")
    def render(t,a):return Image.open(io.BytesIO(base64.b64decode(p.evaluate("q=>__roofAudit.paint(...q)",[t,a])))).convert("RGBA")
    idle=render(32,3);idle.save(out/"dome-idle.png");phases=[];union=Image.new("L",idle.size)
    for i,age in enumerate((0,.125,.25,.5,.75,1,1.25,1.5,1.75,1.99,2.01)):
     img=render(32+age,age);d=ImageChops.difference(img,idle);ds=d.split();m=ImageChops.lighter(ImageChops.lighter(ds[0],ds[1]),ImageChops.lighter(ds[2],ds[3])).point(lambda q:255 if q else 0)
     union=ImageChops.lighter(union,m);img.save(out/f"dome-age-{i}.png")
     phases.append({"age":age,"diffPixels":sum(q>0 for q in m.getdata()),"bounds":m.getbbox()})
    union.save(out/"dome-active-union.png");row["activePhases"]=phases;row["unionPixels"]=sum(q>0 for q in union.getdata());row["unionBounds"]=union.getbbox();row["union16x16Tiles"]=sum(union.crop((x,y,min(x+16,union.width),min(y+16,union.height))).getbbox() is not None for y in range(0,union.height,16) for x in range(0,union.width,16))
   report["cohorts"].append(row);(out/"report.json").write_text(json.dumps(report,indent=2));print("DOME_COHORT",json.dumps({k:v for k,v in row.items() if k!="hitPoints"}),flush=True);p.close()
  b.close()
finally:server.shutdown();server.server_close()
(out/"report.json").write_text(json.dumps(report,indent=2));print("DOME_CLICK_SOURCE",json.dumps(report),flush=True)

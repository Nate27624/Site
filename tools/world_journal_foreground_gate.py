"""Exact e236 vs candidate journal ownership and real input.
Manual-RAF pixels and synchronous CPU trials are separate; no physical FPS claim.
"""
import argparse,base64,io,json,statistics
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageFilter
from functools import reduce
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_noon_stage import verify_stage
from world_manual_raf import first_manual_frame
from world_wheel_depth_gate import MANUAL,capture
W,H,DPR=1536,791,2.5
UNIT=min((W-2*min(26,max(8,W*.012)))/1344,H/862)
LEFT=(W-1344*UNIT)/2;TOP=(H-756*UNIT)/2
DATE=datetime(2026,12,29,1,tzinfo=timezone.utc)
STATE="""()=>({time:world.time,frames:world.frames,journal:world.journal,shelves:world.shelves})"""
# Native authored paths from unchanged registerLibrary, projected by original
# journal/lectern destination and source boxes. Test-only alpha raster.
MASK="""()=>{const c=document.createElement('canvas'),src=document.querySelector('canvas');
 c.width=src.width;c.height=src.height;const g=c.getContext('2d');
 const u=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
 const l=(innerWidth-1344*u)/2,tp=(innerHeight-756*u)/2,sx=c.width/innerWidth,sy=c.height/innerHeight;
 g.setTransform(sx*u,0,0,sy*u,sx*l,sy*tp);g.translate(542,240);g.scale(97/120,106/130);g.translate(-94,-217);
 g.fillStyle='white';
 for(const shape of ['M109 266L115 263 115 258 137 252Q142 251 147 257Q148 252 153 252L170 248 175 249 199 269 203 277 204 281 169 290 141 297 138 295Z','M109 271L171 254 206 280 206 289 199 291 205 323 201 325 198 317 145 330 145 337 140 338 137 313 119 307 116 329 111 330 113 300 110 287 104 281Z M119 288L135 300 136 311 119 307Z M147 327L195 316 195 313 146 324Z M145 302L194 291 194 300 175 298 146 308Z'])g.fill(new Path2D(shape),'evenodd');
 return c.toDataURL('image/png').split(',')[1]}"""
def point(x,y):return LEFT+x*UNIT,TOP+y*UNIT
def peak(im):return max(v[1] for v in im.getextrema())
def delta(a,b):return reduce(ImageChops.lighter,ImageChops.difference(a,b).split())
def count(im):return sum(im.histogram()[6:])
def summarize(values):
 return {"medianMs":statistics.median(values),"p95Ms":sorted(values)[max(0,(len(values)*95+99)//100-1)],"samples":len(values)}
def main(root,out):
 p=json.loads((root/"provenance.json").read_text());base=verify_stage(root/"original",p["baseStageSha"]);candidate=verify_stage(root/"candidate",p["candidateStageSha"])
 assert set(base)==set(candidate) and {n for n in base if base[n]!=candidate[n]}=={"stage/test/world.js","stage/test/index.html"}
 servers=[server_for((root/n/"stage").resolve()) for n in ("original","candidate")];urls=[f"http://127.0.0.1:{s.server_port}/test/" for s in servers]
 rows=[];failures=[];errors=[];timing=[];out.mkdir(parents=True,exist_ok=True)
 def save(): (out/"report.json").write_text(json.dumps({"provenance":p,"rows":rows,"failures":failures,"errors":errors,"cpuDiagnostic":timing,"physicalDeviceVerified":False,"releaseGatePass":False},indent=2)+"\n")
 def gate(condition,message):
  if not condition:failures.append(message)
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel="chrome")
   def page(src,q,reference=False):
    pg=browser.new_page(viewport={"width":W,"height":H},device_scale_factor=DPR,reduced_motion="no-preference")
    pg.on("pageerror",lambda e:errors.append(str(e)));pg.clock.set_fixed_time(DATE);pg.add_init_script(MANUAL)
    pg.add_init_script("localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:Date.now()-1000}));")
    if reference:pg.add_init_script("""const original=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(img instanceof HTMLImageElement&&img.src.endsWith('/shelf-atlas.png'))return;return original.call(this,img,...args)}""")
    pg.goto(urls[src]+q);first_manual_frame(pg);return pg
   pages=[page(0,"?full"),page(1,"?full"),page(1,"?"),page(0,"?"),]
   reference=page(0,"?full",True)
   mask=Image.open(io.BytesIO(base64.b64decode(pages[1].evaluate(MASK)))).convert("RGBA").getchannel("A")
   core=mask.point(lambda v:255 if v==255 else 0).filter(ImageFilter.MinFilter(5))
   allowed=mask.point(lambda v:255 if v>0 else 0).filter(ImageFilter.MaxFilter(7))
   ref=capture(reference);reference.close()
   def advance(n):
    for q in pages:q.evaluate("n=>advanceFrames(n)",n)
   def click(x,y):
    for q in pages:q.mouse.click(*point(x,y))
    advance(1)
   def snap(name,referenceCheck=False):
    states=[q.evaluate(STATE) for q in pages];ims=[capture(q) for q in pages]
    assert all(s==states[0] for s in states),states
    changed=delta(ims[0],ims[1]);outside=ImageChops.multiply(changed,ImageChops.invert(allowed))
    candParity=delta(ims[1],ims[2]);baseParity=delta(ims[0],ims[3])
    r={"name":name,"state":states[0],"candidateVsBaseChangedOver5":count(changed),"outsideAuthoredMaskOver5":count(outside),
       "candidateDirtyFullPeak":max(candParity.getextrema()),"baseDirtyFullPeak":max(baseParity.getextrema()),
       "candidateDirtyFullOver5":count(candParity),"baseDirtyFullOver5":count(baseParity)}
    gate(count(outside)==0,name+": outside authored ownership changed")
    gate(count(candParity)==0,name+": strict dirty/full >5")
    if referenceCheck:
      c=ImageChops.multiply(delta(ims[1],ref),core);b=ImageChops.multiply(delta(ims[0],ref),core)
      r["referenceCoreCandidateOver5"]=count(c);r["referenceCoreBaselineOver5"]=count(b)
      gate(count(b)>100,"Baseline must exhibit actual shelf-over-book regression")
      gate(count(c)==0,"Candidate must preserve baked foreground interior exactly")
    rows.append(r)
    roi=(round((LEFT+525*UNIT)*ims[0].width/W),round((TOP+200*UNIT)*ims[0].height/H),round((LEFT+645*UNIT)*ims[0].width/W),round((TOP+345*UNIT)*ims[0].height/H))
    for i,im in enumerate(ims[:3]):im.crop(roi).save(out/f"{name}-{i}.png")
    save()
   snap("rest-upright",True)
   advance(100);snap("idle-curl")
   click(590,285);gate(pages[0].evaluate("world.journal.age")<.05,"Actual journal click did not reset turn age")
   advance(30);snap("turn-early")
   advance(35);snap("turn-mid")
   advance(60);snap("turn-complete")
   click(560,232);gate(all(pages[0].evaluate("world.shelves.down")),"Actual bookshelf click did not toggle both shelves")
   advance(15);snap("shelf-live")
   advance(145);snap("shelf-down")
   click(605,227);gate(not any(pages[0].evaluate("world.shelves.down")),"Actual second shelf click did not restore both")
   advance(20);snap("shelf-restore-live")
   advance(150);snap("shelf-upright-again")
   for q in pages:q.close()
   # Fresh single page per trial. Manual callback CPU durations only, no pixel
   # readback/screenshots within timing. ABBA controls order/warming.
   for src in [0,1,1,0]:
     q=page(src,"?");q.evaluate("advanceFrames(60)")
     rest=q.evaluate("""()=>Array.from({length:90},()=>{const a=performance.now();advanceFrames(1);return performance.now()-a})""")
     q.mouse.click(*point(560,232));q.mouse.click(*point(590,285));q.evaluate("advanceFrames(1)")
     active=q.evaluate("""()=>Array.from({length:120},()=>{const a=performance.now();advanceFrames(1);return performance.now()-a})""")
     timing.append({"candidate":bool(src),"rest":summarize(rest),"active":summarize(active)});q.close();save()
   browser.close()
  for phase in ["rest","active"]:
   b=statistics.median(x[phase]["p95Ms"] for x in timing if not x["candidate"]);c=statistics.median(x[phase]["p95Ms"] for x in timing if x["candidate"])
   gate(c<=max(b*1.2,b+2),phase+": synchronous p95 cost materially increased")
 finally:
  for server in servers:server.shutdown()
  save()
 assert not errors and not failures,(errors,failures)
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("root",type=Path);p.add_argument("out",type=Path);a=p.parse_args();main(a.root,a.out)

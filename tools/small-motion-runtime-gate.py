"""Sequential exact-stage actual Chrome gate. No physical/scanout claim."""
import base64,io,json,math,sys,tempfile,time,shutil
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
from world_noon_stage import verify_stage
MODES=("baseline","off","rocket","puppy","both")
VIEW=[(1536,791,2.5),(709,775,2)]
SEED="let seed=123456789;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);"
MANUAL="""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);
window.worldReplayQueued=()=>typeof cb==='function';window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=16.6666667;}}"""
TIMING="""(()=>{const raf=requestAnimationFrame.bind(window);let active=null;window.startSmallTiming=()=>active={times:[],costs:[],rocket:[],puppy:[]};window.stopSmallTiming=()=>{const r=active;active=null;return r};window.requestAnimationFrame=f=>raf(t=>{const a=performance.now(),n=window.world?.frames??0;try{f(t)}finally{if(active&&world.frames>n){active.times.push(t);active.costs.push(performance.now()-a);active.rocket.push(world.smallMotionDrawMs?.rocket??0);active.puppy.push(world.smallMotionDrawMs?.puppy??0)}}});})();"""
def geometry(v,size):
 w,h,_=v;u=min((w-2*min(26,max(8,w*.012)))/1344,h/862)
 return u,(w-1344*u)/2,(h-756*u)/2,size[0]/w,size[1]/h
def point(v,x,y):
 u,l,t,_,_=geometry(v,v[:2]);return l+x*u,t+y*u
def roi(v,size,r):
 u,l,t,sx,sy=geometry(v,size);x,y,rr,b=r
 x=x/1.5-28;y=y/1.5-53;rr=rr/1.5-28;b=b/1.5-53
 return (max(0,math.floor((l+x*u)*sx)-3),max(0,math.floor((t+y*u)*sy)-3),min(size[0],math.ceil((l+rr*u)*sx)+3),min(size[1],math.ceil((t+b*u)*sy)+3))
def pixels(q):
 raw=q.locator("canvas[data-ready]").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
 return Image.open(io.BytesIO(base64.b64decode(raw))).convert("RGB")
def diff(a,b,mask=()):
 d=ImageChops.difference(a,b);out=d.copy()
 for r in mask:out.paste((0,0,0),r)
 def m(im):
  x=ImageChops.lighter(ImageChops.lighter(*im.split()[:2]),im.split()[2]);h=x.histogram()
  return {"peak":max(v for _,v in im.getextrema()),"over5":sum(h[6:]),"changed":im.width*im.height-h[0],"bbox":x.getbbox()}
 return {"all":m(d),"outside":m(out),"inside":[m(d.crop(r))for r in mask]}
def state(q):
 return q.evaluate("({time:world.time,frames:world.frames,moves:world.moves,depth:world.depth,rocket:world.rocketState?.()??null,puppy:world.puppyState?.()??null,occlusion:world.depthOcclusion?.()??null,parked:world.parked,canvasCount:document.querySelectorAll('canvas').length})")
def page(b,url,v,query,errors,manual=False,timing=False,reduce=False,ctx=None):
 w,h,dpr=v;q=(ctx.new_page()if ctx else b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce"if reduce else"no-preference"))
 q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
 q.add_init_script(SEED+(MANUAL if manual else TIMING if timing else ""))
 q.on("pageerror",lambda e:errors.append(str(e)));q.on("response",lambda r:errors.append(f"{r.status} {r.url}")if r.url.startswith(url)and r.status>=400 else None)
 q.route("https://**/*",lambda r:r.abort());q.goto(url+"/Site/preview/"+query)
 if manual:first_manual_frame(q)
 else:q.wait_for_selector("canvas[data-ready]")
 q.bring_to_front();assert state(q)["canvasCount"]==1
 return q
def frozen_controls(b,urls,v,manifest,report,save,out,reduce):
 times=[0,.05,.25,.5,1,2,3,5]
 with tempfile.TemporaryDirectory()as tmp:
  tmp=Path(tmp);rows={};errors=[]
  for mode in MODES:
   d=tmp/mode;d.mkdir();q=page(b,urls[mode],v,"?pose",errors,reduce=reduce)
   try:
    for i,t in enumerate(times):q.evaluate("([p,t])=>world.pose(p,t)",[[55,60],t]);pixels(q).save(d/f"{i}.png")
    rows[mode]=state(q)
   finally:q.close()
  previous=None;motion={n:0 for n in ("rocket","puppy")}
  for i,t in enumerate(times):
   imgs={n:Image.open(tmp/n/f"{i}.png").convert("RGB")for n in MODES};regions={n:roi(v,imgs["off"].size,r)for n,r in manifest.items()}
   base=diff(imgs["baseline"],imgs["off"]);comparisons={}
   for n in ("rocket","puppy","both"):
    mask=[regions[k]for k in regions if k==n or n=="both"];comparisons[n]=diff(imgs["off"],imgs[n],mask)
   row={"viewport":v,"reduced":reduce,"t":t,"baselineOff":base,"comparisons":comparisons};report["frozen"].append(row);save()
   ok=base["all"]["peak"]<=5 and all(d["outside"]["peak"]<=5 for d in comparisons.values())
   if not ok:
    report["errors"].append(f"Frozen outside ROI mismatch {v} {reduce} {t}")
    if not (out/f"frozen-{v[0]}-{int(reduce)}-{i}-off.png").exists():
     for n,im in imgs.items():im.save(out/f"frozen-{v[0]}-{int(reduce)}-{i}-{n}.png")
   signal={n:ImageChops.subtract(imgs[n].crop(regions[n]),imgs["off"].crop(regions[n]),scale=2,offset=128) for n in regions}
   if previous:
    for n in regions:motion[n]+=diff(previous[n],signal[n])["all"]["over5"]
   previous=signal
   for im in imgs.values():im.close()
  # Reduced-motion rocket disappears, dog remains still. Frozen old effects
  # are static; changed contribution must vary only when authored motion runs.
  if not reduce and not all(motion[n]>20 for n in regions):report["errors"].append(f"Missing temporal change {v}: {motion}")
  if reduce and motion["rocket"]>20:report["errors"].append(f"Reduced rocket motion {v}: {motion}")
  if reduce and motion["puppy"]>20:report["errors"].append(f"Reduced dog motion {v}: {motion}")
  report["frozenChecks"].append({"viewport":v,"reduced":reduce,"temporalPixels":motion,"states":rows,"errors":errors});report["errors"].extend(errors);save()
# Actual sequence covers click, debounce, later independent click, avatar
# overlap, moving away, then rest. Trusted pointer events; exact manual RAF.
SAMPLES={0,8,10,18,30,38,60,70,80,100,120,130,150,180}
def replay_arm(q,v,target):
 q.evaluate("""window.events=[];for(const n of ['pointermove','pointerdown','pointerup','click'])document.addEventListener(n,e=>events.push([n,e.clientX,e.clientY,e.isTrusted,e.target.tagName]),true)""")
 rows={}
 for i in range(181):
  if i in {0,8,38,60,70,100,120,130}:q.mouse.move(*point(v,*{0:(55,60),8:(899,634),38:(894,616),60:(899,634),70:(899,634),100:(922,642),120:(899,666),130:(55,60)}[i]))
  if i in (10,18,70):q.mouse.click(*point(v,899,634))
  q.evaluate("advanceFrames(1)")
  if i in SAMPLES:
   s=state(q);s["events"]=q.evaluate("events.slice()");rows[i]=s;pixels(q).save(target/f"{i}.png")
 return rows
def replay(b,urls,v,report,save,out,reduce):
 with tempfile.TemporaryDirectory()as tmp:
  tmp=Path(tmp);r={};errors=[]
  for n,mode,query in (("dirty","both",""),("full","both","?full"),("off","off","?full")):
   d=tmp/n;d.mkdir();q=page(b,urls[mode],v,query,errors,manual=True,reduce=reduce)
   try:r[n]=replay_arm(q,v,d)
   finally:q.close()
  distinct=set();pulse=0;serials=[];failures=[]
  for i in sorted(SAMPLES):
   a,bv=r["dirty"][i],r["full"][i];imgs=[Image.open(tmp/n/f"{i}.png").convert("RGB")for n in ("dirty","full","off")]
   eq=all(r[n][i]["events"]==a["events"]and abs(r[n][i]["time"]-a["time"])<1e-5 for n in r) and all(e[3]for e in a["events"])
   d=diff(imgs[0],imgs[1]);phase=a["rocket"]["time"]==bv["rocket"]["time"] and a["puppy"]["serial"]==bv["puppy"]["serial"] and abs(a["puppy"]["pose"]["hop"]-bv["puppy"]["pose"]["hop"])<1e-5
   serials.append(a["puppy"]["serial"]);pulse=max(pulse,a["puppy"]["pose"]["hop"])
   distinct.update(a["occlusion"]["groups"] if a["occlusion"]else [])
   row={"viewport":v,"reduced":reduce,"frame":i,"equalTrustedEventsTime":eq,"samePhase":phase,"dirtyFull":d,"dirty":a,"full":bv};report["replay"].append(row);save()
   if not eq or not phase or d["all"]["peak"]>5:
    if not failures:
     for j,im in enumerate(imgs):im.save(out/f"replay-{v[0]}-{int(reduce)}-{i}-{j}.png")
    failures.append(i)
   for im in imgs:im.close()
  end=r["dirty"][180];ok=not failures and not errors
  if reduce:ok=ok and pulse==0 and max(serials)==0 and end["rocket"]["time"]is None and end["rocket"]["scratchPixels"]==0
  else:ok=ok and pulse>.8 and max(serials)==2 and 1 in serials and "lab-bench"in distinct and end["rocket"]["paints"]>0
  report["replayChecks"].append({"viewport":v,"reduced":reduce,"pass":ok,"failedFrames":failures,"errors":errors,"hopPeak":pulse,"serials":serials,"depthGroups":sorted(distinct),"final":end});save()
def percentile(x,p):return sorted(x)[max(0,math.ceil(len(x)*p)-1)]
def timing(b,urls,v,report,save,seconds=6):
 errors=[];results=[]
 for trial in (1,2):
  order=("off","rocket","puppy","both")if trial==1 else("both","puppy","rocket","off")
  for n in order:
   q=page(b,urls[n],v,"?measure=1",errors,timing=True)
   try:
    q.mouse.move(*point(v,55,60));q.wait_for_timeout(1000);before=state(q)
    q.evaluate("startSmallTiming()");start=time.monotonic();calls=0;clicked=False
    while time.monotonic()-start<seconds:
     elapsed=time.monotonic()-start
     if not clicked and elapsed>=2:
      q.mouse.click(*point(v,899,634));clicked=True
     else:
      x,y=(55+35*math.sin(elapsed*3),60+25*math.cos(elapsed*2)) if elapsed<1.5 or elapsed>3.6 else (899+12*math.sin(elapsed*2),634+10*math.cos(elapsed*2))
      q.mouse.move(*point(v,x,y))
     calls+=1;time.sleep(max(0,min(start+seconds,start+calls/60)-time.monotonic()))
    raw=q.evaluate("stopSmallTiming()");after=state(q);times=raw["times"];gaps=[y-x for x,y in zip(times,times[1:])];assert len(gaps)>=120 and clicked
    summary=lambda x:{k:percentile(x,p)for k,p in (("p50",.5),("p95",.95),("p99",.99),("worst",1))}
    r={"trial":trial,"mode":n,"viewport":v,"callbackFPS":1000*len(gaps)/sum(gaps),"gaps":summary(gaps),"costs":summary(raw["costs"]),"rocket":summary(raw["rocket"]),"puppy":summary(raw["puppy"]),"moves":after["moves"]-before["moves"],"state":after,"raw":raw};results.append(r);report["timing"].append(r);save()
   finally:q.close()
 for r in results:
  if r["mode"]=="off":continue
  old=next(x for x in results if x["trial"]==r["trial"]and x["mode"]=="off");g=r["gaps"];dc=r["costs"]["p95"]-old["costs"]["p95"];limit=1.5 if r["mode"]=="both"else .75
  active=(r["state"]["rocket"] is not None)==(r["mode"]in ("rocket","both")) and (r["state"]["puppy"] is not None)==(r["mode"]in ("puppy","both"))
  if r["mode"]in ("puppy","both"):active=active and r["state"]["puppy"]["serial"]>=1
  ok=r["callbackFPS"]>=58 and r["callbackFPS"]>=.95*old["callbackFPS"]and g["p95"]<=20 and g["p99"]<=33.4 and g["worst"]<=100 and dc<=limit and r["moves"]>=max(240,.90*old["moves"])and active and not errors
  report["timingChecks"].append({"trial":r["trial"],"mode":r["mode"],"addedP95RenderMs":dc,"limit":limit,"pass":ok,"errors":errors});save()
def hidden(b,url,v,report,save):
 w,h,d=v;errors=[];ctx=b.new_context(viewport={"width":w,"height":h},device_scale_factor=d)
 try:
  q=page(b,url,v,"",errors,ctx=ctx);q.mouse.move(*point(v,899,634));q.wait_for_timeout(500)
  before=state(q);other=ctx.new_page();other.goto("about:blank");other.bring_to_front()
  q.wait_for_function("document.hidden&&world.parked",timeout=6000,polling=50)
  first=state(q);q.wait_for_timeout(250);second=state(q)
  assert first["frames"]==second["frames"]and second["rocket"]["scratchPixels"]==0 and second["puppy"]["scratchPixels"]==0
  q.bring_to_front();q.wait_for_selector("canvas[data-ready]");q.wait_for_timeout(200);after=state(q)
  ok=not errors and after["frames"]>second["frames"] and after["rocket"]["scratchPixels"]>0 and after["puppy"]["scratchPixels"]>0
  report["hidden"]={"pass":ok,"before":before,"parked":second,"after":after,"errors":errors};save()
 finally:ctx.close()
def main():
 root,output=map(Path,sys.argv[1:]);output.parent.mkdir(parents=True,exist_ok=True)
 pr=json.loads((root/"provenance.json").read_text());verify_stage(root/"baseline",pr["baselineManifest"])
 for n in MODES[1:]:verify_stage(root/n,pr["stages"][n]["manifest"])
 m=json.loads((root/"both/stage/test/world.json").read_text());manifest={"rocket":m["rocketMotion"]["sourceROI"],"puppy":m["puppyMotion"]["sourceROI"]}
 report={"entry":"/Site/preview/","physicalDeviceVerified":False,"headless":False,"timingType":"Native callback/cost proxy only; not compositor or scanout","frozen":[],"frozenChecks":[],"replay":[],"replayChecks":[],"timing":[],"timingChecks":[],"errors":[],"hidden":None,"pass":False}
 def save():output.write_text(json.dumps(report,indent=2)+"\n")
 with tempfile.TemporaryDirectory()as tmp:
  tmp=Path(tmp);servers={}
  for n in MODES:
   target=tmp/n/"Site";shutil.copytree(root/n/"stage",target);(target/"test").rename(target/"preview");servers[n]=server_for(tmp/n)
  urls={n:f"http://127.0.0.1:{s.server_port}"for n,s in servers.items()}
  try:
   with sync_playwright()as pw:
    b=pw.chromium.launch(channel="chrome",headless=False);report["browser"]=b.version
    try:
     for v in VIEW:
      for reduced in (False,True):
       for name,fn,args in (("fixed",frozen_controls,(b,urls,v,manifest,report,save,output.parent,reduced)),("replay",replay,(b,urls,v,report,save,output.parent,reduced))):
        try:fn(*args)
        except Exception as e:report["errors"].append(f"{name} {v} {reduced}: {e}");save()
     try:timing(b,urls,VIEW[0],report,save)
     except Exception as e:report["errors"].append(f"timing: {e}");save()
     try:hidden(b,urls["both"],VIEW[0],report,save)
     except Exception as e:report["errors"].append(f"hidden: {e}");save()
    finally:b.close()
  finally:
   for s in servers.values():s.shutdown();s.server_close()
 report["pass"]=not report["errors"]and len(report["frozenChecks"])==4 and len(report["replayChecks"])==4 and len(report["timingChecks"])==6 and all(x["pass"]for x in report["replayChecks"]+report["timingChecks"])and bool(report["hidden"]and report["hidden"]["pass"])
 save();print(json.dumps({"pass":report["pass"],"errors":report["errors"],"timingChecks":report["timingChecks"],"replayChecks":[{k:v for k,v in x.items()if k!="final"} for x in report["replayChecks"]]},indent=2));return 0 if report["pass"]else 1
if __name__=="__main__":raise SystemExit(main())

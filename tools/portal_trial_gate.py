"""Bounded sequential actual Chrome diagnostic; no physical presentation claim."""
import json,math,statistics,sys,tempfile,time
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_portal_gate import page,pixels,css_point,portal_roi,state,diff,copy_route,percentile
VIEWPORTS=[(1536,791,2.5),(709,775,2)]
POINTS={0:(55,60),10:(450,258),24:(450,330),40:(542,365),80:(55,60),100:(420,205),110:(416,336),120:(480,336),130:(484,198),140:(55,60)}
SAMPLES={0,1,2,10,11,12,13,14,18,23,24,25,36,40,41,42,60,80,90,100,110,120,130,140,150,180,210,239}
def local(q,v,folder):
 q.bring_to_front();q.evaluate("""window.events=[];for(const n of ['pointermove','pointerdown','pointerup','pointerleave']) document.addEventListener(n,e=>events.push([n,e.clientX,e.clientY,e.isTrusted,e.target.tagName]),true)""")
 out={}
 for i in range(240):
  if i in POINTS:q.mouse.move(*css_point(v,*POINTS[i]))
  if i==12:q.mouse.click(*css_point(v,450,258))
  q.evaluate("advanceFrames(1)")
  if i not in SAMPLES:continue
  s=state(q);s["events"]=q.evaluate("events.slice()");s["patch"]=q.evaluate("world.portalStaticPatch?.()??null")
  out[i]=s;pixels(q).save(folder/f"{i}.png")
 return out
def replay(browser,url,v,reduce,report,save,output):
 errors=[];modes=[("base","",url[0]),("direct","",url[1]),("patch","?portal-static-patch=1",url[1]),("full","?full&portal-static-patch=1",url[1]),("off","?full&no-portal-motion",url[1])]
 with tempfile.TemporaryDirectory(prefix="portal-static-replay-")as d:
  d=Path(d);rows={}
  for name,query,base in modes:
   target=d/name;target.mkdir();q=page(browser,base,query,v,errors,manual=True,reduce=reduce)
   try:rows[name]=local(q,v,target)
   finally:q.close()
  previous=None;peak=motion=0;failures=[]
  for i in sorted(SAMPLES):
   ss={n:rows[n][i] for n,_,_ in modes};im={n:Image.open(d/n/f"{i}.png").convert("RGB") for n,_,_ in modes};r=portal_roi(v,im["direct"].size)
   patch=ss["patch"]["patch"];assert patch is not None
   # Match exact trusted event log, simulated time, depth, portal phase and pull.
   same=all(s["events"]==ss["direct"]["events"] and s["time"]==ss["direct"]["time"] and s["depth"]==ss["direct"]["depth"] for s in ss.values())
   trusted=all(e[3] for e in ss["direct"]["events"])
   phase=all(ss[n]["portal"]["frame"]==ss["direct"]["portal"]["frame"] and abs(ss[n]["portal"]["pull"]-ss["direct"]["portal"]["pull"])<1e-6 for n in ("base","patch","full"))
   assert ss["off"]["portal"] is None and ss["full"]["patch"]["uses"]==0
   d1=diff(im["base"],im["direct"],r);d2=diff(im["patch"],im["direct"],r);d3=diff(im["patch"],im["full"],r);d4=diff(im["direct"],im["full"],r);onoff=diff(im["full"],im["off"],r)
   row={"viewport":v,"reduced":reduce,"frame":i,"trusted":trusted,"sameEventsTimeDepth":same,"samePortalPhase":phase,"baseDirect":d1,"patchDirect":d2,"patchFull":d3,"directFull":d4,"onOff":onoff,"portal":ss["patch"]["portal"],"patch":patch}
   report["replay"].append(row);save()
   ok=same and trusted and phase and all(max(d["inside"]["peak"],d["outside"]["peak"])<=5 for d in (d1,d2,d3,d4)) and onoff["outside"]["peak"]<=5
   if not ok:
    if not failures:
     for n,img in im.items():img.save(output.parent/f"fail-{v[0]}-{int(reduce)}-{i}-{n}.png")
    failures.append(i)
   peak=max(peak,ss["patch"]["portal"]["pull"])
   if i>=150:
    signal=ImageChops.subtract(im["full"].crop(r),im["off"].crop(r),scale=2,offset=128)
    if previous is not None:motion+=diff(previous,signal)["inside"]["over5"]
    previous=signal
   for img in im.values():img.close()
  end=rows["patch"][239];stats=end["patch"];p=end["portal"]
  ok=not failures and not errors and p["pull"]==0
  if reduce:ok=ok and peak==0 and p["frame"]==0 and p["paints"]==1 and motion==0 and stats["uses"]==0
  else:ok=ok and peak>.8 and p["paints"]>90 and motion>100 and stats["uses"]>0 and stats["reasons"].get("ordinary-damage",0)>0
  report["checks"].append({"viewport":v,"reduced":reduce,"pass":ok,"failedFrames":failures,"errors":errors,"pulsePeak":peak,"motionPixels":motion,"patch":stats});save()
def timing(browser,url,v,report,save,seconds=6):
 errs=[];results=[]
 for trial in (1,2):
  for label in (("direct","patch") if trial==1 else ("patch","direct")):
   q=page(browser,url,"?portal-static-patch=1"if label=="patch" else "",v,errs,timed=True)
   try:
    q.bring_to_front();q.mouse.move(*css_point(v,55,60));q.wait_for_timeout(1100)
    before=state(q);q.evaluate("portalTimingStart()");start=time.monotonic();n=0;clicked=False
    while time.monotonic()-start<seconds:
     elapsed=time.monotonic()-start
     if not clicked and elapsed>=seconds*.5:q.mouse.click(*css_point(v,450,258));clicked=True
     else:
      x,y=(55+35*math.sin(elapsed*3),60+25*math.cos(elapsed*2)) if elapsed<seconds*.4 or elapsed>seconds*.7 else (450+100*math.sin(elapsed*2),258+80*math.cos(elapsed*2))
      q.mouse.move(*css_point(v,x,y))
     n+=1;time.sleep(max(0,min(start+seconds,start+n/60)-time.monotonic()))
    raw=q.evaluate("portalTimingStop()");after=state(q);patch=q.evaluate("world.portalStaticPatch?.()??null");g=raw["gaps"];c=raw["costs"]
    assert len(g)>=120 and len(c)==len(g)+1 and clicked
    gp={k:percentile(g,p)for k,p in (("p50",.5),("p95",.95),("p99",.99),("worst",1))}
    cp={k:percentile(c,p)for k,p in (("p50",.5),("p95",.95),("p99",.99),("worst",1))}
    row={"trial":trial,"viewport":v,"mode":label,"callbackFPS":1000*len(g)/sum(g),"gaps":gp,"costs":cp,"moves":after["moves"]-before["moves"],"patch":patch,"raw":raw}
    results.append(row);report["timing"].append(row);save()
   finally:q.close()
 for p in [r for r in results if r["mode"]=="patch"]:
  d=next(r for r in results if r["mode"]=="direct" and r["trial"]==p["trial"])
  g=p["gaps"];ok=p["callbackFPS"]>=58 and g["p95"]<=20 and g["p99"]<=33.4 and g["worst"]<=100 and p["callbackFPS"]>=.95*d["callbackFPS"] and p["moves"]>=max(240,.9*d["moves"]) and p["patch"]["uses"]>0 and d["costs"]["p95"]-p["costs"]["p95"]>=.5
  report["timingChecks"].append({"viewport":v,"trial":p["trial"],"p95CostSaving":d["costs"]["p95"]-p["costs"]["p95"],"pass":ok and not errs,"errors":errs});save()
def main():
 base,candidate,output=map(Path,sys.argv[1:]);output.parent.mkdir(parents=True,exist_ok=True)
 report={"physicalDeviceVerified":False,"headless":False,"timingType":"native RAF/callback proxy only; no compositor or scanout claim","replay":[],"checks":[],"timing":[],"timingChecks":[],"errors":[],"pass":False}
 def save():output.write_text(json.dumps(report,indent=2)+"\n")
 with tempfile.TemporaryDirectory()as tmp:
  tmp=Path(tmp)
  copy_route(base,tmp/"base"/"Site");copy_route(candidate,tmp/"candidate"/"Site")
  servers=[server_for(tmp/n)for n in ("base","candidate")];url=[f"http://127.0.0.1:{s.server_port}" for s in servers]
  try:
   with sync_playwright()as pw:
    b=pw.chromium.launch(channel="chrome",headless=False)
    try:
     for v in VIEWPORTS:
      for reduced in (False,True):
       try:replay(b,url,v,reduced,report,save,output)
       except Exception as e:report["errors"].append(str(e));save()
      try:timing(b,url[1],v,report,save)
      except Exception as e:report["errors"].append(str(e));save()
    finally:b.close()
  finally:
   for s in servers:s.shutdown();s.server_close()
 report["pass"]=not report["errors"] and len(report["checks"])==4 and len(report["timingChecks"])==4 and all(r["pass"]for r in report["checks"]+report["timingChecks"]);save()
 print(json.dumps({k:report[k]for k in ("pass","checks","timingChecks","errors")},indent=2));return 0 if report["pass"]else 1
if __name__=="__main__":raise SystemExit(main())

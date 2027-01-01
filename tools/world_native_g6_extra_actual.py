"""Actual representative G6 interactions on exact normal-equivalent loopback diagnostic.
No physical performance claim. Missing original seats are explicit defects."""
import os,sys,pathlib,functools,http.server,threading,json,base64,traceback,hashlib,io,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();cohort=sys.argv[3];out.mkdir(exist_ok=True)
def need(v,msg):
 if not v:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
 def log_message(self,*args):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True
server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}"
report={"base":"d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b","candidate":os.environ.get("GITHUB_SHA"),"optInOriginalSeats":True,"cohort":cohort,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"cases":{}}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def crop_diff(a,b):
 x=Image.open(io.BytesIO(a)).convert("RGB");y=Image.open(io.BytesIO(b)).convert("RGB");need(x.size==y.size,"Crop geometry changed")
 d=ImageChops.difference(x,y);return sum(1 for p in d.getdata() if max(p)>1)
def raw(s):return base64.b64decode(s.split(",",1)[1])
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  vp={"width":1280,"height":800} if cohort=="desktop" else ({"width":420,"height":720} if cohort=="compact" else {"width":960,"height":640})
  reduced=cohort=="reduced"
  # One page per case isolates action state and preserves independent RED evidence.
  cases=["beanbag","greenhouse"]
  for case in cases:
   ctx=browser.new_context(viewport=vp,device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference")
   ctx.route("**/*",lambda r:r.continue_() if urlsplit(r.request.url).hostname in ("127.0.0.1","localhost") else r.abort())
   p=ctx.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)))
   p.add_init_script("window.__extraTrusted=[];for(const t of ['pointermove','pointerdown','pointerup','click'])document.addEventListener(t,e=>{if(window.__extraTrusted.length<1000)window.__extraTrusted.push({type:t,trusted:e.isTrusted,x:e.clientX,y:e.clientY});},true)")
   row={"result":"RED","captures":[]};report["cases"][case]=row
   def snap():return p.evaluate("__EXTRA.snapshot()")
   def check():
    q=snap();r=q["runtime"];b=q["backend"];need(r["status"]=="ready" and not r["failure"] and not p.evaluate("window.__NATIVE_ERROR??null"),"Runtime failure "+str(r["failure"]))
    need(b["pages"]==2 and b["uploads"]==55 and b["allocatedPixels"]==17777160 and q["witness"]["correctnessOnly"],"Exact normal-equivalent atlas and software scope")
    return q
   def wait(expr,arg=None,timeout=90000):
    p.wait_for_function("arg=>{const q=__EXTRA.snapshot(),ps=q.rooms['player-room'],k=q.rooms.kitchen,f=q.rooms.pond,r=q.rooms['decorative-ambient'];return q.runtime.status==='failed'||q.runtime.status==='renderer-held'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=120)
    return check()
   def move(point):
    q=snap()["view"];p.mouse.move(q["left"]+point[0]*q["unit"],q["top"]+point[1]*q["unit"])
    wait("ps?.player && Math.hypot(ps.player[0]-arg[0],ps.player[1]-arg[1])<4",point)
   def click(point):
    move(point);p.mouse.down();p.mouse.up()
   def capture(name,box):
    s=p.evaluate("box=>__EXTRA.capture(box)",box);data=raw(s.pop("png"));(out/(case+"-"+name+".png")).write_bytes(data);row["captures"].append({"name":name,**s});save();return data
   try:
    p.goto(origin+"/test/native-g6-extra-actual.html?softwareCorrectness=1",wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Exact normal diagnostic boot")
    q=check();t=q["targets"];row["target"]=t.get(case);row["scope"]=q["scope"];row["held"]=q["held"];box=t[case+"Box"];p.evaluate("__EXTRA.start()")
    before=capture("before",box)
    if case=="desk":
     move(t["leave"]);click(t["desk"]);wait("ps?.deskPose?.kind==='swivel' && ps.deskAngle>1")
     active=capture("swivel",box);wait("ps?.deskPose?.kind==='settled'");capture("settled",box)
     move(t["leave"]);wait("!ps?.deskPose && ps?.ordinary===true");capture("departed",box)
     tr=p.evaluate("__EXTRA.finish()");states={z["deskPose"]["kind"] for z in tr if z.get("deskPose")}
     need({"approach","contact","swivel","settled","push","depart"}<=states,"Original desk phase coverage "+str(states))
     need(max(z.get("deskAngle",0) for z in tr)>5.5 and all(z.get("riders")==1 for z in tr if z.get("deskPose")),"Original full swivel and single rider")
     row["phaseKinds"]=sorted(states);row["spinMax"]=max(z.get("deskAngle",0) for z in tr)
    elif case=="stool":
     move(t["leave"]);click(t["stool"]);wait("ps?.petPose?.seatKind==='stool' && ps.petPose.kind==='seated'");active=capture("seated",box)
     move(t["leave"]);wait("!ps?.petPose && ps?.ordinary===true");capture("departed",box)
     tr=p.evaluate("__EXTRA.finish()");states={z["petPose"]["kind"] for z in tr if z.get("petPose") and z["petPose"].get("seatKind")=="stool"};press={z["stools"][0] for z in tr if z.get("stools")}
     need({"landing","seated","departing"}<=states and len(press)>=3,"Exact stool pressure/landing/depart "+str((states,press)))
     row["phaseKinds"]=sorted(states);row["pressureIndices"]=sorted(press)
    elif case in ("beanbag","greenhouse"):
     move(t["leave"]);move(t[case]);q=check();hits=q["runtime"]["hitActions"];wake=q["rooms"]["player-room"]["wiiWake"];before=capture("ordinary-at-target",box);p.evaluate("__EXTRA.start()");p.mouse.down();p.mouse.up()
     wait("ps?.petPose?.seatKind===arg && ps.petPose.kind==='seated'",case);active=capture("seated",box);q=check();ps=q["rooms"]["player-room"]
     need(ps["riders"]==1 and ps["wii"] is None and ps["wiiWake"]==wake and q["runtime"]["hitActions"]==hits+1,"Original seat must not load Wii/duplicate avatar")
     row["hitDelta"]=q["runtime"]["hitActions"]-hits;row["wiiWakeDelta"]=ps["wiiWake"]-wake;row["seatPose"]=ps["petPose"]
     expected=[328,467.6] if case=="beanbag" else [1137,224];need(math.dist(ps["petPose"]["point"],expected)<.2,"Original exact seat anchor "+str(ps["petPose"]["point"]))
     move(t["leave"]);wait("!ps?.petPose && ps?.ordinary===true && ps.bagScale.every(x=>Math.abs(x-1)<1e-5)");capture("departed",box)
     tr=p.evaluate("__EXTRA.finish()");states={z["petPose"]["kind"] for z in tr if z.get("petPose") and z["petPose"].get("seatKind")==case}
     row["phaseKinds"]=sorted(states);row["bagScales"]=sorted({tuple(z["bagScale"]) for z in tr if z.get("bagScale")})
     need(all(z.get("riders")==1 for z in tr if z.get("petPose")) and all(z.get("wiiWake")==wake and z.get("wii") is None for z in tr),"No extra rider or Wii ownership during original seat")
     if reduced:need(states=={"seated"},"Reduced seat must be direct/still")
     else:
      need({"landing","seated","departing"}<=states,"Original continuous landing and departure "+str(states))
      if case=="beanbag":need(len(row["bagScales"])>=3 and any(abs(a-1)>.01 or abs(b-1)>.01 for a,b in row["bagScales"]),"Original beanbag pressure/release")
    elif case=="pan":
     q=check();n=q["rooms"]["kitchen"]["events"];click(t["pan"]);wait("k?.events===arg+1 && Math.abs(k.kitchen.angles[0])>2",n);active=capture("swing",box)
     wait("k?.kitchen?.angles[0]===0");capture("rest",box)
     tr=p.evaluate("__EXTRA.finish()");angles=[z["kitchen"]["angles"][0] for z in tr if z.get("kitchen")]
     need(min(angles)<-1 and max(angles)>1,"Original damped reciprocal pan motion");row["angleBounds"]=[min(angles),max(angles)]
    elif case=="fridge":
     q=check();n=q["rooms"]["kitchen"]["events"];click(t["fridge"]);wait("k?.events===arg+1 && k.kitchen.cell>=4 && k.kitchen.cell<=28",n);capture("swing",box)
     wait("k?.kitchen?.cell===32");active=capture("open",box);wait("k?.kitchen?.cell===0");capture("closed",box)
     tr=p.evaluate("__EXTRA.finish()");cells=[z["kitchen"]["cell"] for z in tr if z.get("kitchen")];need(min(cells)==0 and max(cells)==32 and len(set(cells))>=8,"Original 33-cell hinge progression");row["distinctCells"]=sorted(set(cells))
    elif case=="pond":
     q=check();n=q["rooms"]["pond"]["pond"]["feeds"];initial=q["rooms"]["pond"]["pond"]["fish"];click(t["pond"]);wait("f?.pond?.feeds===arg+1 && f.pond.pellets.length>0",n);capture("pellets",box)
     wait("f?.pond?.fish?.some(x=>x.mode==='feeding')");active=capture("feeding",box)
     wait("f?.pond?.bites?.some(x=>x>0)",timeout=150000);capture("first-bite",box)
     tr=p.evaluate("__EXTRA.finish()");fish=[z["pond"]["fish"] for z in tr if z.get("pond")];need(len(fish)>2 and any(math.dist([x[0]["x"],x[0]["y"]],[initial[0]["x"],initial[0]["y"]])>4 for x in fish),"Actual fish movement");row["feeds"]=fish and check()["rooms"]["pond"]["pond"]["feeds"];row["bites"]=check()["rooms"]["pond"]["pond"]["bites"]
    elif case=="rocket":
     q=check();n=q["rooms"]["decorative-ambient"]["time"];wait("r?.time>arg+.25",n);active=capture("phase-two",box);wait("r?.time>arg+.5",n);capture("phase-three",box)
     tr=p.evaluate("__EXTRA.finish()");keys={z["rocket"] for z in tr if z.get("rocket")};need(len(keys)>=3,"Original rocket dynamic source");row["distinctCommandPhases"]=len(keys)
    row["history"]=tr;row["pixelDiff"]=crop_diff(before,active)
    if row["result"]!="ORIGINAL_INTERACTION_MISSING":
     need(row["pixelDiff"]>0,"No actual pixel change inside target crop");row["result"]="PASS"
    ev=p.evaluate("window.__extraTrusted");row["trusted"]=ev;need((case=="rocket" or any(e["type"]=="click" and e["trusted"] for e in ev)) and not err,"Missing trusted click or page errors")
   except Exception as e:
    row["result"]="RED";row["error"]=str(e);row["trace"]=traceback.format_exc()
    if p.evaluate("!!window.__EXTRA"):row["last"]=snap()
   finally:
    row["errors"]=err;save();ctx.close()
  browser.close()
finally:server.shutdown();server.server_close()
report["strictSelected"]=all(x["result"]=="PASS" for x in report["cases"].values());report["missingOriginalSeats"]=[];save()
print(json.dumps({"cases":{k:{x:v.get(x) for x in ("result","target","pixelDiff","error","phaseKinds","spinMax","pressureIndices","distinctCells","angleBounds","feeds","bites","distinctCommandPhases","hitDelta","wiiWakeDelta","clickedActual","bagScales")} for k,v in report["cases"].items()},"strictSelected":report["strictSelected"],"missingOriginalSeats":report["missingOriginalSeats"]},indent=2))
if not report["strictSelected"]:raise SystemExit(1)

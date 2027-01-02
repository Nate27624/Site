"""Exact staged full76, test-only accepted-draw witness; no physical FPS claims."""
import asyncio,base64,functools,http.server,io,json,math,pathlib,statistics,sys,threading,traceback
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
P=pathlib.Path
root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
report={"build":"cb32a668030b67c8d506b1e27d89f0acac59473d","tree":"c9bae76c4427ff45a4cc9dad65eaf794335890d1","scope":"actual browser trusted pointer/DOM plus accepted-draw graph, raw GL ROI and source depth-plan evidence; software correctness only","physicalFPS":False,"cases":{}}
def save():(out/"report.json").write_text(json.dumps(report,indent=2,default=str))
def need(q,m):
 if not q:raise AssertionError(m)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
def snap(p):
 return p.evaluate("""()=>{const q=window.__REG_LATEST,r=q.frame.rooms,ps=r['player-room'];return {submitted:q.submitted,view:{projection:q.view.projection,w:q.view.w,h:q.view.h,width:q.view.width,height:q.view.height,unit:q.view.unit},player:q.player,avatarPresented:ps?.avatarPresented,riders:ps?.state?.riders,puppy:q.puppy,rocket:r['decorative-ambient']?.state,rocketCommands:r['decorative-ambient']?.slots?.['effect:rocket-thruster']?.commands?.length,monitor:r['desk-monitor']?{revision:r['desk-monitor'].revision,activation:r['desk-monitor'].activation,still:r['desk-monitor'].still}:null,boxes:q.map.boxes,sofaMask:q.map.mediaMasks.sofa,sofaLocator:(ps?.slots?.['hook:avatar-locator/sofa']?.commands??[]).map(c=>({kind:c.kind,alpha:c.alpha,texture:c.texture})),depthGroups:q.map.depthOcclusion.groups.map(g=>({id:g.id,base:g.base,front:g.front,kind:g.kind})),mailMasks:q.map.mailMasks,flame:q.flame,backend:{depth:q.backend.depth,puppy:q.backend.nativePuppy,screens:q.backend.persistentScreens},actions:__nativeWorldProfile().actions}}""")
def pos(p,xy):
 v=snap(p)["view"];sx,sy,ox,oy=v["projection"];return ((ox+xy[0]*sx)*v["w"]/v["width"],(oy+xy[1]*sy)*v["h"]/v["height"])
def move(p,xy):
 p.mouse.move(*pos(p,xy));p.wait_for_function("""xy=>{const q=window.__REG_LATEST;return q.player?.player&&Math.hypot(q.player.player[0]-xy[0],q.player.player[1]-xy[1])<4}""",arg=xy,timeout=10000)
def capture(p,regions,label,flame=False,hop=False):
 p.evaluate("q=>{window.__REG_RESULT=null;window.__REG_REQUEST=q}",{"id":label,"regions":regions,"flame":flame,"hop":hop})
 return capture_finish(p,label)
def capture_finish(p,label):
 p.wait_for_function("id=>window.__REG_RESULT?.id===id",arg=label,timeout=15000)
 q=p.evaluate("window.__REG_RESULT");need(not q.get("error"),str(q));ims=[]
 for i,r in enumerate(q.pop("regions")):
  im=Image.frombytes("RGBA",(r["width"],r["height"]),base64.b64decode(r["pixels"])).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
  im.save(out/f"{label}-{i}.png");ims.append(im)
 return q,ims
def diff(a,b):
 d=ImageChops.difference(a.convert("RGB"),b.convert("RGB"));return sum(1 for c in d.getdata() if max(c)>2)
def trusted(p):return p.evaluate("window.__REG_INPUT")
def attested_boot(b,width,height,reduce=False):
 c=b.new_context(viewport={"width":width,"height":height},device_scale_factor=1,reduced_motion="reduce" if reduce else "no-preference")
 p=c.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)))
 p.add_init_script("""window.__REG_INPUT=[];for(const type of ['pointermove','pointerdown','pointerup','click'])document.addEventListener(type,e=>{if(window.__REG_INPUT.length<2000)window.__REG_INPUT.push({type,trusted:e.isTrusted,x:e.clientX,y:e.clientY,t:performance.now()})},true)""")
 p.goto(url,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
 need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR"))
 a=p.evaluate("__nativeWorldProfile()");need(a["sourceSeal"]["buildCommit"]==report["build"] and a["sourceSeal"]["buildTree"]==report["tree"] and a["device"]["gpuWitness"]["correctnessOnly"],"exact declared software stage")
 need(a["authority"]["status"]=="ready" and not a["authority"]["blocked"] and not a["authority"]["inputLocked"],"actual ready authority")
 return c,p,err
def mailbox(p,r):
 s=snap(p);m=s["mailMasks"]["mailbox"];l,t,w,h=m["box"];cw,ch=m["size"];raw=(root/"patch/test/mailbox-hit.bin").read_bytes()
 hits=[(l+(i+.5)*w/cw,t+(j+.5)*h/ch) for j in range(2,ch-2) for i in range(2,cw-2) if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
 hit=min(hits,key=lambda xy:(xy[0]-732)**2+(xy[1]-668)**2);r["authoredHit"]=hit
 dia=p.get_by_role("dialog");close=p.get_by_role("button",name="Close mailbox")
 p.mouse.click(*pos(p,hit));dia.wait_for(state="visible",timeout=10000);p.get_by_role("button",name="Write a letter").click()
 p.get_by_label("Subject").fill("Local regression proof");p.get_by_label("Letter").fill("Only a disposable browser draft.")
 p.screenshot(path=str(out/"mailbox-open.png"));r["initialOpen"]=True;save()
 opens=1
 for i in range(3):
  close.click();dia.wait_for(state="hidden",timeout=10000)
  p.mouse.click(*pos(p,hit));dia.wait_for(state="visible",timeout=10000);opens+=1;r["opensObserved"]=opens;save()
 p.get_by_role("button",name="Drafts").click();need(p.get_by_label("Letter").input_value()=="Only a disposable browser draft.","Reopened draft lost")
 r["draftPreserved"]=True;save();close.click();dia.wait_for(state="hidden");p.get_by_role("button",name="Open mailbox").press("Enter");dia.wait_for(state="visible");r["keyboardReopen"]=True;save()
 p.keyboard.press("Escape");dia.wait_for(state="hidden");move(p,[650,350]);need(p.evaluate("document.documentElement.classList.contains('realm-mouse')"),"Pointer not resumed after mailbox")
 r.update({"opens":opens+1,"draftPreserved":True,"keyboardReopen":True,"trustedClicks":sum(e["trusted"] and e["type"]=="click" for e in trusted(p))})
def puppy(p,r):
 box=[870,585,64,90];move(p,[600,310]);a,ai=capture(p,[box],"puppy-idle")
 move(p,[899,634]);p.evaluate("q=>{window.__REG_RESULT=null;window.__REG_REQUEST=q}",{"id":"puppy-hop","regions":[box],"hop":True})
 p.mouse.click(*pos(p,[899,634]))
 b,bi=capture_finish(p,"puppy-hop")
 r.update({"idle":a.get("puppy"),"hop":b.get("puppy"),"changedPixels":diff(ai[0],bi[0]),"owner":snap(p)["backend"]["puppy"]})
 need(b["puppy"]["hop"]>.15 and r["changedPixels"]>3,"No real original dog hop/visible ROI response")
 need(any(e["trusted"] and e["type"]=="click" for e in trusted(p)),"No trusted dog click")
 p.wait_for_function("window.__REG_LATEST.puppy?.hop<.05",timeout=15000)
def fire(p,r):
 box=[545,300,205,80];move(p,[560,340]);p.wait_for_timeout(900);a,ai=capture(p,[box],f"fire-rest-{p.viewport_size['width']}")
 need(a["flame"]==0,"Rest unexpectedly emits fire")
 trials=[];r["trials"]=trials;pts=[pos(p,[735,340]),pos(p,[560,340])]
 for trial in range(5):
  move(p,[560,340]);p.wait_for_timeout(900)
  label=f"fire-active-{p.viewport_size['width']}-{trial}";p.evaluate("q=>{window.__REG_INPUT=[];window.__REG_SPEEDS=[];window.__REG_FLAME_TRACK=[];window.__REG_RESULT=null;window.__REG_REQUEST=q}",{"id":label,"regions":[box],"flame":True})
  cdp=p.context.new_cdp_session(p)
  async def burst():
   if trial==0:
    for start in range(8):
     await asyncio.gather(*(cdp._impl_obj.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":pts[(start+j)%2][0],"y":pts[(start+j)%2][1],"button":"none","buttons":0,"pointerType":"mouse"}) for j in range(3)))
   elif trial==4:
    tasks=[]
    for i in range(24):
     tasks.append(asyncio.create_task(cdp._impl_obj.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":pts[i%2][0],"y":pts[i%2][1],"button":"none","buttons":0,"pointerType":"mouse"})))
     await asyncio.sleep(.040)
    await asyncio.gather(*tasks)
   else:
    for i in range(18):
     await cdp._impl_obj.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":pts[i%2][0],"y":pts[i%2][1],"button":"none","buttons":0,"pointerType":"mouse"})
     await asyncio.sleep([0,.015,.035,.065][trial])
  cdp._sync(burst());cdp.detach();p.wait_for_timeout(350)
  ev=[e for e in trusted(p) if e["type"]=="pointermove"];speeds=[math.hypot(y["x"]-x["x"],y["y"]-x["y"])/max(8,y["t"]-x["t"]) for x,y in zip(ev,ev[1:]) if x["trusted"] and y["trusted"]]
  hist=p.evaluate("window.__REG_FLAME_TRACK");source=p.evaluate("window.__REG_SPEEDS");obs={"trial":trial,"trustedMoves":len(ev),"allTrusted":all(x["trusted"] for x in ev),"maxCssPxMs":max(speeds,default=0),"maxSourceFlame":max((sum(x.get("kind")=="flame" for x in z.get("exhaust") or []) for z in hist),default=0),"maxDrawnFlame":max((z["flame"] for z in hist),default=0),"sourceMovementSamples":len(set(str(x.get("point")) for x in hist)),"acceptedFrames":len(hist),"captureReady":p.evaluate("!!window.__REG_RESULT"),"sourceAcceptedSamples":len(source),"sourceEligibleMaxSpeed":max((x["speed"] for x in source if x["eligible"]),default=0),"sourceGeneratedFlame":sum(x["generated"] for x in source if x["kind"]=="flame" and x["eligible"]),"sourceFastAccepted":sum(x["speed"]>=1.2 and x["eligible"] for x in source)};trials.append(obs);save();print("FIRE_TRIAL",json.dumps(obs),flush=True)
  (out/f"fire-trial-{p.viewport_size['width']}-{trial}-history.json").write_text(json.dumps({"events":ev,"draws":hist,"source":source},indent=2))
  if obs["captureReady"] and obs["allTrusted"] and obs["maxCssPxMs"]>=1.2 and obs["sourceEligibleMaxSpeed"]>=1.2 and obs["sourceGeneratedFlame"]>0:
   b,bi=capture_finish(p,label);obs["changedPixels"]=diff(ai[0],bi[0]);obs["flameCommands"]=b["flame"];obs["cels"]=b["celFrames"];obs["allObservedDrawCels"]=sorted({cel for z in hist for cel in z["celFrames"]});obs["peakSourceMatchesDrawn"]=obs["maxSourceFlame"]==obs["maxDrawnFlame"]
   need(obs["allObservedDrawCels"]==[0,1,2,3] and obs["peakSourceMatchesDrawn"],"Authored four cels and peak source/draw count parity absent")
   need(b["flame"]>0 and obs["changedPixels"]>3,"Accepted draw lacks visible authored flame")
   p.wait_for_function("window.__REG_LATEST.flame===0&&!window.__REG_LATEST.player?.exhaust?.length",timeout=15000)
   obs["expiredBoth"]=True;p.evaluate("window.__REG_FLAME_TRACK=null;window.__REG_SPEEDS=null");return
  p.evaluate("window.__REG_REQUEST=null")
 need(False,"No accepted visible flame after five grounded trusted actual input timing trials; inspect source threshold/draw/ingress evidence")
def motion(p,r):
 move(p,[560,340]);q=snap(p);rocket=q["boxes"]["rocket-thruster"];mon=[[907+50*177/514,301+54*66/191,79*177/514,91*66/191],[907+205*177/514,301+24*66/191,86*177/514,85*66/191],[907+373*177/514,301+36*66/191,85*177/514,88*66/191]]
 boxes=[rocket]+mon
 a,ai=capture(p,boxes,"ambient-a");p.wait_for_timeout(350);b,bi=capture(p,boxes,"ambient-b");p.wait_for_timeout(350);c,ci=capture(p,boxes,"ambient-c")
 ds=[max(diff(ai[i],bi[i]),diff(bi[i],ci[i])) for i in range(4)]
 r.update({"rocketTime":[a["rocket"],b["rocket"],c["rocket"]],"rocketCommands":q["rocketCommands"],"localChangedPixels":ds,"monitorRevisions":[a["monitor"]["revision"],b["monitor"]["revision"],c["monitor"]["revision"]]})
 need(q["rocketCommands"]>0 and len({v["time"] for v in r["rocketTime"]})>1 and ds[0]>3,"Rocket authored animation absent or no rendered ROI motion")
 need(all(n>0 for n in ds[1:]) and len(set(r["monitorRevisions"]))>1,"One or more original monitors visually frozen")
 n=snap(p)["actions"]["independentMonitorActions"];p.mouse.click(*pos(p,[990,324]));p.wait_for_function("n=>__nativeWorldProfile().actions.independentMonitorActions===n+1",arg=n,timeout=15000)
 r["monitorAction"]=snap(p)["actions"]["independentMonitorActions"]
def depth(p,r):
 q=snap(p);m=q["sofaMask"];r["sofaSource"]=m;print("SOFA_SOURCE",json.dumps(m),flush=True)
 l,t,w,h=m["box"];cw,ch=m["size"];raw=(root/"patch/test/sofa-hit.bin").read_bytes();need(len(raw)==cw*ch,"Exact actual sofa mask dimensions")
 # Use positive source alpha with surrounding samples, at varied source
 # interior percentiles. Sofa is a distinct original painter band, *not*
 # a registered immutable GPU depth plane, so audit the actual locator.
 hits=[(l+(i+.5)*w/cw,t+(j+.5)*h/ch) for j in range(2,ch-2) for i in range(2,cw-2) if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
 need(len(hits)>20,"Sofa original mask lacks interior support")
 xs=[l+w*f for f in (.25,.5,.75)];ys=[t+h*f for f in (.32,.58)]
 sofaPoints=list(dict.fromkeys(min(hits,key=lambda q:(q[0]-x)**2+(q[1]-y)**2) for x in xs for y in ys))
 sofa=[];r["sofaPoints"]=sofa
 for i,xy in enumerate(sofaPoints):
  try:
   move(p,xy);a,b=pos(p,xy);q,ims=capture(p,[[xy[0]-28,xy[1]-30,56,60]],"actual-sofa-"+str(i))
   cur=p.evaluate("([x,y])=>({realm:document.documentElement.classList.contains('realm-mouse'),cursor:getComputedStyle(document.elementFromPoint(x,y)).cursor})",[a,b])
   w=snap(p);row={"world":xy,"band":w["player"]["band"],"alpha":[x.get("alpha") for x in w["sofaLocator"]],"locatorCount":len(w["sofaLocator"]),"cursor":cur,"avatarPresented":w["avatarPresented"],"depth":q["depth"],"riders":w["player"].get("riders")}
   sofa.append(row);save();print("SOFA_POINT",json.dumps(row),flush=True)
  except Exception as e:sofa.append({"world":xy,"error":str(e)});save();print("SOFA_POINT_ERROR",xy,str(e),flush=True)
 need(len(sofa)>=3 and all(x.get("avatarPresented") and x.get("cursor",{}).get("realm") and x.get("cursor",{}).get("cursor")=="none" and x.get("riders")==1 for x in sofa),"OS cursor/actual avatar regression over authored sofa hit mask")
 faded=[x for x in sofa if x.get("band")=="sofa" and any(isinstance(v,(int,float)) and 0<v<1 for v in x.get("alpha",[]))]
 r["fadedLocatorPoints"]=len(faded);save()
 need(faded,"No actual original translucent sofa painter locator in accepted draw")
 points=[[335,394],[335,419],[375,419],[615,419],[505,435],[645,444],[1001,394],[365,245],[655,241],[200,575],[140,480],[908,650],[1015,623]]
 rows=[];r["points"]=rows
 for i,xy in enumerate(points):
  try:
   move(p,xy);x,y=pos(p,xy)
   q,ims=capture(p,[[xy[0]-28,xy[1]-30,56,60]],"depth-"+str(i))
   cur=p.evaluate("([x,y])=>({realm:document.documentElement.classList.contains('realm-mouse'),cursor:getComputedStyle(document.elementFromPoint(x,y)).cursor})",[x,y])
   w=snap(p);row={"world":xy,"depth":q["depth"],"cursor":cur,"avatarPresented":w["avatarPresented"],"player":w["player"]["player"]};rows.append(row);save();print("DEPTH_POINT",json.dumps(row),flush=True)
  except Exception as e:rows.append({"world":xy,"error":str(e)});save();print("DEPTH_POINT_ERROR",xy,str(e),flush=True)
 partial=[x for x in rows if x.get("depth") and x["depth"]["masked"] and x["depth"]["partial"]>0]
 groups={g["id"] for x in partial for g in x["depth"]["groups"]}
 r["partialGroups"]=sorted(groups);r["multiLayer"]=sum(len({g["id"] for g in x["depth"]["groups"]})>1 for x in partial)
 need(len(groups)>=2 and r["multiLayer"]>0,"Actual partial multi-layer furniture depth not observed")
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for width,height in [(800,500),(640,400)]:
   name=f"trusted_speed_exhaust_{width}x{height}";fn=fire
   r=report["cases"][name]={"pass":False};c=None
   try:
    c,p,err=attested_boot(b,width,height);r["viewport"]=[width,height,1];fn(p,r);need(not err,"Browser page errors "+str(err));need(not p.evaluate("window.__NATIVE_ERROR??null"),"Actual world terminal error");r["pass"]=True
   except Exception as e:
    r["error"]=str(e);r["trace"]=traceback.format_exc()
    try:r["last"]={k:v for k,v in snap(p).items() if k in ["player","avatarPresented","puppy","rocket","rocketCommands","monitor","flame","actions"]}
    except Exception:pass
    print(name,r["trace"],flush=True)
   finally:
    if c:c.close()
    save();print(name,json.dumps({k:v for k,v in r.items() if k not in ["points","trace","owner"]},default=str),flush=True)
  b.close()
finally:srv.shutdown();save()
report["pass"]=all(r["pass"] for r in report["cases"].values()) and len(report["cases"])==2;save()
if not report["pass"]:raise SystemExit(1)

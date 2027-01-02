"""Exact staged full70, test-only accepted-draw witness; no physical FPS claims."""
import asyncio,base64,functools,http.server,io,json,math,pathlib,statistics,sys,threading,traceback
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
P=pathlib.Path
root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir()
report={"build":"4a367796e1068f6583742a725f5238a834fa59d4","tree":"02210628c12e9d179901b4cc37931862569bf672","scope":"actual browser trusted pointer/DOM plus accepted-draw graph, raw GL ROI and source depth-plan evidence; software correctness only","physicalFPS":False,"cases":{}}
def save():(out/"report.json").write_text(json.dumps(report,indent=2,default=str))
def need(q,m):
 if not q:raise AssertionError(m)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
def snap(p):
 return p.evaluate("""()=>{const q=window.__REG_LATEST,r=q.frame.rooms,ps=r['player-room'];return {submitted:q.submitted,view:{projection:q.view.projection,w:q.view.w,h:q.view.h,width:q.view.width,height:q.view.height,unit:q.view.unit},player:q.player,avatarPresented:ps?.avatarPresented,riders:ps?.state?.riders,puppy:q.puppy,rocket:r['decorative-ambient']?.state,rocketCommands:r['decorative-ambient']?.slots?.['effect:rocket-thruster']?.commands?.length,monitor:r['desk-monitor']?{revision:r['desk-monitor'].revision,activation:r['desk-monitor'].activation,still:r['desk-monitor'].still}:null,boxes:q.map.boxes,mailMasks:q.map.mailMasks,flame:q.flame,backend:{depth:q.backend.depth,puppy:q.backend.nativePuppy,screens:q.backend.persistentScreens},actions:__nativeWorldProfile().actions}}""")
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
def attested_boot(b,reduce=False):
 c=b.new_context(viewport={"width":1280,"height":720},device_scale_factor=1,reduced_motion="reduce" if reduce else "no-preference")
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
 box=[545,300,205,80];move(p,[560,340]);p.wait_for_timeout(900);a,ai=capture(p,[box],"fire-rest")
 need(a["flame"]==0,"Rest unexpectedly emits fire")
 p.evaluate("window.__REG_INPUT=[]");p.evaluate("q=>{window.__REG_RESULT=null;window.__REG_REQUEST=q}",{"id":"fire-active","regions":[box],"flame":True})
 pts=[pos(p,[735,340]),pos(p,[560,340])]
 cdp=p.context.new_cdp_session(p)
 async def burst():
  for start in range(8):
   await asyncio.gather(*(cdp._impl_obj.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":pts[(start+j)%2][0],"y":pts[(start+j)%2][1],"button":"none","buttons":0,"pointerType":"mouse"}) for j in range(3)))
 cdp._sync(burst());cdp.detach()
 b,bi=capture_finish(p,"fire-active");ev=[e for e in trusted(p) if e["type"]=="pointermove"]
 speeds=[math.hypot(y["x"]-x["x"],y["y"]-x["y"])/max(8,y["t"]-x["t"]) for x,y in zip(ev,ev[1:]) if x["trusted"] and y["trusted"]]
 r.update({"trustedMoves":len(ev),"maxCssPxMs":max(speeds,default=0),"flameCommands":b["flame"],"cels":b["celFrames"],"changedPixels":diff(ai[0],bi[0])})
 need(len(ev)>1 and all(x["trusted"] for x in ev) and r["maxCssPxMs"]>=1.2,"No trusted fast-speed threshold witness")
 need(b["flame"]>0 and r["changedPixels"]>3,"Accepted draw lacks visible authored flame")
 p.wait_for_function("window.__REG_LATEST.flame===0&&!window.__REG_LATEST.player?.exhaust?.length",timeout=15000)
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
 points=[[335,394],[335,419],[375,419],[615,419],[505,435],[645,444],[1001,394],[365,245],[655,241],[200,575],[140,480],[908,650],[1015,623]]
 rows=[];r["points"]=rows
 for i,xy in enumerate(points):
  try:
   move(p,xy);x,y=pos(p,xy)
   q,ims=capture(p,[[xy[0]-28,xy[1]-30,56,60]],"depth-"+str(i))
   cur=p.evaluate("([x,y])=>({realm:document.documentElement.classList.contains('realm-mouse'),cursor:getComputedStyle(document.elementFromPoint(x,y)).cursor})",[x,y])
   w=snap(p);row={"world":xy,"depth":q["depth"],"cursor":cur,"avatarPresented":w["avatarPresented"],"player":w["player"]["player"]};rows.append(row);save();print("DEPTH_POINT",json.dumps(row),flush=True)
  except Exception as e:rows.append({"world":xy,"error":str(e)});save();print("DEPTH_POINT_ERROR",xy,str(e),flush=True)
 couch=rows[:3];need(all(x.get("avatarPresented") and x.get("cursor",{}).get("realm") and x.get("cursor",{}).get("cursor")=="none" for x in couch),"OS cursor/actual avatar regression over couch")
 partial=[x for x in rows if x.get("depth") and x["depth"]["masked"] and x["depth"]["partial"]>0]
 groups={g["id"] for x in partial for g in x["depth"]["groups"]}
 r["partialGroups"]=sorted(groups);r["multiLayer"]=sum(len(x["depth"]["groups"])>1 for x in partial)
 need("sofa" in groups and len(groups)>=2 and r["multiLayer"]>0,"Actual partial multi-layer furniture depth not observed")
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for name,fn in [("mailbox_open_reopen",mailbox),("robot_dog_jump",puppy),("trusted_speed_exhaust",fire),("rocket_and_monitor_motion",motion),("couch_cursor_and_multilayer_depth",depth)]:
   r=report["cases"][name]={"pass":False};c=None
   try:
    c,p,err=attested_boot(b);fn(p,r);need(not err,"Browser page errors "+str(err));need(not p.evaluate("window.__NATIVE_ERROR??null"),"Actual world terminal error");r["pass"]=True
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
report["pass"]=all(r["pass"] for r in report["cases"].values()) and len(report["cases"])==5;save()
if not report["pass"]:raise SystemExit(1)

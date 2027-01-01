"""One actual integrated 53-slot persistent screen pilot. Software correctness only;
actual native Chrome tab switch and source phase/crop comparisons. No deployment."""
import argparse,base64,json,threading,tempfile,time,traceback
from pathlib import Path
from PIL import Image
import world_native_pointer_ten_helper as b
def need(v,msg):
    if not v:raise AssertionError(msg)
def png(path,s):path.write_bytes(base64.b64decode(s.split(",",1)[1],validate=True))
def diff(a,b,mask=None):
    a,b=Image.open(a).convert("RGBA"),Image.open(b).convert("RGBA")
    need(a.size==b.size,"Local composition dimensions")
    m=Image.open(mask).convert("RGBA") if mask else None
    count=peak=over5=changed=0
    for i,(x,y) in enumerate(zip(a.getdata(),b.getdata())):
        if m and m.getpixel((i%a.width,i//a.width))[3]<254:continue
        d=max(abs(x[k]-y[k]) for k in range(4 if m is None else 3));count+=1;peak=max(peak,d);over5+=d>5;changed+=d>0
    return {"count":count,"peak":peak,"over5":over5,"changed":changed}
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    report={"scope":"exact same selected 53 typed Wii/monitor and original library; only native stroke batching toggled, hosted software correctness proxy","physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"fullWorld":False,"strictOriginalMonitorPreviouslyHeld":True,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"arms":{},"comparisons":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf8")
    save()
    server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(stage),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-persistent-screen-pilot.html?persistentScreenPilot=1"
    try:
      with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
        frozen={}
        for arm,flag in (("baseline",False),("batched",True)):
          page=browser.context.new_page();page.bring_to_front()
          page.send("Page.addScriptToEvaluateOnNewDocument",{"source":"""(()=>{if(location.origin!==ORIGIN)return;const key='personalRealm.loungeTvPower';if(!sessionStorage.getItem('__screenSeed')){localStorage.setItem(key,'off');sessionStorage.setItem('__screenSeed','1');}Math.random=()=>0.375;window.__TV_WRITES=[];const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key)window.__TV_WRITES.push(String(v));return set.call(this,k,v);};})();""".replace("ORIGIN",json.dumps(origin))})
          qroute=route+("&strokeBatch=1" if flag else "&strokeBatch=0")
          row={"batched":flag,"captures":[],"trustedActions":[]};report["arms"][arm]=row;save()
          page.goto(qroute)
          st=b.until(page,lambda x:x["ready"] or x["error"],"Strict GPU preflight "+arm,report,60);row["strict"]=st;save()
          if not st["ready"]:
              need("HOLD:" in str(st["error"]) and st["probe"]["fetch"]==st["probe"]["decode"]==0,"Strict failed after artwork")
              page.goto(qroute+"&softwareCorrectness=1")
          st=b.until(page,lambda x:x["ready"] or x["error"],"Actual typed first frame "+arm,report,80);need(st["ready"] and not st["error"],st.get("error"));row["boot"]=st;save()
          def state():return page.evaluate("__MULTI.evidence()")
          def step(n=1):
              try:page.evaluate(f"__MULTI.tick({n})")
              finally:
                  er=page.evaluate("window.__MULTI_ERROR??null")
                  if er:row["runtimeFailure"]={"error":er,"state":state()};save()
              need(not er,"Runtime error "+str(er))
          def media(e):return e["rooms"]["lounge-media"]["state"]
          def player(e):return e["rooms"]["player-room"]["state"]
          def writes():return page.evaluate("window.__TV_WRITES")
          def check(e):
              q=e["backend"]["persistentScreens"];a=e["runtime"]["assetRegistry"];tx=e["backend"]["sharedActorTransaction"]
              need(e["batchedNativeStrokes"]==flag and not e["rooms"]["player-room"]["clock"]["reduced"] and e["fullDrawChecks"]>0 and not e["fullDrawErrors"],"Explicit only stroke opt-in, full GL checks")
              need(e["backend"]["uploads"]==55 and e["backend"]["allocatedPixels"]==17777160 and e["backend"]["uploadedPixels"]==16697299 and e["backend"]["pages"]==2,"Exact atlas")
              need(len(e["runtime"]["trace"])==53 and a["retainedBitmaps"]==1 and a["retainedBitmapPixels"]==221277,"Scope/bitmap")
              need(q["textureCount"]==1 and q["allocatedPixels"]==q["monitorSourcePixels"]==98174 and 0<q["crtSourcePixels"]<=5840 and e["sharedTexture"] and "nativeTargets" not in e["backend"],"Exact screens")
              need(q["monitorUploads"]==e["monitorUploads"] and q["crtUploads"]==e["crtUploads"] and q["attempts"]==q["monitorUploads"]+q["crtUploads"] and q["guards"]==2*tx["dirtyBatches"] and q["lostChecks"]==5*tx["dirtyBatches"] and not tx["failures"],"Joint transaction counters")
              need(e["backend"]["typedGestures"]["targetCount"]<=2 and "projectedTargets" not in e["backend"] and tx["maxProjectedPixels"]<=20000 and tx["maxProjectedBytes"]<=80000 and not e["softwareCpuBudgetBypass"],"Exact hard lane/CPU caps")
              need(e["runtime"]["queuedInput"]==0 and e["runtime"]["bootCount"]==1,"Input/startup")
              if flag:need(e["backend"]["strokeBatch"]["enabled"] and e["backend"]["strokeBatch"]["bufferBytes"]==13312 and e["glOps"]["strokeBatchDraws"]>0,"Actual selected VBO and draws")
              else:need("strokeBatch" not in e["backend"] and e["glOps"]["strokeBatchDraws"]==0,"Baseline no VBO")
          def semantic(e):
              return {"view":e["view"],"rooms":e["rooms"],"trace":e["runtime"]["trace"],"runtimeRevision":e["runtime"]["revision"],"hitActions":e["runtime"]["hitActions"],"monitorActions":e["runtime"]["independentMonitorActions"],"actualCommands":e["actualCommands"],"typedOrder":e["typedOrder"]}
          def capture(name,oracle=False):
              c=page.evaluate("__MULTI.capture()");e=c["evidence"];prefix=arm+"-"+name
              png(out/(prefix+"-world.png"),c["raw"]);(out/(prefix+"-state.json")).write_text(json.dumps(e,indent=2),encoding="utf8");check(e)
              rec={"phase":name,"revision":e["runtime"]["revision"],"media":media(e),"glOps":e["glOps"],"stroke":e["backend"].get("strokeBatch"),"screens":e["backend"]["persistentScreens"],"typed":e["backend"]["typedGestures"],"transaction":e["backend"]["sharedActorTransaction"],"fullDrawChecks":e["fullDrawChecks"],"frameCpuMs":e["frameCpuMs"]}
              row["captures"].append(rec);save()
              if not flag:frozen[name]=semantic(e)
              else:
                  need(semantic(e)==frozen[name],"Actual same phase/source command stream "+name)
                  d=diff(out/("baseline-"+name+"-world.png"),out/(prefix+"-world.png"))
                  report["comparisons"].append({"phase":name,"raw":d,"sameFullSourceCommands":True});save()
                  need(d["peak"]==0,"A/B raw mismatch "+name)
              if oracle:
                  r=page.evaluate("__MULTI.monitorReference()");crt=r.pop("crt")
                  for k in ("reference","gpuTarget","originalOpaquePrefix","originalProjectedOverlay"):png(out/(prefix+"-monitor-"+k+".png"),r.pop(k))
                  for k in ("reference","gpuTarget"):png(out/(prefix+"-crt-"+k+".png"),crt.pop(k))
                  need(r["revision"]==e["rooms"]["desk-monitor"]["revision"] and crt["serial"]==media(e)["serial"],"Original source phase")
                  world=Image.open(out/(prefix+"-world.png"));world.crop(tuple(crt["crop"])).save(out/(prefix+"-crt-world-crop.png"))
                  rec["monitorReference"]=r;rec["crtReference"]=crt;rec["opaqueCrt"]=diff(out/(prefix+"-crt-world-crop.png"),out/(prefix+"-crt-reference.png"),out/(prefix+"-crt-reference.png"))
                  w=page.evaluate("__MULTI.wiiReference()");need(w is not None,"Original bowling prop")
                  for k in ("reference","gpuTarget"):png(out/(prefix+"-wii-"+k+".png"),w.pop(k))
                  world.crop(tuple(w["crop"])).save(out/(prefix+"-wii-world-crop.png"));rec["wiiReference"]=w;rec["opaqueWii"]=diff(out/(prefix+"-wii-world-crop.png"),out/(prefix+"-wii-reference.png"),out/(prefix+"-wii-reference.png"))
                  world.crop(tuple(r["crop"])).save(out/(prefix+"-monitor-world-crop.png"));rec["opaqueMonitor"]=diff(out/(prefix+"-monitor-world-crop.png"),out/(prefix+"-monitor-originalProjectedOverlay.png"),out/(prefix+"-monitor-originalProjectedOverlay.png"));save()
                  need(w["revision"]==player(e)["revision"] and w["previous"]=="playerCompact" and w["raw"]["peak"]<=5 and w["raw"]["alphaPeak"]==0 and crt["raw"]["peak"]<=5 and rec["opaqueCrt"]["peak"]<=5 and rec["opaqueWii"]["peak"]<=5 and r["raw"]["peak"]<=5,"Existing original bowling/CRT local qualification")
              return e
          def clickworld(p,label):
              v=state()["view"];b.click(page,v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"]);step(3);e=state();row["trustedActions"].append({"label":label,"media":media(e),"witness":e["runtime"]["inputQueueWitness"],"writes":writes()});save();return e
          initial=state();need(media(initial)["power"]=="off" and writes()==[],"Saved-off boot")
          mon=clickworld([995,332],"monitor");need(mon["runtime"]["independentMonitorActions"]==1,"Real monitor")
          jour=clickworld([590.5,292.5],"journal");jour=capture("journal");need(jour["rooms"]["library"]["state"]["journalActive"],"Original journal active")
          wii=clickworld([272.5,457.5],"wii");need(player(wii)["wiiWake"]==1 and media(wii)["power"]=="on" and writes()==[],"Original trusted console wake, no persistence write")
          step(10);ins=capture("insert");need(player(ins)["petPose"]["wii"]["phase"]=="insert","Disc insert")
          step(35);bowling=capture("bowling",True);need(player(bowling)["petPose"]["wii"]["phase"]=="bowling" and media(bowling)["revision"].startswith("bowling:"),"Original bowling")
          row["final"]=bowling;save()
          # Raw/source evidence saved before compositor capture.
          page.evaluate("document.querySelector('aside').style.visibility='hidden'");page.screenshot(out/(arm+"-compositor.png"));row["compositorSaved"]=True;save()
          # Keep first arm parked until native browser shutdown; no timed background work claim.
        browser.send("bridge.drain");need(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Actual browser transport errors")
        a=report["arms"]["baseline"]["final"];c=report["arms"]["batched"]["final"];x=a["glOps"];y=c["glOps"]
        report["compositor"]=diff(out/"baseline-compositor.png",out/"batched-compositor.png");save();need(report["compositor"]["peak"]==0,"Actual compositor mismatch")
        need(a["fullDrawChecks"]==c["fullDrawChecks"] and x["clipMarks"]==y["clipMarks"] and x["stencilFullClears"]==y["stencilFullClears"] and x["stencilBitClears"]-x["strokeMarks"]==y["stencilBitClears"]-y["strokeMarks"],"Exact clip marks/clears, eliminated scratch only")
        need(y["strokeBatchDraws"]>0 and y["strokeBatchInstances"]>0 and x["drawArrays"]+x["drawArraysInstanced"]>y["drawArrays"]+y["drawArraysInstanced"],"Actual reduced GL call proxy")
        for k in ["monitorUploads","crtUploads","monitorBytes","crtBytes","guards","lostChecks"]:
            need(a["backend"]["persistentScreens"][k]==c["backend"]["persistentScreens"][k],"Same screen transaction "+k)
        for k in ["uploads","draws","uploadedBytes","paints","residentPixels","targetCount"]:
            need(a["backend"]["typedGestures"][k]==c["backend"]["typedGestures"][k],"Same typed transaction "+k)
        report["actualDrawReduction"]={"old":x["drawArrays"]+x["drawArraysInstanced"],"new":y["drawArrays"]+y["drawArraysInstanced"],"oldStroke":x["strokeMarks"]+x["strokeBlends"],"newStroke":y["strokeMarks"]+y["strokeBlends"]+y["strokeBatchDraws"],"clipMarks":x["clipMarks"]}
        report["passed"]=True;report["strictFullOriginalVisualQualified"]=False;save()
    except Exception as exc:report["errors"].append(repr(exc));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:server.shutdown();server.server_close();save()
    return 0 if report.get("passed") else 1
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("stage",type=Path);a.add_argument("out",type=Path);p=a.parse_args();raise SystemExit(main(p.stage.resolve(),p.out.resolve()))

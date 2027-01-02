"""Actual browser layer/compositor trace of immutable G8.
This diagnostic records hosted browser layer and CPU/raster/submit events;
it cannot measure physical GPU presentation, scanout, FPS or VRAM."""
import functools,http.server,json,pathlib,sys,threading,statistics,base64,collections,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"Hosted software browser layer/compositor trace, not physical FPS, VRAM or scanout","pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   c=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();errors=[]
   p.on("pageerror",lambda e:errors.append(str(e)))
   p.goto(f"{origin}/test/g7-coalesce.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded")
   p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
   assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
   seal=p.evaluate("__nativeWorldProfile().sourceSeal");assert seal["buildCommit"]==BASE and seal["buildTree"]=="195c4b25047b2d0cd4be28b93cec24183b2757e5"
   p.mouse.move(1000,650);p.wait_for_function("()=>__nativeWorldProfile().sourceCounters.frames>=5",timeout=90000,polling=250)
   session=c.new_cdp_session(p);state={"phase":"idle","events":[],"latest":[],"trace":None}
   def update(event):
    ls=event.get("layers",[]);state["latest"]=ls
    rows=[{"id":x["layerId"],"node":x.get("backendNodeId"),"width":x["width"],"height":x["height"],"draws":x["drawsContent"],"paints":x.get("paintCount",0)} for x in ls]
    state["events"].append({"phase":state["phase"],"layers":rows})
   session.on("LayerTree.layerTreeDidChange",update);session.send("LayerTree.enable")
   session.on("Tracing.tracingComplete",lambda e:state.update(trace=e))
   session.send("Tracing.start",{"categories":"devtools.timeline,blink.user_timing,cc,benchmark","transferMode":"ReturnAsStream","recordMode":"recordContinuously"})
   def mark(name):p.evaluate("(s)=>performance.mark(s)",name)
   def count():
    q=p.evaluate("__nativeWorldProfile()");return {"frames":q["sourceCounters"]["frames"],"callbacks":q["scheduler"]["callbacks"],"steps":q["scheduler"]["simulated"]}
   def phase(name,ms):
    state["phase"]=name;mark(name+"-start");start=count();p.wait_for_timeout(ms);end=count();mark(name+"-end");return {"start":start,"end":end}
   report["idle"]=phase("idle",1100)
   trigger=p.locator("#daily-deep-dive .trigger");box=trigger.bounding_box();assert box
   state["phase"]="splash";mark("splash-start");a=count();p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
   p.wait_for_function("""()=>{const m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');return m.open&&m.classList.contains('settled')&&!m.querySelector('.scene-spray').firstChild;}""",timeout=45000,polling=100)
   b=count();mark("splash-end");report["splash"]={"start":a,"end":b}
   p.locator("#daily-deep-dive .game").first.hover()
   p.wait_for_function("""()=>{const m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog'),g=m.querySelector('.dive-guide');return m.open&&g&&!g.hidden;}""",timeout=30000)
   report["settled"]=phase("settled",1100)
   state["phase"]="close";mark("close-start");p.keyboard.press("Escape");p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=30000);mark("close-end")
   p.mouse.move(1000,650);p.wait_for_function("()=>document.documentElement.classList.contains('realm-mouse')",timeout=30000)
   assert not errors and not p.evaluate("window.__NATIVE_ERROR??null"),errors
   session.send("Tracing.end")
   for i in range(100):
    if state["trace"]:break
    p.wait_for_timeout(100)
   assert state["trace"] and state["trace"].get("stream"),"No actual browser trace stream"
   handle=state["trace"]["stream"];chunks=[]
   while True:
    x=session.send("IO.read",{"handle":handle,"size":65536})
    chunks.append(base64.b64decode(x["data"]) if x.get("base64Encoded") else x["data"].encode("utf-8"))
    if x.get("eof"):break
   session.send("IO.close",{"handle":handle})
   trace=json.loads(b"".join(chunks));events=trace["traceEvents"]
   markers={e["name"]:e["ts"] for e in events if e.get("cat","").find("blink.user_timing")>=0 and e.get("name") in {p+s for p in ("idle","splash","settled","close") for s in ("-start","-end")}}
   assert len(markers)==8,markers
   # Complete timed events only; duration sums are overlapping CPU work,
   # not total wall time. Keep event counts and individual duration medians.
   terms=("Layout","UpdateLayoutTree","PrePaint","Paint","RasterTask","DrawFrame","BeginMainThreadFrame","SubmitCompositorFrame","CompositeLayers","ActivateLayerTree","Commit","LayerTreeHostImpl::Draw")
   summary={}
   for ph in ("idle","splash","settled","close"):
    lo,hi=markers[ph+"-start"],markers[ph+"-end"];span=(hi-lo)/1000
    rows=[e for e in events if lo<=e.get("ts",-1)<=hi and e.get("name") in terms]
    by={}
    for term in terms:
     arr=[e for e in rows if e["name"]==term];dur=[e["dur"]/1000 for e in arr if e.get("ph")=="X" and isinstance(e.get("dur"),(int,float))]
     if arr:by[term]={"eventCount":len(arr),"eventsPerSecond":len(arr)*1000/span,"durationCount":len(dur),"durationMsSumOverlapping":sum(dur),"durationMsMedian":statistics.median(dur) if dur else None}
    summary[ph]={"observedWallMs":span,"events":by}
   report["traceTimeline"]=summary
   (out/"layer-events.json").write_text(json.dumps(state["events"],indent=2))
   # The area is nominal layer bounds, not actual allocation (tiling,
   # overlap, device scale, cached textures and compositor internals unknown).
   report["layerWitness"]={}
   for ph in ("idle","splash","settled","close"):
    rows=[r["layers"] for r in state["events"] if r["phase"]==ph]
    if rows:
     draws=[sum(x["draws"] for x in ls) for ls in rows];area=[sum(x["width"]*x["height"] for x in ls if x["draws"]) for ls in rows]
     report["layerWitness"][ph]={"updates":len(rows),"maxLayers":max(map(len,rows)),"maxDrawingLayers":max(draws),"maxNominalLayerArea":max(area)}
   report["dailyEvents"]=[x for x in p.evaluate("__nativeWorldProfile().eventProfile.samples") if x["kind"]=="dailyDive"]
   report["pass"]=bool(state["events"] and len(report["dailyEvents"])>=1 and all(k in report["layerWitness"] for k in ("idle","splash","settled")))
   save();print(json.dumps(report,indent=2));assert report["pass"],"Missing actual layer events in one of required phases"
   c.close();browser.close()
 except BaseException as e:report["failure"]=str(e);report["traceback"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))

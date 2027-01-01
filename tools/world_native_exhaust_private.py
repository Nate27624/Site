"""One bounded actual full53 input/paint diagnostic. No physical FPS claim."""
import argparse,base64,functools,hashlib,http.server,json,pathlib,threading,time,traceback
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True
def save(out,name,obj):
    (out/name).write_text(json.dumps(obj,indent=2))
def decode(out,name,data):
    (out/name).write_bytes(base64.b64decode(data.split(",",1)[1]))
def need(ok,msg):
    if not ok:raise RuntimeError(msg)
def state(page):
    return page.evaluate("window.__EXHAUST_STATUS()")
def pos(page,world):
    v=state(page)["snapshot"]["viewAuthority"]["committed"]
    return [v["left"]+world[0]*v["unit"],v["top"]+world[1]*v["unit"]]
def move(page,world,wait=True):
    x,y=pos(page,world);page.mouse.move(x,y)
    if wait:page.wait_for_function("""p=>{const s=window.__EXHAUST_STATUS?.()?.latestPlayer?.point;return s&&Math.hypot(s[0]-p[0],s[1]-p[1])<4}""",arg=world,timeout=10000)
def gone(page):
    page.wait_for_function("window.__EXHAUST_STATUS?.()?.latestPlayer?.exhaust?.length===0",timeout=20000)
def actual(page,c,stage,out,label,enabled,reduced):
    page.goto(stage+("/test/native-exhaust-private.html?softwareCorrectness=1&trail=%d"%enabled),wait_until="domcontentloaded")
    page.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=90000)
    need(not page.evaluate("window.__NATIVE_ERROR??null"),page.evaluate("window.__NATIVE_ERROR??null"))
    need(state(page)["snapshot"]["status"]=="ready","Runtime not ready")
    page.evaluate("""()=>{const observed=[];document.querySelector('canvas').addEventListener('pointermove',e=>{if(e.isTrusted)observed.push([e.clientX,e.clientY,performance.now()]);},{capture:true});window.__TRUSTED_MOVES=observed;}""")
    c["before"]=state(page)
    move(page,[560,340]);page.wait_for_timeout(130);unit=state(page)["snapshot"]["viewAuthority"]["committed"]["unit"]
    slowx=min(670,560+36/unit)
    move(page,[slowx,340]);page.wait_for_timeout(120)
    c["slow"]=state(page)
    if enabled and not reduced:
        # Prior slow particle may have faded, but no flame should be admitted.
        need(c["slow"]["evidence"]["flame"]==0,"Unexpected fast ignition in deliberate slow move")
    gone(page)
    move(page,[560,340]);gone(page)
    beforeFast=state(page)["evidence"]["submittedFlame"]
    # Calculate endpoints once and do not read large state snapshots between
    # trusted events; that would turn a fast pointer trace into a slow one.
    endpoints=[pos(page,p) for p in [[735,340],[560,340]]]
    cdp=page.context.new_cdp_session(page)
    try:
        for i in range(24):
            x,y=endpoints[i%2]
            # Browser protocol input is genuine trusted input. No timestamp
            # supplied: both browser and runtime use actual receipt clocks.
            cdp.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":x,"y":y,"button":"none","buttons":0,"pointerType":"mouse"})
    finally:cdp.detach()
    page.wait_for_timeout(100)
    c["fast"]=state(page)
    events=page.evaluate("window.__TRUSTED_MOVES")
    c["trustedEvents"]=events
    c["actualCssSpeeds"]=[round(((b[0]-a[0])**2+(b[1]-a[1])**2)**.5/max(8,b[2]-a[2]),3) for a,b in zip(events,events[1:])]
    if enabled and not reduced:
        need(c["fast"]["evidence"]["flame"]>0 and c["fast"]["evidence"]["submittedFlame"]>beforeFast,"No actual native flame admitted during trusted fast path")
        raw=page.evaluate("window.__EXHAUST_RAW()");need(bool(raw),"No actual draw capture");decode(out,label+"-active.png",raw)
        page.wait_for_function("window.__EXHAUST_STATUS().evidence.celFrames.length>=2",timeout=10000)
        c["animated"]=state(page)["evidence"]["celFrames"]
    else:
        need(c["fast"]["evidence"]["submittedExhaust"]==0,"Exhaust leaked into disabled/reduced path")
    gone(page);c["expired"]=state(page)
    if enabled and not reduced:
        # Real trusted stool click changes the same owner and resets exhaust.
        move(page,[560,340]);move(page,[720,340])
        q=pos(page,[276.86834,332.87138]);page.mouse.click(*q)
        page.wait_for_function("window.__EXHAUST_STATUS().latestPlayer?.petPose?.seatKind==='stool'",timeout=12000)
        c["seated"]=state(page);need(not c["seated"]["latestPlayer"]["exhaust"],"Stale exhaust after seating")
        move(page,[560,340]);page.wait_for_timeout(800)
        move(page,[720,340]);c["preHide"]=state(page)
        other=page.context.new_page();other.goto("about:blank");other.bring_to_front();page.wait_for_timeout(200)
        c["realHiddenObserved"]=page.evaluate("document.hidden")
        other.close();page.bring_to_front()
        if c["realHiddenObserved"]:
            page.wait_for_function("!document.hidden&&window.__EXHAUST_STATUS().snapshot.status==='ready'&&!window.__EXHAUST_STATUS().snapshot.viewAuthority.inputLocked",timeout=20000)
            c["returned"]=state(page);need(not c["returned"]["latestPlayer"]["exhaust"],"Stale exhaust after real hidden return")
        else:c["hiddenHeld"]="No real hidden visibility on this hosted browser"
    c["strictBehavior"]=True
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}";r={"physicalDeviceVerified":False,"performanceMeasured":False,"normalDefaultUnchanged":True,"heldCompactActualInput":{"run":53152263936,"reason":"Previous trusted compact SwiftShader input did not reach unchanged 1.2 CSS px/ms; no timing retry"},"cases":{},"strictPixels":False}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        # Fixed stage assets, only diagnostic source graph changed. Run each
        # genuine browser cohort independently to keep RED evidence.
        for label,w,h,on,reduced in [("baseline",1280,800,False,False),("active-desktop",1280,800,True,False),("reduced",1280,800,True,True)]:
          c=r["cases"][label]={"enabled":on,"reduced":reduced,"w":w,"h":h,"strictBehavior":False,"errors":[]}
          ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference");page=ctx.new_page()
          page.on("pageerror",lambda e:c["errors"].append(str(e)))
          ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else route.abort())
          try:
            actual(page,c,url,out,label,on,reduced)
          except Exception as e:c["error"]=str(e);c["traceback"]=traceback.format_exc()
          finally:
            if label=="active-desktop" and not page.evaluate("window.__NATIVE_ERROR??null"):
              try:
                reports=page.evaluate("window.__EXHAUST_PIXEL_TEST()");r["pixels"]=[]
                for p in reports:
                  for key in ("sourcePNG","gpuPNG"):decode(out,"pixel-"+str(p["scale"])+"-"+key+".png",p.pop(key))
                  r["pixels"].append(p)
                r["strictPixels"]=all(p["strict"] and p["changed"]>0 for p in r["pixels"])
              except Exception as e:r["pixelError"]=str(e)
            if c["errors"]:c["strictBehavior"]=False
            save(out,"report.json",r);ctx.close()
        browser.close()
    finally:
      server.shutdown();server.server_close()
    r["strict"]=r["strictPixels"] and all(v["strictBehavior"] and v.get("error") is None for v in r["cases"].values())
    save(out,"report.json",r)
    print(json.dumps({"cases":{k:{x:v.get(x) for x in ["strictBehavior","error","actualCssSpeeds","hiddenHeld","animated"]} for k,v in r["cases"].items()},"pixels":r.get("pixels"),"heldCompactActualInput":r["heldCompactActualInput"],"strict":r["strict"]},indent=2))
    if not r["strict"]:raise SystemExit(1)
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())

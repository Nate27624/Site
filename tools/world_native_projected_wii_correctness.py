#!/usr/bin/env python3
"""Actual hosted original Wii scoped behavior + source raster diagnostic."""
import argparse, base64, io, json, time, traceback, functools, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

def raw_png(s): return Image.open(io.BytesIO(base64.b64decode(s.split(",",1)[1]))).convert("RGBA")
def rgb_metric(a,b):
    d=ImageChops.difference(a,b)
    extrema=d.getextrema()
    mask=ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),d.getchannel("B"))
    return {"peak":max(x[1] for x in extrema[:3]),"over5":sum(mask.histogram()[6:]),"alphaPeak":extrema[3][1],"pixels":a.width*a.height}
def source_metric(q):
    a=base64.b64decode(q["reference"]);b=base64.b64decode(q["gpuPremul"])
    assert len(a)==len(b)==q["rect"][2]*q["rect"][3]*4
    peak=alpha=changed=outside=over5=0
    for i in range(0,len(a),4):
        A,B=a[i+3],b[i+3];alpha=max(alpha,abs(A-B));changed+=A!=B
        diff=max(abs((a[i+k]*A+127)//255-b[i+k]) for k in range(3));peak=max(peak,diff);over5+=diff>5
        if A==0 and any(b[i:i+4]):outside+=1
    return {"peakPremulRGB":peak,"alphaPeak":alpha,"alphaChanged":changed,"outsideNonzero":outside,"over5":over5,"pixels":len(a)//4}
def wait(page,predicate,timeout=15000):
    page.wait_for_function("(predicate)=>{if(window.__WII_ERROR)throw Error(window.__WII_ERROR);return !!window.__wii && ("+predicate+")}",timeout=timeout)
def target(page,name):
    return page.evaluate("""n=>{const v=__wii.evidence().view,p=__wii.targets[n];return [v.left+p[0]*v.unit,v.top+p[1]*v.unit]}""",name)
def click(page,name,touch):
    x,y=target(page,name)
    if touch:page.touchscreen.tap(x,y)
    else:page.mouse.move(x,y);page.mouse.click(x,y)
def capture(page,out,name,q=None):
    auto=q is not None
    if q is None:q=page.evaluate("()=>__wii.capture()")
    v=q["evidence"]["view"];P=q["evidence"]["state"]
    raw,ref=raw_png(q["raw"]),raw_png(q["reference"]);assert raw.size==ref.size==(v["width"],v["height"])
    px,py,ox,oy=v["projection"];r=(max(0,int(180*px+ox)),max(0,int(365*py+oy)),min(raw.width,int(390*px+ox)+1),min(raw.height,int(515*py+oy)+1))
    raw.crop(r).save(out/(name+"-native.png"));ref.crop(r).save(out/(name+"-original.png"))
    m=rgb_metric(raw.crop(r),ref.crop(r));full=rgb_metric(raw,ref)
    masks=[]
    for g in q["rawSource"]["out"]:
        i=source_metric(g);masks.append({"key":g["key"],"rect":g["rect"],"target":g["target"],**i})
        w,h=g["rect"][2:];Image.frombytes("RGBA",(w,h),base64.b64decode(g["reference"])).save(out/(name+"-"+g["key"]+"-source.png"))
        # Raw premultiplied bytes intentionally retained separately.
        (out/(name+"-"+g["key"]+"-gpu-premul.rgba")).write_bytes(base64.b64decode(g["gpuPremul"]))
    assert q["rawSource"]["warm"]["uploads"]==q["rawSource"]["first"]["uploads"]
    actual=q["evidence"]["backend"]["projectedTargets"];assert actual["targetCount"]<=2 and actual["residentPixels"]<=20000 and actual["lastUploadBytes"]<=80000 and actual["cpuReadbacks"]==0
    assert P["riders"]<=1
    before=after=None
    if not auto:
        before=page.evaluate("()=>__wii.evidence().state.revision");page.locator("canvas").screenshot(path=out/(name+"-compositor.png"));after=page.evaluate("()=>__wii.evidence().state.revision")
    return {"name":name,"revision":P["revision"],"phase":(P.get("wii") or {}).get("phase"),"label":((P["media"].get("shot") or {}).get("shot") or {}).get("label"),"roi":m,"full":full,"masks":masks,"backend":actual,"compositorSameRevision":before==after==P["revision"],"refShapeStrict":m["peak"]<=5 and m["alphaPeak"]==0 and all(x["peakPremulRGB"]<=5 and x["alphaPeak"]==0 and x["outsideNonzero"]==0 for x in masks)}
def cohort(browser,url,out,w,h,dpr,reduced,software,mobile):
    ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference",has_touch=mobile)
    page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    # Same origin user preference setup, no production persistence touched.
    page.add_init_script("localStorage.setItem('personalRealm.loungeTvPower','off')")
    page.goto(url+("&softwareCorrectness=1" if software else ""));wait(page,"__wii.ready")
    results=[];results.append(capture(page,out,"initial-off"));assert page.evaluate("()=>__wii.evidence().state.media.power")=="off"
    # Actual trusted pointer/console action; no JS activation injection.
    if not reduced:page.evaluate("()=>__wii.watchPhases()")
    click(page,"console",mobile)
    if not reduced:
        wait(page,"__wii.phaseFrames().length===5",timeout=15000)
        captured=page.evaluate("()=>__wii.takePhaseFrames()")
        assert [x[0] for x in captured]==["approach","insert","return","boot","bowling"]
        for phase,q in captured:results.append(capture(page,out,phase,q))
        wait(page,"__wii.evidence().labels.length===7",timeout=40000)
        results.append(capture(page,out,"last-original-outcome"))
    else:
        wait(page,"__wii.evidence().state.wii?.playing===true");results.append(capture(page,out,"reduced-seated"))
    p=page.evaluate("()=>__wii.evidence()");assert p["state"]["wiiWake"]==1 and p["state"]["media"]["power"]=="on"
    assert page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
    park=page.evaluate("()=>__wii.parkRaw()");assert park["after"]["targetCount"]==0
    results.append(capture(page,out,"raw-restore"))
    x,y=target(page,"leave")
    if mobile:page.touchscreen.tap(x,y)
    else:page.mouse.move(x,y)
    wait(page,"__wii.evidence().state.wii===null && __wii.evidence().state.petPose===null");results.append(capture(page,out,"exit"));assert results[-1]["backend"]["targetCount"]==1
    click(page,"tv",mobile);wait(page,"__wii.evidence().state.media.power==='off'");results.append(capture(page,out,"power-off"));assert page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
    click(page,"tv",mobile);wait(page,"__wii.evidence().state.media.power==='on'");results.append(capture(page,out,"power-on"));assert page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="on"
    last=page.evaluate("()=>__wii.evidence()");assert last["runtime"]["hitActions"]==3 and not errors
    other=ctx.new_page();other.bring_to_front();other.goto("about:blank");time.sleep(.3)
    hidden=page.evaluate("()=>({visibility:document.visibilityState,backend:__wii.evidence().backend.projectedTargets})")
    if hidden["visibility"]=="hidden":assert hidden["backend"]["targetCount"]==0
    page.bring_to_front();other.close();wait(page,"__wii.evidence().backend.projectedTargets.targetCount===1");results.append(capture(page,out,"return-tab"))
    ctx.close();return {"scope":last["runtime"],"witness":last["witness"],"behaviorPass":True,"strictVisualPass":all(x["refShapeStrict"] for x in results),"captures":results,"hidden":hidden,"actualVisibilityVerified":hidden["visibility"]=="hidden","labels":last["labels"],"phases":last["phases"],"errors":errors,"performanceMeasured":False}
def main():
    p=argparse.ArgumentParser();p.add_argument("--stage",required=True,type=Path);p.add_argument("--out",required=True,type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(SimpleHTTPRequestHandler,directory=str(a.stage.resolve())))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    a.url=f"http://127.0.0.1:{server.server_port}/test/native-projected-wii.html?wiiFixture=1&debug=1"
    summary={"fixtureOnly":True,"physicalQualification":False,"qualified":False,"cohorts":[]}
    with sync_playwright() as pw:
        # Genuine strict gate attempt, then only explicit software correctness.
        browser=pw.chromium.launch(headless=False)
        ctx=browser.new_context(viewport={"width":1600,"height":900});page=ctx.new_page();page.goto(a.url)
        try:wait(page,"__wii.ready",timeout=12000);summary["strictPreflight"]=page.evaluate("()=>__wii.evidence().witness")
        except Exception as e:summary["strictPreflight"]={"physicalCandidate":False,"hold":str(e)[:400],"error":page.evaluate("window.__WII_ERROR??null")}
        ctx.close();browser.close()
        software=not summary["strictPreflight"].get("physicalCandidate")
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"] if software else [])
        for name,w,h,dpr,reduced,mobile in [("desktop-normal",1600,900,1,False,False),("compact-normal",390,844,2,False,True),("desktop-reduced",1600,900,1,True,False),("compact-reduced",390,844,2,True,True)]:
            out=a.out/name;out.mkdir()
            try:result=cohort(browser,a.url,out,w,h,dpr,reduced,software,mobile);result["cohort"]=name;summary["cohorts"].append(result)
            except Exception as e:summary["cohorts"].append({"cohort":name,"behaviorPass":False,"strictVisualPass":False,"error":str(e),"trace":traceback.format_exc()})
            (a.out/"result.json").write_text(json.dumps(summary,indent=2))
        browser.close()
    summary["behaviorPass"]=all(x["behaviorPass"] for x in summary["cohorts"]);summary["strictVisualPass"]=all(x["strictVisualPass"] for x in summary["cohorts"]);(a.out/"result.json").write_text(json.dumps(summary,indent=2))
    server.shutdown();server.server_close()
    assert summary["behaviorPass"] and summary["strictVisualPass"],"Explicit diagnostic HOLD, see exact evidence"
if __name__=="__main__":main()

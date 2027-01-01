"""Isolated SwiftShader fixed-source CSS compositor versus tight crop. No FPS."""
import json, pathlib, subprocess, time, io
from PIL import Image
from playwright.sync_api import sync_playwright
out=pathlib.Path("_frog_original_crop");out.mkdir(exist_ok=True)
server=subprocess.Popen(["python","-m","http.server","8765","--bind","127.0.0.1"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
configs=[{"w":390,"h":844,"dpr":2,"shift":[.05,.345]},{"w":1920,"h":1080,"dpr":1,"shift":[.365,.145]}]
backgrounds=["transparent","#101829","#e9e4cc"]
times=[0,.06,.12,.35,.699999,.7,.75,.804399,.804401,1.1531249999995468,1.153126,1.2528125,1.279999,1.28]
def compare(a,b,baseline,alpha,origin,box,crop):
    a,b,baseline,alpha=[im.convert("RGBA") for im in (a,b,baseline,alpha)]
    assert a.size==b.size==baseline.size==alpha.size
    w,h=a.size
    av,bv,zv,tv=[im.tobytes() for im in (a,b,baseline,alpha)]
    changed=opaque=nonopaque=no_vector=maxdiff=outside_ref=outside_gpu=outside_crop_ref=outside_crop_gpu=0
    first=None
    def outside(x,y,q):
        if q is None:return True
        l,t,w,h=q
        return x+1<=l or y+1<=t or x>=l+w or y>=t+h
    for iy in range(h):
        for ix in range(w):
            k=(iy*w+ix)*4;x=origin[0]+ix;y=origin[1]+iy
            ar=av[k:k+4];br=bv[k:k+4];zr=zv[k:k+4]
            if outside(x,y,box):
                outside_ref+=ar!=zr;outside_gpu+=br!=zr
            if outside(x,y,crop):
                outside_crop_ref+=ar!=zr;outside_crop_gpu+=br!=zr
            if ar==br:continue
            changed+=1;dv=max(abs(i-j) for i,j in zip(ar,br));maxdiff=max(maxdiff,dv)
            aa=tv[k+3]
            if aa==255:opaque+=1
            elif aa==0:no_vector+=1
            else:nonopaque+=1
            if first is None:first={"x":x,"y":y,"ref":list(ar),"gpu":list(br),"referenceAlpha":aa}
    return dict(changed=changed,opaque=opaque,nonopaque=nonopaque,noVector=no_vector,max=maxdiff,outsideRef=outside_ref,outsideGpu=outside_gpu,outsideCropRef=outside_crop_ref,outsideCropGpu=outside_crop_gpu,first=first)
try:
    time.sleep(.5)
    reports=[];errors=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
        for idx,conf in enumerate(configs):
            page=browser.new_page(viewport={"width":conf["w"],"height":conf["h"]},device_scale_factor=conf["dpr"])
            page.on("pageerror",lambda error:errors.append(str(error)))
            page.goto("http://127.0.0.1:8765/labs/world/native-frog-original-crop-diagnostic.html")
            page.wait_for_function("window.frogCropDiagnostic !== undefined",timeout=60000)
            init=page.evaluate("c=>window.frogCropDiagnostic.init(c)",conf)
            roi=init["roi"];origin=[roi["x"]*conf["dpr"],roi["y"]*conf["dpr"]]
            def snap(mode,bg):
                page.evaluate("([m,b])=>window.frogCropDiagnostic.show(m,b)",[mode,bg])
                page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                return Image.open(io.BytesIO(page.screenshot(clip=roi,scale="device",omit_background=bg=="transparent"))).convert("RGBA")
            base={bg:snap("none",bg) for bg in backgrounds}
            frames=[];saved=set()
            for t,reduced in [(v,False) for v in times]+[(0,True)]:
                info=page.evaluate("([t,r])=>window.frogCropDiagnostic.prepare(t,r)",[t,reduced])
                pair={bg:(snap("reference",bg),snap("candidate",bg)) for bg in backgrounds}
                comparisons={}
                for bg,(ref,gpu) in pair.items():
                    q=compare(ref,gpu,base[bg],pair["transparent"][0],origin,init["device"],info["cropDevice"])
                    comparisons[bg]=q
                    if q["changed"] and bg not in saved:
                        saved.add(bg);name=f"view{idx}-"+bg.replace("#","")
                        ref.save(out/(name+"-reference.png"));gpu.save(out/(name+"-candidate.png"))
                frames.append({"source":info,"comparisons":comparisons})
            assert frames[-1]["source"]["uploads"]==frames[-2]["source"]["uploads"] and frames[-1]["source"]["draws"]==frames[-2]["source"]["draws"]
            assert frames[-1]["source"]["crop"] is None and frames[-1]["source"]["rawAlphaPixels"]==0
            reports.append({"config":conf,"initial":init,"frames":frames})
            page.evaluate("window.frogCropDiagnostic.dispose()")
            page.close()
        browser.close()
    strict=not errors and all(f["source"]["rawCropPremulChanged"]==f["source"]["rawCropAlphaChanged"]==f["source"]["outsideSource"]==f["source"]["edgeAlpha"]==f["source"]["premulViolations"]==f["source"]["rawOutside"]==0 and all(q["changed"]==q["outsideRef"]==q["outsideGpu"]==q["outsideCropRef"]==q["outsideCropGpu"]==0 for q in f["comparisons"].values()) for r in reports for f in r["frames"])
    result={"strict":strict,"softwareOnly":True,"actualBrowser":True,"worldOrInteractionQualified":False,"physicalFPS":False,"pageErrors":errors,"reports":reports}
    (out/"result.json").write_text(json.dumps(result,indent=2))
    print(json.dumps({"strict":strict,"softwareOnly":True,"reports":[{"config":r["config"],"renderer":r["initial"]["renderer"],"maxPatch":max(f["source"]["bytes"] for f in r["frames"])//4,"maxPatchBytes":max(f["source"]["bytes"] for f in r["frames"]),"rawCropPremulChanged":sum(f["source"]["rawCropPremulChanged"] for f in r["frames"]),"rawCropAlphaChanged":sum(f["source"]["rawCropAlphaChanged"] for f in r["frames"]),"rawCropPremulMax":max(f["source"]["rawCropPremulMax"] for f in r["frames"]),"outsideSource":sum(f["source"]["outsideSource"] for f in r["frames"]),"edgeAlpha":sum(f["source"]["edgeAlpha"] for f in r["frames"]),"premulViolations":sum(f["source"]["premulViolations"] for f in r["frames"]),"rawOutside":sum(f["source"]["rawOutside"] for f in r["frames"]),"comparisons":{bg:{"maxChanged":max(f["comparisons"][bg]["changed"] for f in r["frames"]),"maxDifference":max(f["comparisons"][bg]["max"] for f in r["frames"]),"outside":sum(f["comparisons"][bg]["outsideGpu"]+f["comparisons"][bg]["outsideRef"]+f["comparisons"][bg]["outsideCropGpu"]+f["comparisons"][bg]["outsideCropRef"] for f in r["frames"])} for bg in backgrounds}} for r in reports]}))
    raise SystemExit(0 if strict else 1)
except Exception as e:
    (out/"error.json").write_text(json.dumps({"error":str(e)},indent=2))
    raise
finally:
    server.terminate();server.wait()

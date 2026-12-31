#!/usr/bin/env python3
"""One static same-source diagnostic only, exact desktop/mobile backing."""
import argparse, base64, functools, hashlib, http.server, json, pathlib, threading, traceback
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

def rgb_max_diff(a,b):
    assert a.size==b.size
    channels=ImageChops.difference(a.convert("RGBA"),b.convert("RGBA")).split()
    return ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),channels[2]),channels

def metrics(a,b):
    r,c=rgb_max_diff(a,b);hist=r.histogram();alpha=c[3]
    box=r.point(lambda x:255 if x>5 else 0).getbbox()
    peak=r.getextrema()[1];ap=alpha.getextrema()[1]
    return dict(pixels=r.width*r.height,rgbPeak=peak,rgbOver2=sum(hist[3:]),rgbOver5=sum(hist[6:]),rgbOver10=sum(hist[11:]),rgbMean=sum(ImageStat.Stat(x).mean[0] for x in c[:3])/3,alphaPeak=ap,alphaChanged=sum(alpha.histogram()[1:]),bounds=None if box is None else list(box),strictPass=peak<=5 and ap==0)

def compare(path, label):
    images={k:Image.open(path/f"{k}-{label}.png").convert("RGBA") for k in ("canvas","linear","mip")}
    stats={k:metrics(images["canvas"],images[k]) for k in ("linear","mip")}
    # Choose representative high-error baseline crop before observing mip result.
    d,_=rgb_max_diff(images["canvas"],images["linear"]);w,h=d.size
    candidates=[(sum(d.crop((x,y,x+96,y+96)).histogram()[6:]),x,y) for y in range(0,h-95,48) for x in range(0,w-95,48)]
    _,x,y=max(candidates);box=(x,y,x+96,y+96)
    tile=Image.new("RGBA",(96*3*2,96*2));roi={}
    for i,k in enumerate(("canvas","linear","mip")):
        im=images[k].crop(box);tile.paste(im.resize((192,192),Image.Resampling.NEAREST),(i*192,0))
        v=im.convert("L");w,h=v.size
        dx=ImageChops.difference(v.crop((0,0,w-1,h)),v.crop((1,0,w,h)))
        dy=ImageChops.difference(v.crop((0,0,w,h-1)),v.crop((0,1,w,h)))
        roi[k]={"meanAbsAdjacentGradient":(ImageStat.Stat(dx).mean[0]+ImageStat.Stat(dy).mean[0])/2}
    tile.save(path/f"{label}-static-crop-original-linear-mip.png");roi["box"]=list(box)
    return {"metrics":stats,"roi":roi}

def main():
    p=argparse.ArgumentParser();p.add_argument("--stage",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(args.stage))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-static-mip.html?diagnostic=1"
    result={"physicalPerformanceClaim":False,"releaseQualified":False,"stageManifestSHA256":hashlib.sha256((args.stage/"frozen-art-manifest.json").read_bytes()).hexdigest(),"cases":{},"errors":[]}
    assert result["stageManifestSHA256"]=="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
    try:
      with sync_playwright() as pw:
        # Explicit software diagnostic only; not physical hardware timing.
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for name,w,h,dpr in (("desktop",1920,1080,1),("mobile",390,844,2)):
            path=args.out/name;path.mkdir();records={}
            for mode in ("canvas","linear","mip"):
                # Independent fresh page; exact CSS/DPR, one visible renderer.
                context=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
                page=context.new_page()
                try:
                    page.goto(base+f"&mode={mode}&softwareCorrectness=1",wait_until="load")
                    page.wait_for_function("window.__staticMip || window.__staticMipError",timeout=60000)
                    error=page.evaluate("window.__staticMipError??null")
                    assert not error,error
                    r=page.evaluate("window.__staticMip");records[mode]=r
                    assert r["mode"]==mode and r["view"]["width"]==w*dpr and r["view"]["height"]==h*dpr
                    assert len(r["slots"])==10 and r["slots"][0]=="sky" and r["physicalCandidate"] is not True
                    raw=base64.b64decode(page.evaluate("window.__staticMipRaw"));(path/f"{mode}-raw.png").write_bytes(raw)
                    page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                    page.screenshot(path=str(path/f"{mode}-compositor.png"),scale="device")
                    (path/f"{mode}.json").write_text(json.dumps(r,indent=2))
                except Exception as e:
                    result["errors"].append({"case":name,"mode":mode,"error":str(e),"trace":traceback.format_exc()})
                    try:page.screenshot(path=str(path/f"{mode}-failure.png"))
                    except Exception:pass
                finally:context.close()
            if len(records)==3:
                assert records["canvas"]["slots"]==records["linear"]["slots"]==records["mip"]["slots"]
                assert records["canvas"]["view"]==records["linear"]["view"]==records["mip"]["view"]
                assert records["linear"]["native"]["uploadedPixels"]==records["mip"]["native"]["uploadedPixels"]==7918924
                assert records["mip"]["native"]["allocatedPixels"]==10554271 and records["mip"]["native"]["pages"]==10
                result["cases"][name]={"records":records,"raw":compare(path,"raw"),"compositor":compare(path,"compositor")}
        browser.close()
    except Exception as e:result["errors"].append({"error":str(e),"trace":traceback.format_exc()})
    finally:server.shutdown()
    # Strict parity remains independently visible. A useful visual direction must
    # materially improve mobile and not worsen either desktop metric or alpha.
    ok=not result["errors"] and len(result["cases"])==2
    if ok:
        for label in ("raw","compositor"):
            for name in ("desktop","mobile"):
                m=result["cases"][name][label]["metrics"];a,b=m["linear"],m["mip"]
                factor=.9 if name=="mobile" else 1
                ok=ok and b["alphaPeak"]==0 and all(b[k]<=a[k]*factor for k in ("rgbOver5","rgbOver10","rgbMean"))
    result["directionCandidateOnly"]=bool(ok)
    result["strictMipPass"]=not result["errors"] and len(result["cases"])==2 and all(c[x]["metrics"]["mip"]["strictPass"] for c in result["cases"].values() for x in ("raw","compositor"))
    (args.out/"summary.json").write_text(json.dumps(result,indent=2))
    print(json.dumps({k:v for k,v in result.items() if k!="cases"},indent=2))
    # Fail strict parity even if direction candidate seems useful.
    raise SystemExit(0 if ok and result["strictMipPass"] else 1)
if __name__=="__main__":main()

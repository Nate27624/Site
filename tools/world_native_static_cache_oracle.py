"""Exact bounded original cache/source-object comparator, no release or performance claims."""
import base64, functools, hashlib, http.server, io, json, pathlib, threading, traceback, argparse
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from world_native_static_mip_correctness import metrics,rgb_max_diff
MODES=("canvas","linear","cache-image","cache-bitmap")
OLD={"canvas":"3230b5df53a097e52c687e64596da7d2ec586d2c6d3cd1936847caaba0893fa6",
     "linear":"82f8ba7dfdfebb1216a4e27bc4028ed851ddaf2309e1bcededc6a3a31ecff35e"}
VIEW={"w":390,"h":844,"width":780,"height":1688,"unit":.27827380952380953,"left":8,"top":316.8125,"skyScale":4.011883541295306,"projection":[.5565476190476191,.5565476190476191,16,633.625],"rects":[[0,0,780,1688]]}
ORDER=["sky","base-0","base-consolidated-0","pond-0","pond-1","house-consolidated-1","house-3","sofa-0","table-consolidated-2","rails-0"]
def need(x,m):
    if not x:raise AssertionError(m)
def sha(im):return hashlib.sha256(im.convert("RGBA").tobytes()).hexdigest()
def dump(path,o):path.write_text(json.dumps(o,indent=2))
def get(path):return Image.open(path).convert("RGBA")
def opaque(a,b):
    d,c=rgb_max_diff(a,b);mask=ImageChops.multiply(a.getchannel("A").point(lambda x:255 if x==255 else 0),b.getchannel("A").point(lambda x:255 if x==255 else 0))
    h=d.histogram(mask=mask);n=sum(h)
    return {"jointOpaquePixels":n,"jointOpaqueOver5":sum(h[6:]),"jointOpaqueOver10":sum(h[11:]),"jointOpaqueMeanRGB":sum(ImageStat.Stat(k,mask=mask).mean[0] for k in c[:3])/3 if n else None,
            "jointOpaquePeak":max((i for i,v in enumerate(h) if v),default=0)}
def rows100(a,b):
    d,_=rgb_max_diff(a,b);return [{"y":i,"gt5":sum(d.crop((0,i,d.width,min(i+100,d.height))).histogram()[6:])} for i in range(0,d.height,100)]
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def main():
    q=argparse.ArgumentParser();q.add_argument("--stage",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-static-cache-oracle.html?diagnostic=1&softwareCorrectness=1"
    report={"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"scope":"one static initial frame only; comparison of literal production cache vs old direct HTML and old native linear, no runtime changes or release claim","cases":{},"errors":[],"priorRawPixelSHA":OLD}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        report["chromium"]=browser.version
        for mode in MODES:
          ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2);p=ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)));folder=a.out/mode;folder.mkdir()
          try:
            p.goto(url+"&mode="+mode,wait_until="load");p.wait_for_function("window.__staticMip || window.__staticMipError",timeout=60000)
            need(not p.evaluate("window.__staticMipError??null"),p.evaluate("window.__staticMipError??null"))
            r=p.evaluate("window.__staticMip");need(r["mode"]==mode and r["view"]==VIEW and r["slots"]==ORDER and r["physicalCandidate"] is not True,"Exact same source projection and order")
            raw=base64.b64decode(p.evaluate("window.__staticMipRaw"));(folder/"raw.png").write_bytes(raw)
            r["rawPixelSHA256"]=sha(get(folder/"raw.png"));report["cases"][mode]=r;dump(folder/"record.json",r);dump(a.out/"summary.json",report)
            if mode in OLD:r["priorRawReproduced"]=r["rawPixelSHA256"]==OLD[mode]
            if mode.startswith("cache"):
                c=r["cache"];need(c["summary"]["count"]==10 and c["summary"]["pixels"]<=6_000_000 and all(x["eligible"] for x in c["rows"].values()),"Literal default cache did not admit all ten plates")
            if mode=="linear":
                n=r["native"];need("SwiftShader" in r["renderer"] and n["uploads"]==10 and n["uploadedPixels"]==7918924 and n["allocatedPixels"]==9248130 and n["frames"]==1 and n["calls"]==1,"Unchanged exact native baseline")
            p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            p.screenshot(path=str(folder/"compositor.png"),scale="device")
            r["compositorVsRaw"]=metrics(get(folder/"compositor.png"),get(folder/"raw.png"))
            r["compositorPixelSHA256"]=sha(get(folder/"compositor.png"));dump(folder/"record.json",r);dump(a.out/"summary.json",report)
            if mode!="linear":
                parts=p.evaluate("window.__capturePlateWitness()");need(set(parts)==set(ORDER),"All plate witnesses")
                r["plates"]={}
                for k in ORDER:
                    b=base64.b64decode(parts[k]["png"]);dst=folder/(k+".png");dst.write_bytes(b);im=get(dst)
                    need(im.size==tuple(parts[k]["bounds"][2:]),"Plate bound mismatch")
                    r["plates"][k]={"bounds":parts[k]["bounds"],"pixelSHA256":sha(im)}
            need(not errs,"Page errors");r["pageErrors"]=errs;dump(folder/"record.json",r);dump(a.out/"summary.json",report)
          except Exception as e:report["errors"].append({"mode":mode,"error":str(e),"trace":traceback.format_exc()});dump(a.out/"summary.json",report)
          finally:ctx.close()
        browser.close()
      cases=report["cases"]
      need(not report["errors"] and len(cases)==4 and all(x["sources"]==cases["canvas"]["sources"] for x in cases.values()),"Incomplete same-source arms")
      need(all(cases[m]["priorRawReproduced"] for m in OLD),"HOLD prior exact direct/native pixel witnesses did not reproduce; no rebaseline")
      need(all(r["compositorVsRaw"]["rgbPeak"]==0 and r["compositorVsRaw"]["alphaChanged"]==0 for r in cases.values()),"HOLD compositor differs from raw")
      comparisons={}
      for ref,cand in (("canvas","linear"),("canvas","cache-image"),("cache-image","cache-bitmap"),("cache-image","linear"),("canvas","cache-bitmap")):
        rows={}
        for frame in ("raw","compositor"):
            x=get(a.out/ref/(frame+".png"));y=get(a.out/cand/(frame+".png"))
            rows[frame]=metrics(x,y);rows[frame+"RowBins"]=rows100(x,y)
        if "linear" not in (ref,cand):
            rows["plates"]={}
            for k in ORDER:
                need(cases[ref]["plates"][k]["bounds"]==cases[cand]["plates"][k]["bounds"],"Source witness region mismatch")
                x=get(a.out/ref/(k+".png"));y=get(a.out/cand/(k+".png"))
                rows["plates"][k]={"allRGBA":metrics(x,y),**opaque(x,y)}
        comparisons[ref+"-vs-"+cand]=rows
      report["comparisons"]=comparisons;report["diagnosticComplete"]=True
      report["nativeStrictVsProduction"]=all(comparisons["cache-image-vs-linear"][f]["strictPass"] for f in ("raw","compositor"))
    except Exception as e:report["errors"].append({"error":str(e),"trace":traceback.format_exc()});report["diagnosticComplete"]=False;report["nativeStrictVsProduction"]=False
    finally:server.shutdown();server.server_close();dump(a.out/"summary.json",report)
    print(json.dumps({k:v for k,v in report.items() if k not in ("cases","comparisons")},indent=2))
    # A diagnostic completion is not a strict visual pass. Keep red if native
    # exceeds the existing exact strict threshold.
    return 0 if report.get("diagnosticComplete") and report.get("nativeStrictVsProduction") else 1
if __name__=="__main__":raise SystemExit(main())

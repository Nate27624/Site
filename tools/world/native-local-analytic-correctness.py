"""Actual synthetic local native target AA versus genuine Canvas Path2D.
Correctness-only; no old artifact, no live route and no performance claim.
"""
import argparse,base64,hashlib,http.server,json,subprocess,tempfile,traceback
from pathlib import Path
from functools import partial
from threading import Thread
from urllib.parse import urlsplit
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
PINS={'labs/world/gpu-local-target-coverage.js': 'd632866084ea408fc4cc57f795e6b5254ee44237',
 'labs/world/gpu-native-shapes.js': '6427a82366f8892d589a5e2ba2d9cac066f70de9',
 'labs/world/gpu-native-stencil-scopes.js': '37015f892f827a557ea7961d4a2c6cfbe8396394',
 'labs/world/gpu-native-target-owner.js': '7932b751412f996082ca55864ecda95cda46659e',
 'labs/world/gpu-scoped-command-pass.js': '8a87fa183235d74d68f9252c93b6e2578da2f988',
 'labs/world/native-local-analytic-fixture.js': '420b3cff534c2f0a9ce85f89f7bcdf3dd9c51384',
 'labs/world/gpu-local-analytic-coverage.js': '3da878cf9f0bbcc41e753c9190d9fac3220c9626',
 'src/app/runtime-options.js': 'f858daffc806133ab4e991cbffadfc877db718ad',
 'src/engine/render/adaptive-context.js': '5a370eb8525e6c737e1d24bb9f7e1aff28ce8711',
 'src/engine/render/canvas-context.js': 'e561997e5334791cd8d6c8662a587fbf40cb79b4',
 'src/engine/render/scene-v2/atlas-pack.js': 'b648685016c6dd7a30d813622b157d21b0589a16',
 'src/engine/render/scene-v2/gpu-backend.js': '3a0494c41de41973265ce2d26226dddf6de9ba1a',
 'src/engine/render/scene-v2/gpu-static-runs.js': '47e6e0179bffeaa91b8206879591ce997dfe9f22',
 'src/engine/render/scene-v2/gpu-world-cache-layout.js': 'ab628ad13b71971ef90a2f3e1bc7b0708166d3c9',
 'src/engine/render/scene-v2/gpu-world-cache-shader.js': '41b7170261c3a356071d970816eb78c6a974a42c',
 'src/engine/render/scene-v2/gpu-world-live-cache.js': 'fc08432d923541b2d3a1157595818b3db55c32d9',
 'src/engine/render/scene-v2/gpu-world-retention.js': '069d740fa7d50a23eee4797fc9c5ac8e2b6c3a67',
 'src/engine/render/scene-v2/retained-scene.js': 'ca3bb797095d781789daf4e23ba8ea9f1db25c95'}
BUNDLE_SHA="c34910411aa5add54c4a722af5e512a20c460cbc068148ea2b45bed451019aa5"
ENTRY="labs/world/native-local-analytic-fixture.js"
CASE_NAMES=["single","overlap","chart","nested","primitive"]
MODE_NAMES=["analytic-area","analytic-scan4"]
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def require(value,message):
    if not value:raise AssertionError(message)
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*_):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True
def compare(a,b):
    d=ImageChops.difference(a,b);r,g,bl,alpha=d.split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);allp=ImageChops.lighter(rgb,alpha)
    hist=allp.histogram();ah=alpha.histogram()
    return {"rgbPeak":rgb.getextrema()[1],"alphaPeak":alpha.getextrema()[1],"changed":sum(hist[1:]),"over5":sum(hist[6:]),"alphaOver5":sum(ah[6:]),"mean":sum(i*n for i,n in enumerate(hist))/(a.width*a.height),"pass":allp.getextrema()[1]<=5}
def run(repo,out):
    repo=Path(repo).resolve();out=Path(out).resolve();out.mkdir(parents=True,exist_ok=True)
    report={"scope":"actual synthetic Canvas/native target coverage experiment; no physical performance or release qualification","performanceMeasured":False,"releaseQualified":False,"physicalDeviceVerified":False,"pageErrors":[],"foreignRequests":[],"failures":[]}
    try:
        for p,h in PINS.items():require(blob((repo/p).read_bytes())==h,"Source blob drift "+p)
        esbuild=repo/"tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild"
        require(subprocess.check_output(["node",str(esbuild),"--version"],cwd=repo,text=True).strip()=="0.28.2","Pinned esbuild required")
        with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
            root=Path(td);bundle=root/"fixture.js";meta=out/"bundle-metafile.json"
            subprocess.run(["node",str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--outfile="+str(bundle),"--metafile="+str(meta)],cwd=repo,check=True)
            require(sha(bundle.read_bytes())==BUNDLE_SHA and set(json.loads(meta.read_bytes())["inputs"])==set(PINS),"Exact bundle or graph drift")
            (root/"index.html").write_text('<!doctype html><meta charset="utf-8"><title>Local AA correctness only</title><script type="module" src="fixture.js"></script>',encoding="utf-8")
            server=Server(("127.0.0.1",0),partial(Handler,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
            browser=None
            try:
                origin=f"http://127.0.0.1:{server.server_port}"
                browser=pw.chromium.launch(channel="chrome",headless=True,args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
                context=browser.new_context(viewport={"width":640,"height":480},device_scale_factor=1)
                def guard(route):
                    u=urlsplit(route.request.url)
                    if u.scheme in ("http","https") and u.netloc!=urlsplit(origin).netloc:report["foreignRequests"].append(route.request.url);route.abort()
                    else:route.continue_()
                context.route("**/*",guard);page=context.new_page();page.on("pageerror",lambda e:report["pageErrors"].append(str(e)))
                page.goto(origin+"/index.html?diagnostic=1",wait_until="domcontentloaded")
                page.wait_for_function("typeof window.runLocalCoverageFixture==='function'",timeout=15000,polling=100)
                data=page.evaluate("()=>window.runLocalCoverageFixture()");report["browserVersion"]=browser.version;report["result"]=data
                require([m["mode"] for m in data["results"]]==MODE_NAMES and data["dimensions"]==[64,48],"Missing actual test modes/dimensions")
                require(not report["pageErrors"] and not report["foreignRequests"],"Unexpected browser errors/requests")
            finally:
                if browser:browser.close()
                server.shutdown();server.server_close()
        for mode in data["results"]:
            folder=out/mode["mode"];folder.mkdir(exist_ok=True)
            if mode["supported"]:require([c["name"] for c in mode["cases"]]==CASE_NAMES,"Missing synthetic case")
            for c in mode["cases"]:
                actual=[]
                for k in ("referenceRGBA","nativeRGBA"):
                    raw=base64.b64decode(c.pop(k),validate=True);require(len(raw)==64*48*4,"Invalid actual readback")
                    image=Image.frombytes("RGBA",(64,48),raw);image.save(folder/(c["name"]+"-"+k+".png"));actual.append(image)
                    c[k+"SHA256"]=sha(raw)
                m=compare(*actual);require(m==c["metrics"],("Independent pixel metric drift",mode["mode"],c["name"],m,c["metrics"]))
                if not m["pass"]:ImageChops.difference(*actual).convert("RGB").point(lambda x:min(255,x*8)).save(folder/(c["name"]+"-diff.png"))
            if mode["supported"]:
                require(mode["after"]["builds"]==5 and mode["after"]["reuses"]==5 and mode["after"]["allocations"]==1 and mode["after"]["cpuPixelUploads"]==mode["after"]["cpuReadbacks"]==0,"Unexpected local build/resolve counts")
                require(mode["parked"]["targetCount"]==mode["parked"]["residentPixels"]==0,"Parked target not released")
                if mode["coverage"]:
                    require(mode["after"]["aaAllocations"]==1 and mode["after"]["aaResolves"]==5 and mode["parked"]["aaResidentBytes"]==0,"AA resolve/park counts invalid")
        # A diagnostic-only 8x or default mode may be useful control, never
        # an eligible opt-in production candidate. Passing synthetic cases is
        # still only a prerequisite for actual monitor/other actor parity.
        qualified=[m["mode"] for m in data["results"] if m["supported"] and len(m["cases"])==5 and all(c["metrics"]["pass"] for c in m["cases"])]
        require(qualified==data["qualifiedModes"],"Synthetic qualification mismatch")
        report["eligibleSyntheticModes"]=[m for m in qualified if m in ("analytic-area","analytic-scan4")]
    except Exception as e:
        report["failures"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf-8")
    report["syntheticPrerequisitePass"]=not report["failures"] and bool(report.get("eligibleSyntheticModes"))
    (out/"summary.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    return 0 if report["syntheticPrerequisitePass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo");p.add_argument("out")
    a=p.parse_args();raise SystemExit(run(a.repo,a.out))

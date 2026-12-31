"""Actual browser native asset decode/upload parity, diagnostic only (no timing)."""
import argparse,base64,hashlib,http.server,json,os,shutil,subprocess,sys,tempfile,time,traceback
from pathlib import Path
from functools import partial
from threading import Thread
from urllib.parse import urlsplit
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
PARENT="db4b092a6c981e3df1b5d41a541efbf2fed45857"
MANIFEST="labs/world/art/frozen-c75/full-world-manifest.json"
MANIFEST_SHA="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-asset-decode-fixture.js"
BUNDLE_SHA="85347f8477a9ad276e364d3ea024426dd5bc4c553f668fee0598a9ea18b73ed8"
PINS={'labs/world/depth-occlusion.js': 'ed339b0929460f16fdc7dd2d2b7435d9dc855ad7',
 'labs/world/gpu-command-stream.js': '69f12404dc14c17ab26f2ee8d55305f34b1d528b',
 'labs/world/gpu-depth-groups.js': '0031123def87009804ded7797d9503deb8806096',
 'labs/world/gpu-native-shapes.js': 'a71c473b4ecc2a88bf7621c5dd260dbe1df0a638',
 'labs/world/gpu-native-stencil-scopes.js': '37015f892f827a557ea7961d4a2c6cfbe8396394',
 'labs/world/gpu-packed-backend.js': '67313862938ee4b3893909bb4527bdf33c37b8d2',
 'labs/world/gpu-scoped-command-pass.js': '95f00c9c6642674bc3ef19869d9b5ec03de7e711',
 'labs/world/gpu-textured-mesh.js': '60852e0dbb0842f130d8f471324c5f70a11dc00e',
 'labs/world/kitchen-actors.js': 'f29ff2c53b93b79342ecf49c0273f1982aac1939',
 'labs/world/kitchen-gpu-scene.js': '9dd5ad3041907257078ea577fa68ea787d11bcba',
 'labs/world/lounge-cat.js': 'f4d7601174ab370ad2692db66a851a102efad722',
 'labs/world/native-asset-contract.js': '3397fef6f23086f472127424aae5a6e78d963a8a',
 'labs/world/native-asset-decode-fixture.js': '0add865bad9cdc3fa015e9ae9e643b78ef50b2c9',
 'labs/world/native-asset-registry.js': 'b8b664bae1370814b983bf912dd1b92a239745e6',
 'labs/world/native-gpu-slice.js': '62e160880998028899b283a8f84a0a4f1ef64a93',
 'labs/world/painter-slots.js': 'e5547e617d4dbb8d65821251a834addc98c7b00f',
 'labs/world/player-atlas.js': '392a311d66b33399f0b8e9ae18e06c517c2181f5',
 'labs/world/player-drive.js': '98c0a55f492f20acd5b3f972d8fc4734eb918acd',
 'labs/world/sprite-hit.js': '92b5f0b51de88a9f97a04a9f989ef339081fcc85',
 'labs/world/stool-atlas.js': '19a9738a2e5b88c732dacf00c13cdd80cf4d6d9e',
 'labs/world/trimmed-atlas.js': 'c1996e15afa84cf4f58c972833eba118da732d1b',
 'labs/world/wii-motion.js': 'd3367d84b5e9b71534252d808393c712301a9fd1',
 'src/app/runtime-options.js': 'f858daffc806133ab4e991cbffadfc877db718ad',
 'src/engine/core/scene-space.js': '4a06e84e9e9069fff3ac9bff79e70262dbc65ebf',
 'src/engine/render/adaptive-context.js': '5a370eb8525e6c737e1d24bb9f7e1aff28ce8711',
 'src/engine/render/canvas-context.js': 'e561997e5334791cd8d6c8662a587fbf40cb79b4',
 'src/engine/render/scene-v2/atlas-pack.js': 'b648685016c6dd7a30d813622b157d21b0589a16',
 'src/engine/render/scene-v2/direct-composite.js': 'cb82983e361c38ac018920a19775b8f907508593',
 'src/engine/render/scene-v2/gpu-backend.js': '3a0494c41de41973265ce2d26226dddf6de9ba1a',
 'src/engine/render/scene-v2/gpu-static-runs.js': '47e6e0179bffeaa91b8206879591ce997dfe9f22',
 'src/engine/render/scene-v2/gpu-world-cache-layout.js': 'ab628ad13b71971ef90a2f3e1bc7b0708166d3c9',
 'src/engine/render/scene-v2/gpu-world-cache-shader.js': '41b7170261c3a356071d970816eb78c6a974a42c',
 'src/engine/render/scene-v2/gpu-world-live-cache.js': 'fc08432d923541b2d3a1157595818b3db55c32d9',
 'src/engine/render/scene-v2/gpu-world-retention.js': '069d740fa7d50a23eee4797fc9c5ac8e2b6c3a67',
 'src/engine/render/scene-v2/retained-scene.js': 'ca3bb797095d781789daf4e23ba8ea9f1db25c95',
 'src/engine/scene/contact-query.js': 'c2bffaa4de46e245317a528093d31626fdc7bee2',
 'src/engine/scene/placement-data.js': 'e3c50ec26654f0bd31b4296355c26902c6749d3e',
 'src/engine/scene/scene-layout-model.js': '8428d777c502192c6069987ebce90bcd44e7c4c8',
 'src/player/effects/trails.js': 'ca6d1847eafee58d2620834695f8234b3835d769',
 'src/player/interactions/seats.js': 'ccd44a26a6ce5b0d77077745810836badf45616c',
 'src/player/motion/facing.js': '2898161a5bcdee6ca1e97b769da2182ae7ada3da',
 'src/rooms/exterior/windmill-motion.js': '8380a245208e4a894f6f1730811088ad2cee813d',
 'src/rooms/kitchen/bistro-art-data.js': 'b8bae6d8f44a63dd5e8b2f8bc90a28b1846d5e7a'}
KEYS=["sky","house-3","sofa-0","kitchen-pan-0","playerCompact"]
SIZES={"sky":[1344,756],"house-3":[956,650],"sofa-0":[534,200],"kitchen-pan-0":[45,66],"playerCompact":[1536,715]}
ASSETS={"sky":"assets/layered/sky.webp","house-3":"test/house-3.webp","sofa-0":"test/sofa-0.webp","kitchen-pan-0":"test/pan-0.png","playerCompact":"test/player-compact.webp"}
FRAMES=[0,6,12,24,42,60,78,90]
SHA=lambda b:hashlib.sha256(b).hexdigest()
BLOB=lambda b:hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def require(v,m):
    if not v:raise AssertionError(m)
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".mjs":"text/javascript"}
    def log_message(self,*_):pass
class Server(http.server.ThreadingHTTPServer):
    request_queue_size=128;daemon_threads=True
def prepare(repo,root,out):
    for path,h in PINS.items():
        p=repo/path;require(not p.is_symlink() and BLOB(p.read_bytes())==h,"Source drift "+path)
    tool=repo/"tools/native-pixi-kitchen/node_modules/esbuild/bin/esbuild"
    require(subprocess.check_output(["node",str(tool),"--version"],cwd=repo,text=True).strip()=="0.28.2","Unpinned esbuild")
    require(SHA((repo/MANIFEST).read_bytes())==MANIFEST_SHA,"Manifest drift")
    # Exact full-world materializer from checkout only. No archived art input.
    result=subprocess.check_output([sys.executable,"-u",str(repo/"tools/world/materialize-frozen-art.py"),str(repo),str(root/"art"),"--verify-consumer"],cwd=repo,text=True)
    (out/"art-provenance.json").write_text(result,encoding="utf-8")
    (root/"art/native-manifest.json").write_bytes((repo/MANIFEST).read_bytes())
    manifest=json.loads((repo/MANIFEST).read_bytes());rows={r["destination"]:r for r in manifest["files"]}
    for k,path in ASSETS.items():
        row=rows[path];require(row["dimensions"]==SIZES[k] and SHA((root/"art"/path).read_bytes())==row["sha256"],"Exact selected texture drift "+k)
    fixture=root/"fixture";fixture.mkdir();dest=fixture/"fixture.js";meta=out/"bundle-metafile.json"
    subprocess.run(["node",str(tool),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--outfile="+str(dest),"--metafile="+str(meta)],cwd=repo,check=True)
    require(SHA(dest.read_bytes())==BUNDLE_SHA and set(json.loads(meta.read_bytes())["inputs"])==set(PINS),"Bundle/graph drift")
    (fixture/"index.html").write_text('<!doctype html><meta charset="utf-8"><title>Native asset correctness only</title><canvas width="255" height="273"></canvas><script type="module" src="fixture.js"></script>',encoding="utf-8")
def chrome_path():
    override=os.environ.get("REALM_CHROME_PATH")
    if override:return Path(override)
    choices=[]
    if sys.platform=="win32":
        for env in ("PROGRAMFILES","PROGRAMFILES(X86)","LOCALAPPDATA"):
            if os.environ.get(env):choices.append(Path(os.environ[env])/"Google/Chrome/Application/chrome.exe")
    elif sys.platform=="darwin":choices.append(Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
    else:choices.extend(Path(x) for x in ("/usr/bin/google-chrome","/usr/bin/chromium"))
    return next((x for x in choices if x.is_file()),None)
def wait_port(profile,process):
    end=time.monotonic()+30
    while time.monotonic()<end:
        require(process.poll() is None,"Native Chrome exited")
        p=profile/"DevToolsActivePort"
        if p.is_file():
            rows=p.read_text().splitlines()
            if len(rows)>=2 and rows[0].isdigit():return int(rows[0])
        time.sleep(.1)
    raise RuntimeError("Native Chrome did not expose CDP")
def compare(a,b):
    require(a.size==b.size,"Pixel dimensions changed")
    d=ImageChops.difference(a,b);r,g,bl,al=d.split()
    rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);hist=rgb.histogram()
    peak=rgb.getextrema()[1];alpha=al.getextrema()[1]
    row={"dimensions":list(a.size),"rgbPeak":peak,"rgbChanged":sum(hist[1:]),"rgbOver2":sum(hist[3:]),"rgbOver5":sum(hist[6:]),"alphaPeak":alpha,"alphaChanged":sum(al.histogram()[1:]),"pass":peak<=2 and alpha==0}
    return row,d
def capture(page,kind,key):
    v=page.evaluate("([kind,key])=>window.__registryFixture.capture(kind,key)",[kind,key]);w,h=v["w"],v["h"]
    data=base64.b64decode(v["base64"],validate=True);require(len(data)==w*h*4,"Short pixel capture")
    image=Image.frombytes("RGBA",(w,h),data)
    return image,SHA(data)
def run_arm(page,mode,folder):
    folder.mkdir();r=page.evaluate("mode=>window.__registryFixture.run(mode)",mode)
    require(r["mode"]==mode and r["dimensions"]==SIZES and r["aliases"]==ASSETS,"Unexpected exact texture witness")
    require(r["registry"]["decoded"]==len(KEYS) and r["registry"]["uploaded"] and not r["registry"]["fullWorld"],"Registry load witness")
    raw=r["raw"];require(raw["uploads"]==len(KEYS) and raw["uploadedPixels"]==sum(w*h for w,h in SIZES.values()) and raw["frames"]==len(FRAMES),"Raw upload/presentation counts")
    require(r["boot"]=={"factory":1,"contexts":1,"uploadsObserved":len(KEYS),"readbacks":len(KEYS),"draws":len(FRAMES),"decodedReads":len(KEYS)},"Actual fixture counts")
    require([x["frame"] for x in r["states"]]==FRAMES,"Missing sampled authored states")
    hashes={}
    for kind,items in [("straight",KEYS),("texture",KEYS),("composite",FRAMES)]:
        for key in items:
            image,h=capture(page,kind,key);name=f"{kind}-{key}";hashes[name]=h
            require(image.size==tuple([255,273] if kind=="composite" else SIZES[key]),"Capture size "+name)
            if kind=="composite":require(image.getchannel("A").getextrema()==(255,255) and image.convert("RGB").getcolors(maxcolors=256) is None,"Blank/nonopaque composite")
            image.save(folder/(name+".png"))
    r["pixelSHA"]=hashes;(folder/"arm.json").write_text(json.dumps(r,indent=2)+"\n",encoding="utf-8");return r
def run(repo,out):
    repo=Path(repo).resolve();out=Path(out).resolve();out.mkdir(parents=True,exist_ok=True)
    report={"scope":"selected exact c75 asset decode and packed GPU texture/composite correctness; diagnostic only","parent":PARENT,"gate":{"maxRGB":2,"alphaExact":True},"releaseGatePass":False,"performanceMeasured":False,"physicalDeviceVerified":False,"pageErrors":[],"foreignRequests":[],"failures":[]}
    try:
        with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
            root=Path(td);prepare(repo,root,out)
            # Serve only prepared fixture+canonical art; Chrome profile outside served root.
            with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile_dir:
                profile=Path(profile_dir);chrome=chrome_path();require(chrome and chrome.is_file(),"Native Chrome missing")
                server=Server(("127.0.0.1",0),partial(Handler,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
                process=None;browser=None
                try:
                    origin=f"http://127.0.0.1:{server.server_port}";url=origin+"/fixture/index.html?diagnostic=1"
                    process=subprocess.Popen([str(chrome),"--no-first-run","--no-default-browser-check","--disable-search-engine-choice-screen","--remote-debugging-port=0","--user-data-dir="+str(profile),"--window-size=900,869","about:blank"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                    browser=pw.chromium.connect_over_cdp(f"http://127.0.0.1:{wait_port(profile,process)}")
                    context=browser.contexts[0];cdp=browser.new_browser_cdp_session()
                    art_requests=[]
                    def guard(route):
                        u=urlsplit(route.request.url)
                        if u.scheme in ("http","https") and u.netloc!=urlsplit(origin).netloc:report["foreignRequests"].append(route.request.url);route.abort()
                        else:route.continue_()
                    context.route("**/*",guard)
                    context.on("request",lambda r:art_requests.append(r.url) if r.url.startswith(origin+"/art/") else None)
                    context.on("page",lambda p:p.on("pageerror",lambda e:report["pageErrors"].append(str(e))))
                    # Genuine native target lifecycle. No emulated visibility/focus.
                    def target(background=False):
                        with context.expect_page(timeout=20000) as new:
                            t=cdp.send("Target.createTarget",{"url":"about:blank","background":background})["targetId"]
                        p=new.value
                        if not background:cdp.send("Target.activateTarget",{"targetId":t})
                        p.goto(url,wait_until="domcontentloaded")
                        p.wait_for_function("!!window.__registryFixture",timeout=15000,polling=100)
                        return p,t
                    def visible(p,want=True):p.wait_for_function("v=>document.hidden===!v",arg=want,timeout=10000,polling=100)
                    try:
                        cover,cover_id=target();visible(cover);p,pid=target(True)
                        cdp.send("Target.activateTarget",{"targetId":cover_id});visible(p,False)
                        old=len(art_requests);cold=p.evaluate("()=>window.__registryFixture.hiddenInitial()")
                        require(cold["hidden"] and cold["fetches"]==cold["decodes"]==0 and not any(cold["boot"].values()) and len(art_requests)==old,"Actual hidden cold probe did work")
                        p.close()
                        mid,mid_id=target();visible(mid);old=len(art_requests)
                        mid.evaluate("()=>window.__registryFixture.beginMidFetch()")
                        mid.wait_for_function("window.__registryFixture.hiddenStatus()?.held===true",polling=100,timeout=15000)
                        cdp.send("Target.activateTarget",{"targetId":cover_id});visible(mid,False)
                        during=mid.evaluate("()=>window.__registryFixture.releaseMidFetch()")
                        require(during["hidden"] and during["fetches"]==during["aborts"]==1 and during["decodes"]==0 and not any(during["boot"].values()) and during["result"]!="UNEXPECTED SUCCESS" and len(art_requests)==old+1,"Actual hidden in-flight registry gate")
                        report["hiddenLifecycle"]={"cold":cold,"midFetch":during,"pass":True}
                        mid.close();cover.close()
                    except Exception as e:
                        # Preserve independent actual pixel data even if native
                        # focus/visibility cannot be established. Overall red.
                        observed=[]
                        for pp in context.pages:
                            try:observed.append(pp.evaluate("()=>({hidden:document.hidden,visibility:document.visibilityState,boot:window.__registryFixture?.boot??null,mid:window.__registryFixture?.hiddenStatus()??null})"))
                            except Exception:pass
                        report["hiddenLifecycle"]={"pass":False,"error":repr(e),"observed":observed}
                        report["failures"].append("Native visibility probe: "+repr(e))
                    arms={}
                    for mode in ("html","bitmap"):
                        p,pid=target();visible(p);before=len(art_requests)
                        arms[mode]=run_arm(p,mode,out/mode)
                        fetched=art_requests[before:]
                        require(len(fetched)==11 and all(any(u.endswith(path) for u in fetched) for path in ASSETS.values()),"Unexpected registry art requests")
                        arms[mode]["artRequests"]=fetched;p.close()
                    require(arms["html"]["states"]==arms["bitmap"]["states"],"Authored source states/quad difference")
                    report["arms"]={m:{k:v for k,v in a.items() if k!="states"} for m,a in arms.items()}
                    report["stateCommandsEqual"]=True;report["comparisons"]=[]
                    for kind,items in [("straight",KEYS),("texture",KEYS),("composite",FRAMES)]:
                        for key in items:
                            name=f"{kind}-{key}";images=[]
                            for mode in ("html","bitmap"):
                                with Image.open(out/mode/(name+".png")) as im:images.append(im.convert("RGBA"))
                            row,d=compare(*images);hist=images[0].getchannel("A").histogram();row.update({"kind":kind,"key":key,"transparentPixels":hist[0],"opaquePixels":hist[255],"partialAlphaPixels":sum(hist[1:255])});report["comparisons"].append(row)
                            if not row["pass"]:
                                report["failures"].append(f"{name}: RGB{row['rgbPeak']} alpha{row['alphaPeak']}")
                                d.convert("RGB").point(lambda x:min(x*16,255)).save(out/(name+"-diff.png"))
                    require(not report["pageErrors"] and not report["foreignRequests"],"Page errors or foreign requests")
                finally:
                    if browser:
                        try:browser.new_browser_cdp_session().send("Browser.close")
                        except Exception:pass
                    if process and process.poll() is None:
                        try:process.wait(timeout=5)
                        except subprocess.TimeoutExpired:process.kill();process.wait()
                    server.shutdown();server.server_close()
    except Exception as e:
        report["failures"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf-8")
    report["actualDecodeCorrectnessPass"]=not report["failures"] and report.get("stateCommandsEqual") is True and report.get("hiddenLifecycle",{}).get("pass") is True and len(report.get("comparisons",[]))==18
    (out/"summary.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    return 0 if report["actualDecodeCorrectnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo");p.add_argument("out")
    a=p.parse_args();raise SystemExit(run(a.repo,a.out))

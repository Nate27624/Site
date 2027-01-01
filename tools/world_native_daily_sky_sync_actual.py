"""Exact G5 reproduction and latest normal cursor continuity fixture.
Software correctness only: generated entries replace the hardware preflight,
add observation/controlled loss ports, and keep actual runtime/CSS/source intact.
"""
import functools, hashlib, http.server, json, pathlib, shutil, struct, subprocess, threading, time, traceback
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
P=pathlib.Path
G5="150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34"
BASE="150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
GLYPHS="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
CHANGES={"labs/world/native-typed-gesture-gpu-owner.js","tests/native-shared-actor-transaction-fault-source.mjs","labs/world/native-multi-region.js","labs/world/native-shared-player-room.js","labs/world/native-ui-runtime-port.js","labs/world/native-ui-bridge.js","labs/world/native-daily-dive.js","labs/world/native-packed-sky-normal-entry.js","labs/world/native-packed-sky-normal.html","tools/world_native_cursor_continuity_actual.py",".github/workflows/native-cursor-continuity-actual.yml"}
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def call(repo,*args):return subprocess.check_output(args,cwd=repo,text=True).strip()
def git(repo,*args):return call(repo,"git",*args)
def inv(root):return {f.relative_to(root).as_posix():sha(f.read_bytes()) for f in sorted(root.rglob("*")) if f.is_file()}
def exact_replace(s,old,new):
    need(s.count(old)==1,"Expected unique test port "+old[:80]);return s.replace(old,new)
SOFTWARE="""function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname))throw Error("Loopback software correctness only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
 if(!renderer||!/SwiftShader/i.test(renderer))throw Error("Explicit software witness only");
 window.__CURSOR_GL=gl;
 const counts={queries:0,totalMs:0,maxMs:0,errors:0,draws:0,injected:0},originalError=gl.getError.bind(gl),draw=gl.drawArrays.bind(gl),activate=gl.activeTexture.bind(gl);
 let fault=null,seen=false,restore=0,currentProgram=null;
 const skyShaders=new WeakSet(),skyPrograms=new WeakSet(),source=gl.shaderSource.bind(gl),attach=gl.attachShader.bind(gl),use=gl.useProgram.bind(gl);
 gl.shaderSource=function(shader,code){if(code.includes("uLumaClamp")&&code.includes("uChromaClamp"))skyShaders.add(shader);source(shader,code);};
 gl.attachShader=function(program,shader){if(skyShaders.has(shader))skyPrograms.add(program);attach(program,shader);};
 gl.useProgram=function(program){use(program);currentProgram=program;};
 gl.getError=function(){const a=performance.now(),r=originalError(),ms=performance.now()-a;counts.queries++;counts.totalMs+=ms;counts.maxMs=Math.max(counts.maxMs,ms);if(r!==gl.NO_ERROR)counts.errors++;return r;};
 gl.drawArrays=function(mode,first,count){draw(mode,first,count);if(mode===gl.TRIANGLES&&count===3&&skyPrograms.has(currentProgram)){counts.draws++;if(fault){seen=true;restore=0;if(fault==="draw"){gl.enable(-1);counts.injected++;fault=null;}}}};
 gl.activeTexture=function(unit){activate(unit);if(fault==="restore"&&seen&&++restore===2){gl.enable(-1);counts.injected++;fault=null;}};
 window.__SYNC_COUNTS=()=>({...counts});window.__SYNC_FAULT=mode=>{fault=mode;seen=false;restore=0;};
 witness={physicalCandidate:false,correctnessOnly:true,renderer};
 return {ok:true,gl,renderer};
}
"""
def stage_arm(repo,out,esbuild,latest):
    out.mkdir();a=json.loads((repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes())
    b=(repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes();need(sha(b)==MANIFEST and len(a["files"])==83,"Exact canonical art")
    for row in a["files"]:
        data=(repo/row["source"]).read_bytes();need(sha(data)==row["sha256"] and len(data)==row["bytes"] and blob(data)==row["gitBlob"],"Canonical asset "+row["destination"])
        dest=out/row["destination"];dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    (out/"frozen-art-manifest.json").write_bytes(b)
    glyph=repo/"labs/world/art/native-mailbox-glyphs";raw=(glyph/"manifest.json").read_bytes();need(sha(raw)==GLYPHS,"Exact glyph manifest")
    target=out/"test/mail-glyphs";target.mkdir();(target/"manifest.json").write_bytes(raw)
    for k,row in json.loads(raw)["glyphs"].items():
        data=(glyph/(k+".png")).read_bytes();need(sha(data)==row["sha256"] and len(data)==row["bytes"],"Exact glyph "+k);(target/(k+".png")).write_bytes(data)
    entry=repo/("labs/world/native-packed-sky-normal-entry.js" if latest else "labs/world/native-stroke-batch-physical-entry.js")
    html=repo/("labs/world/native-packed-sky-normal.html" if latest else "labs/world/native-stroke-batch-physical.html")
    original=entry.read_text();need(blob(entry.read_bytes())==git(repo,"rev-parse","HEAD:"+entry.relative_to(repo).as_posix()),"Pinned normal entry")
    if latest:
        need(original.count('qp.get(')==1 and 'failIfMajorPerformanceCaveat:true' in original,'Exact normal guard')
        planes=decode_planes((out/"assets/layered/sky.webp").read_bytes(),b);rawSky=pack_planes(planes);need(len(rawSky)==4064256 and sha(rawSky)==PACK_SHA,"Pinned RAW")
        sidecar=rowdelta_sidecar(planes);need(len(sidecar)==595474 and sha(sidecar)==SIDECAR_SHA,"Exact sidecar");q=out/"test/private/packed-yuv-sky-rowdelta.zlib";q.parent.mkdir(exist_ok=True);q.write_bytes(sidecar)
        # Untouched normal route also built to verify rejection on software.
        subprocess.run([str(esbuild),str(entry),"--bundle","--format=esm","--platform=browser","--target=es2022",f"--outfile={out/'test/native-packed-sky-normal-entry.js'}"],cwd=repo,check=True)
        (out/"test/native-packed-sky-normal.html").write_bytes(html.read_bytes())
    i=original.index("function identity(){");j=original.index("function terminal(" if latest else "const preflightLifetime",i)
    diagnostic=original[:i]+SOFTWARE+original[j:]
    diagnostic=exact_replace(diagnostic,"window.__NATIVE_READY=true;","window.__DAILY_WITNESS=()=>({runtime:runtime.snapshot(),renderer:witness,error:window.__NATIVE_ERROR??null,sync:window.__SYNC_COUNTS()});window.__NATIVE_READY=true;")
    # Generated only in CI checkout, never committed to normal source.
    temp=entry.parent/".cursor-software-fixture.js";need(not temp.exists(),"Fresh generated fixture");temp.write_text(diagnostic)
    meta=out.parent/(out.name+"-meta.json")
    try:
        subprocess.run([str(esbuild),str(temp),"--bundle","--format=esm","--platform=browser","--target=es2022",f"--metafile={meta}",f"--outfile={out/'test/cursor.js'}"],cwd=repo,check=True)
        graph=json.loads(meta.read_bytes())["inputs"]
        for path in graph:
            q=repo/path
            if q.resolve()==temp.resolve():continue
            need(q.is_file() and not q.is_symlink() and blob(q.read_bytes())==git(repo,"rev-parse","HEAD:"+path),"Unpinned source graph "+path)
    finally:temp.unlink()
    original_html=html.read_text()
    (out/"test/cursor.html").write_text(exact_replace(original_html,"./"+entry.name,"./cursor.js"))
    return {"source":git(repo,"rev-parse","HEAD"),"tree":git(repo,"rev-parse","HEAD^{tree}"),"normalEntrySHA":sha(entry.read_bytes()),"normalHtmlSHA":sha(html.read_bytes()),"onlyTestEntryChanges":["explicit software identity","runtime snapshot observer"],"files":inv(out)}
def stage(root,old,out):
    need(git(root,"rev-parse","HEAD^")== "726286c3dbd294197102ce7dc4c9f669ec64106c" and git(old,"rev-parse","HEAD")==BASE,"Exact baseline and candidate")
    need(set(git(root,"diff","--name-only",BASE,"HEAD").splitlines())=={"labs/world/gpu-native-packed-sky-main.js","tools/world_native_daily_latency_actual.py",".github/workflows/native-daily-latency-actual.yml","tools/world_native_daily_sky_sync_actual.py",".github/workflows/native-daily-sky-sync-actual.yml"},"Exact one product file")
    esbuild=root/"node_modules/.bin/esbuild";need(call(root,str(esbuild),"--version")=="0.28.2","Pinned esbuild")
    out.mkdir();p={"g5":stage_arm(old,out/"g5",esbuild,True),"latest":stage_arm(root,out/"latest",esbuild,True),"physicalVerified":False}
    (out/"provenance.json").write_text(json.dumps(p,indent=2))

import statistics, gzip, math, base64
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
JS=r"""()=>{const sh=document.querySelector('#daily-deep-dive').shadowRoot,t=sh.querySelector('.trigger'),d=sh.querySelector('dialog'),pane=sh.querySelector('.dive-panel');
const first={};let capture=false,frames=[],events=[],last=null,stop=null,long=[];
function note(name,e){const now=performance.now();events.push({name,now,trusted:e?.isTrusted??null,stamp:e?.timeStamp??null});performance.mark('daily-'+name);}
function tick(now){if(!capture)return;frames.push(now);requestAnimationFrame(tick);}
for(const type of ['pointerenter','pointermove'])t.addEventListener(type,e=>{if(type==='pointerenter'){note('hover',e);if(!capture){capture=true;frames=[];requestAnimationFrame(tick)}}},true);
d.addEventListener('animationstart',e=>{if(e.target===pane&&e.animationName==='resurface'){note('crest-start',e);const anim=d.getAnimations({subtree:true});first.animationCount=anim.length;first.sprayNodes=d.querySelector('.scene-spray').children.length;first.panelRect={w:pane.offsetWidth,h:pane.offsetHeight};requestAnimationFrame(()=>note('first-raf'));}},true);
d.addEventListener('animationend',e=>{if(e.target===pane&&e.animationName==='resurface')note('crest-end',e)},true);
pane.addEventListener('transitionrun',e=>{if(e.propertyName==='opacity')note('recede-start',e)});
pane.addEventListener('transitionend',e=>{if(e.propertyName==='opacity')note('recede-end',e)});
d.addEventListener('close',()=>note('close'));
new MutationObserver(()=>{note(d.open?'show-attribute':'close-attribute')}).observe(d,{attributes:true,attributeFilter:['open']});
new PerformanceObserver(list=>{for(const e of list.getEntries())long.push({start:e.startTime,duration:e.duration})}).observe({type:'longtask',buffered:false});
window.__D_LATENCY={get(){return {frames,events,first,long,now:performance.now(),state:window.__DAILY_WITNESS(),open:d.open,settled:d.classList.contains('settled'),spray:d.querySelector('.scene-spray').children.length}},finish(){capture=false},reset(){capture=false;frames=[];events=[];long=[];}}}"""
def quantile(ar,q):
    return sorted(ar)[min(len(ar)-1,math.ceil(q*len(ar))-1)] if ar else None
def summarize(trace):
    ev=trace.get("traceEvents",[]);marks={a["name"]:a["ts"] for a in ev if a.get("name","").startswith("daily-") and "ts" in a}
    relevant={};start=marks.get("daily-hover");end=marks.get("daily-crest-end")
    if start is not None and end is not None:
        for e in ev:
            if e.get("ph")!="X" or not start<=e.get("ts",0)<=end or "dur" not in e:continue
            name=e["name"]
            if name not in ("UpdateLayoutTree","Layout","PrePaint","Paint","RasterTask","CompositeLayers","Commit","Layerize","DrawFrame","GPUTask","FunctionCall","EventDispatch","RunTask","UpdateLayerTree","Animation","EvaluateScript"):continue
            a=relevant.setdefault(name,[]);a.append(e["dur"]/1000)
    return {"marks":marks,"events":{k:{"count":len(v),"sumMs":sum(v),"maxMs":max(v)} for k,v in relevant.items()}}
def actual(root,out):
    from playwright.sync_api import sync_playwright
    out.mkdir();p=json.loads((root/"provenance.json").read_text())
    for arm in ("g5","latest"):need(inv(root/arm)==p[arm]["files"],"Exact stage bytes "+arm)
    result={"provenance":{k:{x:y for x,y in v.items() if x!="files"} for k,v in p.items() if isinstance(v,dict)},"physicalVerified":False,"passed":False,"runs":[]}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for width,height,dpr in [(960,640,1),(1920,989,2)]:
          for arm in ("g5","latest"):
            page=browser.new_page(viewport={"width":width,"height":height},device_scale_factor=dpr,reduced_motion="no-preference")
            page.goto(origin+"/"+arm+"/test/cursor.html?profile=1",wait_until="domcontentloaded")
            page.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
            need(page.evaluate("window.__NATIVE_READY===true"),"Boot "+str(page.evaluate("window.__NATIVE_ERROR")))
            page.mouse.move(width*.48,height*.30);page.wait_for_timeout(500)
            trig=page.locator("#daily-deep-dive").locator(".trigger");box=trig.bounding_box();need(box,"Real trigger")
            tx=box["x"]+box["width"]/2;ty=box["y"]+box["height"]/2
            page.evaluate(JS)
            cdp=page.context.new_cdp_session(page)
            for attempt in ("first","warm"):
              report={"arm":arm,"size":[width,height,dpr],"attempt":attempt,"pre":page.evaluate("window.__DAILY_WITNESS()")};result["runs"].append(report);save()
              completed=[];cdp.on("Tracing.tracingComplete",lambda e:completed.append(e))
              cdp.send("Tracing.start",{"categories":"devtools.timeline,disabled-by-default-devtools.timeline.frame,blink.user_timing,cc,gpu","transferMode":"ReturnAsStream"})
              page.mouse.move(tx,ty)
              page.wait_for_function("window.__D_LATENCY.get().settled||window.__NATIVE_ERROR",timeout=15000)
              page.wait_for_timeout(1500)
              report["open"]=page.evaluate("window.__D_LATENCY.get()");save()
              need(report["open"]["open"] and report["open"]["state"]["runtime"]["status"]=="ready","Actual open failed")
              if width==960 and attempt=="first":page.screenshot(path=str(out/(arm+"-settled.png")))
              page.mouse.move(width*.80,height*.25)
              page.wait_for_function("!window.__D_LATENCY.get().open||window.__NATIVE_ERROR",timeout=10000)
              page.wait_for_timeout(350)
              report["close"]=page.evaluate("window.__D_LATENCY.get()");page.evaluate("window.__D_LATENCY.finish()")
              cdp.send("Tracing.end")
              for _ in range(100):
                if completed:break
                page.wait_for_timeout(100)
              need(completed and completed[-1].get("stream"),"Trace not completed")
              handle=completed[-1]["stream"];parts=[]
              while True:
                q=cdp.send("IO.read",{"handle":handle});parts.append(base64.b64decode(q["data"]) if q.get("base64Encoded") else q["data"].encode())
                if q.get("eof"):break
              cdp.send("IO.close",{"handle":handle});raw=b"".join(parts);tr=json.loads(raw);report["trace"]=summarize(tr)
              name=f"{arm}-{width}-{attempt}";(out/(name+".trace.json.gz")).write_bytes(gzip.compress(raw))
              ev={x["name"]:x for x in report["close"]["events"]}
              start=ev.get("hover",{}).get("now");end=ev.get("crest-end",{}).get("now")
              if start is not None and end is not None:
                frames=[x for x in report["open"]["frames"] if start<=x<=end+20];gaps=[b-a for a,b in zip(frames,frames[1:])]
                report["openGap"]={"count":len(gaps),"p50":quantile(gaps,.5),"p95":quantile(gaps,.95),"p99":quantile(gaps,.99),"worst":max(gaps,default=0)}
                report["hoverToShow"]=ev.get("show-attribute",{}).get("now",0)-start;report["hoverToCrestStart"]=ev.get("crest-start",{}).get("now",0)-start;report["hoverToNextRaf"]=ev.get("first-raf",{}).get("now",0)-start
              pre=report["pre"];post=report["open"]["state"];count=post["sync"]["draws"]-pre["sync"]["draws"];report["queriesPerSkyDraw"]=(post["sync"]["queries"]-pre["sync"]["queries"])/count if count else None;report["deltaSync"]={k:post["sync"][k]-pre["sync"][k] for k in ("queries","totalMs","draws","errors")}
              save();print(json.dumps({"queriesPerSkyDraw":report["queriesPerSkyDraw"],"deltaSync":report["deltaSync"],"arm":arm,"size":[width,height,dpr],"attempt":attempt,"hoverToShow":report.get("hoverToShow"),"hoverToCrestStart":report.get("hoverToCrestStart"),"openGap":report.get("openGap"),"trace":report["trace"],"first":report["open"]["first"]}),flush=True)
              page.evaluate("window.__D_LATENCY.reset()");page.wait_for_timeout(300)
            page.close()
        result["faults"]=[]
        for arm in ("g5","latest"):
          for mode in ("draw","restore"):
            page=browser.new_page(viewport={"width":960,"height":640})
            page.goto(origin+"/"+arm+"/test/cursor.html?profile=1",wait_until="domcontentloaded")
            page.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
            need(page.evaluate("window.__NATIVE_READY===true"),"Fault test boot")
            pre=page.evaluate("m=>{const p=window.__DAILY_WITNESS();window.__SYNC_FAULT(m);return p;}",mode)
            page.mouse.move(430,280)
            page.wait_for_function("window.__NATIVE_ERROR||window.__DAILY_WITNESS().runtime.status!=='ready'",timeout=10000)
            post=page.evaluate("window.__DAILY_WITNESS()");row={"arm":arm,"mode":mode,"beforeSubmitted":pre["runtime"]["submitted"],"afterSubmitted":post["runtime"]["submitted"],"status":post["runtime"]["status"],"error":post["error"],"sync":post["sync"]}
            result["faults"].append(row);save();print(json.dumps(row),flush=True)
            need(post["sync"]["injected"]==1 and post["sync"]["errors"]>pre["sync"]["errors"] and post["runtime"]["submitted"]==pre["runtime"]["submitted"] and "sky" in str(post["error"]).lower(),"Actual GL error not held before publication")
            page.close()
        browser.close()
      result["passed"]=True;save()
    except Exception:
      result["error"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
    import sys
    if sys.argv[1]=="stage":stage(P.cwd(),P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())
    else:actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())

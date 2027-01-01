"""Reusable exact-source, loopback-only native actual qualification harness (test-only)."""
import functools, hashlib, http.server, json, pathlib, shutil, struct, subprocess, threading, time, traceback
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
P=pathlib.Path
G5="7fa43a2ebb6924b3ff357df92d234a3cacb09049"
BASE="7828befd3f7a7a09ef71d52bc876b0c5a534ff2b"
SEAT_SOURCE="98c9ec90f6bf28e844e3f964dfa006e5f1da17c2"
BASE_TREE="418bd25e62fb04d57046991e2022e28298cb1d8b"
PRODUCT="4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
GLYPHS="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
CHANGES={"labs/world/native-typed-gesture-gpu-owner.js","tests/native-shared-actor-transaction-fault-source.mjs","labs/world/native-multi-region.js","labs/world/native-shared-player-room.js","labs/world/native-ui-runtime-port.js","labs/world/native-ui-bridge.js","labs/world/native-daily-dive.js","labs/world/native-packed-sky-regression-normal-entry.js","labs/world/native-packed-sky-regression-normal.html","tools/world_native_cursor_continuity_actual.py",".github/workflows/native-cursor-continuity-actual.yml"}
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
    entry=repo/("labs/world/native-packed-sky-regression-normal-entry.js" if latest else "labs/world/native-stroke-batch-physical-entry.js")
    html=repo/("labs/world/native-packed-sky-regression-normal.html" if latest else "labs/world/native-stroke-batch-physical.html")
    original=entry.read_text();need(blob(entry.read_bytes())==git(repo,"rev-parse","HEAD:"+entry.relative_to(repo).as_posix()),"Pinned normal entry")
    if latest:
        need(original.count('qp.get(')==1 and 'failIfMajorPerformanceCaveat:true' in original and "continuousPointerPresentation:true" in original and "includeOriginalSeatActions:true" in original and "seats-cursor-ui-tab-cohort" in original and "BUILD_COMMIT=__G6_BUILD_COMMIT__" in original,"Exact corrected source guard and build seal")
        planes=decode_planes((out/"assets/layered/sky.webp").read_bytes(),b);rawSky=pack_planes(planes);need(len(rawSky)==4064256 and sha(rawSky)==PACK_SHA,"Pinned RAW")
        sidecar=rowdelta_sidecar(planes);need(len(sidecar)==595474 and sha(sidecar)==SIDECAR_SHA,"Exact sidecar");q=out/"test/private/packed-yuv-sky-rowdelta.zlib";q.parent.mkdir(exist_ok=True);q.write_bytes(sidecar)
        # Untouched normal route also built to verify rejection on software.
        subprocess.run([str(esbuild),str(entry),"--bundle","--format=esm","--platform=browser","--target=es2022","--define:__G6_BUILD_COMMIT__="+json.dumps(BASE),"--define:__G6_BUILD_TREE__="+json.dumps(BASE_TREE),f"--outfile={out/'test/native-packed-sky-regression-normal-entry.js'}"],cwd=repo,check=True)
        (out/"test/native-packed-sky-regression-normal.html").write_bytes(html.read_bytes())
    patches=json.loads("[[\"import {MONITOR_TARGET} from \\\"./native-monitor-provider.js\\\";\",\"import {MONITOR_TARGET} from \\\"./native-monitor-provider.js\\\";\\nimport {createQualificationPort,readActualPixels,compareActualPixels} from \\\"../../tools/native-actual-qualification-port.mjs\\\";\"],[\"const canvas=document.querySelector(\\\"canvas\\\")\",\"if(![\\\"localhost\\\",\\\"127.0.0.1\\\"].includes(location.hostname)||qp.get(\\\"softwareCorrectness\\\")!==\\\"1\\\")throw Error(\\\"Loopback correctness diagnostic only\\\");\\nconst qual=createQualificationPort({source:{rendererCommit:SOURCE,seatSourceCommit:SEAT_SOURCE,buildCommit:BUILD_COMMIT,buildTree:BUILD_TREE,entryRevision:ENTRY_REVISION,worldMapSHA256:MAP,artManifestSHA256:MANIFEST}});\\nglobalThis.__QUAL_PORT=qual;globalThis.__QUAL_PIXELS=Object.freeze({read:readActualPixels,compare:compareActualPixels});\\nfor(const type of [\\\"pointermove\\\",\\\"pointerdown\\\",\\\"pointerup\\\",\\\"click\\\",\\\"webglcontextlost\\\",\\\"webglcontextrestored\\\",\\\"visibilitychange\\\"])document.addEventListener(type,qual.activity,true);\\nconst canvas=document.querySelector(\\\"canvas\\\")\"],[\" window.__NATIVE_READY=true;\",\" let lostExtension=null;\\n window.__QUAL=Object.freeze({snapshot:()=>({receipt:qual.last(),runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),host:hostPort.privateHostSnapshot(),witness,failures:qual.failures(),events:qual.events()}),mark:qual.mark,find:qual.find,replay:qual.requestReplay,replayResult:qual.readReplay,loseContext:()=>{lostExtension=canvas.getContext(\\\"webgl2\\\")?.getExtension(\\\"WEBGL_lose_context\\\");if(!lostExtension)return {available:false};lostExtension.loseContext();return {available:true};},restoreContext:()=>{if(!lostExtension)throw Error(\\\"No actual context loss requested\\\");lostExtension.restoreContext();}});\\n window.__NATIVE_READY=true;\"],[\"function identity(){\\n const gl=canvas.getContext(\\\"webgl2\\\",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});\\n let why=null,renderer=null,vendor=null;\\n if(!gl||gl.isContextLost())why=\\\"no live WebGL2 context\\\";\\n else{const ext=gl.getExtension(\\\"WEBGL_debug_renderer_info\\\");if(!ext)why=\\\"GPU identity unavailable\\\";else{\\n  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+\\\" \\\"+vendor;\\n  if(/(^|\\\\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\\\\W|$)/i.test(s))why=\\\"software or virtual renderer: \\\"+renderer;\\n  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why=\\\"unrecognized GPU: \\\"+renderer;\\n }}\\n if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why=\\\"exact ordered packed sky hardware capability unavailable\\\";}\\n if(why)throw Error(\\\"HOLD: \\\"+why);\\n witness={physicalCandidate:true,correctnessOnly:false,renderer,vendor,reason:why};return {ok:true,gl,renderer};\\n}\\n\",\"function identity(){\\n const gl=canvas.getContext(\\\"webgl2\\\",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});\\n let why=null,renderer=null,vendor=null;\\n if(!gl||gl.isContextLost())why=\\\"no live WebGL2 context\\\";\\n else{const ext=gl.getExtension(\\\"WEBGL_debug_renderer_info\\\");if(!ext)why=\\\"GPU identity unavailable\\\";else{\\n  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+\\\" \\\"+vendor;\\n  if(!/swiftshader/i.test(s))why=\\\"not the exact private software correctness renderer: \\\"+renderer;\\n }}\\n if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why=\\\"exact ordered packed sky hardware capability unavailable\\\";}\\n if(why)throw Error(\\\"HOLD: \\\"+why);\\n witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:why};return {ok:true,gl,renderer};\\n}\\n\"]]")
    diagnostic=original
    for old,new in patches:diagnostic=exact_replace(diagnostic,old,new)
    restored=diagnostic
    for old,new in reversed(patches):restored=exact_replace(restored,new,old)
    need(restored==original,"Exact entry patch reversal")
    need(git(repo,"rev-parse",BASE+":"+entry.relative_to(repo).as_posix())==blob(entry.read_bytes()),"Exact successor normal package entry")
    patches_by_file=json.loads("{\"labs/world/native-world-runtime.js\":[[\"  return true;\\n }\\n function completeAuthoritativeView\",\"  try{globalThis.__QUAL_PORT?.accept({frame,view,generation:backendGeneration,submitted,gpuFrames:backend.snapshot().frames,viewKey:viewAuthority.viewKey(view),hitActions,guarded:pendingView||status===\\\"first-frame\\\"});}catch(e){globalThis.__QUAL_PORT?.recordFailure(e);}\\n  return true;\\n }\\n function completeAuthoritativeView\"]],\"labs/world/gpu-packed-backend.js\":[[\"   if(packedSkyEnabled){if(!genDraw||commands.length>maxCommands)throw Error(\\\"Missing private packed sky generation\\\");commands=packedSkyOwner.prepare(commands,genDraw.token.plan.view);}\",\"   const qualReplay=globalThis.__QUAL_PORT?.takeReplay(),qualSkyInput=qualReplay?commands:null;\\n   if(packedSkyEnabled){if(!genDraw||commands.length>maxCommands)throw Error(\\\"Missing private packed sky generation\\\");commands=packedSkyOwner.prepare(commands,genDraw.token.plan.view);}\"],[\"   if(portalOwner&&portalSamples!==1)throw Error(\\\"Missing original portal opening painter sample\\\");\",\"   if(portalOwner&&portalSamples!==1)throw Error(\\\"Missing original portal opening painter sample\\\");\\n   if(qualReplay){\\n     // Diagnostic-only: replay the same prepared immutable graph synchronously; no second owner preparation, scene advance, or wall/input clock override.\\n     if(!packedSkyEnabled||!genDraw||rects.length!==1)throw Error(\\\"Replay capability unavailable for this exact renderer\\\");\\n     const graphBefore=JSON.stringify(renderCommands),projectionBefore=JSON.stringify(projection),first=globalThis.__QUAL_PIXELS.read(gl,canvas);\\n     packedSkyOwner.finish();packedSkyOwner.prepare(qualSkyInput,genDraw.token.plan.view);portalSamples=0;\\n     const replay=renderCommands.some(c=>c.kind===\\\"avatar-depth\\\")?renderDepth(renderCommands,projection,rects):{count:renderCommands.length,runs:drawMainFlat(renderCommands,projection,rects,true)};\\n     if(portalOwner&&portalSamples!==1||graphBefore!==JSON.stringify(renderCommands)||projectionBefore!==JSON.stringify(projection)||replay.count!==result.count)throw Error(\\\"Same accepted prepared graph changed during replay\\\");\\n     const second=globalThis.__QUAL_PIXELS.read(gl,canvas);globalThis.__QUAL_PORT.replayDone({after:qualReplay.after,mode:\\\"same prepared graph/control-control raw GPU\\\",commands:renderCommands.length,graphBytes:graphBefore.length,pixels:globalThis.__QUAL_PIXELS.compare(first,second),normalTimingEligible:false});\\n   }\"]]}")
    temp=entry.parent/".qualification-software-fixture.js";need(not temp.exists(),"Fresh generated fixture");temp.write_text(diagnostic)
    meta=out.parent/(out.name+"-meta.json");originals={};instrumented={}
    try:
        for path,pairs in patches_by_file.items():
            q=repo/path;raw=q.read_bytes();need(blob(raw)==git(repo,"rev-parse",BASE+":"+path),"Exact pinned instrumented source "+path);originals[path]=raw
            t=raw.decode()
            for old,new in pairs:t=exact_replace(t,old,new)
            restored=t
            for old,new in reversed(pairs):restored=exact_replace(restored,new,old)
            need(restored.encode()==raw,"Exact observation reversal "+path);instrumented[path]=sha(t.encode());q.write_text(t)
        subprocess.run([str(esbuild),str(temp),"--bundle","--format=esm","--platform=browser","--target=es2022","--define:__G6_BUILD_COMMIT__="+json.dumps(BASE),"--define:__G6_BUILD_TREE__="+json.dumps(BASE_TREE),f"--metafile={meta}",f"--outfile={out/'test/qualification.js'}"],cwd=repo,check=True)
        graph=json.loads(meta.read_bytes())["inputs"]
        for path in graph:
            q=repo/path
            if q.resolve()==temp.resolve():continue
            need(q.is_file() and not q.is_symlink(),"Invalid source graph "+path)
            if path in instrumented:need(sha(q.read_bytes())==instrumented[path],"Diagnostic source drift "+path)
            else:need(blob(q.read_bytes())==git(repo,"rev-parse",( "HEAD" if path=="tools/native-actual-qualification-port.mjs" else BASE)+":"+path),"Unpinned source graph "+path)
    finally:
        temp.unlink()
        for path,raw in originals.items():(repo/path).write_bytes(raw)
    original_html=html.read_text()
    (out/"test/qualification.html").write_text(exact_replace(original_html,"./"+entry.name,"./qualification.js"))
    return {"source":git(repo,"rev-parse","HEAD"),"tree":git(repo,"rev-parse","HEAD^{tree}"),"normalEntrySHA":sha(entry.read_bytes()),"normalHtmlSHA":sha(html.read_bytes()),"diagnosticInstrumentedSHA":instrumented,"normalAdmissionUnchanged":True,"files":inv(out)}

def stage(root,out):
    need(git(root,"rev-parse",BASE+"^{tree}")==BASE_TREE,"Exact package")
    need(set(git(root,"diff","--name-only",BASE,"HEAD").splitlines())=={"tools/native-actual-qualification-port.mjs","tools/world_native_qualification_actual.py","tests/native-actual-qualification-source.mjs",".github/workflows/native-qualification-actual.yml","tools/native-actual-qualification.md"},"Test-only patch")
    esbuild=root/"node_modules/.bin/esbuild";need(call(root,str(esbuild),"--version")=="0.28.2","Pinned esbuild")
    out.mkdir();meta=stage_arm(root,out/"world",esbuild,True)
    (out/"provenance.json").write_text(json.dumps({"world":meta,"normalBuildCommit":BASE,"normalBuildTree":BASE_TREE,"physicalVerified":False},indent=2))
    need(not git(root,"diff","--name-only"),"Workspace product sources not restored")

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def actual(root,out):
    from playwright.sync_api import sync_playwright
    import math
    out.mkdir();prov=json.loads((root/"provenance.json").read_text());need(inv(root/"world")==prov["world"]["files"],"Exact staged source")
    result={"normalBuildCommit":BASE,"tree":BASE_TREE,"physicalVerified":False,"releaseQualified":False,"cases":{}}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1930,1100"])
        # Hostile flags must not opt the untouched normal entry into the fixture.
        guard=browser.new_page(viewport={"width":960,"height":640});requests=[];guard.on("request",lambda r:requests.append(r.url))
        guard.add_init_script("""(()=>{let c={fetch:0,decode:0,raf:0,contexts:0,uploads:0,draws:0,readbacks:0};function wrap(o,k,n){const f=o[k];o[k]=function(...a){c[n]++;return f.apply(this,a)}}wrap(window,'fetch','fetch');wrap(window,'createImageBitmap','decode');wrap(window,'requestAnimationFrame','raf');wrap(HTMLCanvasElement.prototype,'getContext','contexts');for(const [k,n] of [['texSubImage2D','uploads'],['texImage2D','uploads'],['texStorage2D','uploads'],['drawArrays','draws'],['drawArraysInstanced','draws'],['readPixels','readbacks']])wrap(WebGL2RenderingContext.prototype,k,n);window.__GUARD=()=>({...c})})()""")
        guard.goto(origin+"/world/test/native-packed-sky-regression-normal.html?profile=1&softwareCorrectness=1&replay=1&diagnostic=1",wait_until="domcontentloaded")
        guard.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=30000)
        g=guard.evaluate("()=>({error:window.__NATIVE_ERROR,ready:!!window.__NATIVE_READY,fixture:!!window.__QUAL||!!window.__QUAL_PORT,counters:window.__GUARD()})")
        result["normalGuard"]={**g,"requests":requests};save();need(g["error"].startswith("Error: HOLD:") and not g["ready"] and not g["fixture"] and g["counters"]["contexts"]==1 and all(v==0 for k,v in g["counters"].items() if k!="contexts"),"Untouched normal route hostile hardware guard")
        guard.close()
        for case in ("trusted-cursor-seat","same-frame-pixel-replay"):
          ctx=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1,reduced_motion="no-preference")
          p=ctx.new_page();p.bring_to_front();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
          row={"status":"NOT_RUN","covered":False,"steps":[]};result["cases"][case]=row;save()
          def snap():return p.evaluate("__QUAL.snapshot()")
          def check():
            q=snap();r=q["runtime"];b=q["backend"]
            need(r["status"]=="ready" and not r["failure"] and not q["failures"] and not p.evaluate("window.__NATIVE_ERROR??null"),"Runtime/observer held "+str([r["failure"],q["failures"]]))
            need(q["witness"]["correctnessOnly"] and b["uploads"]==55 and b["pages"]==2 and b["allocatedPixels"]==17777160,"Exact resource/scope");return q
          def wait(expr,arg=None,timeout=40000):
            p.wait_for_function("arg=>{const q=__QUAL.snapshot();return q.runtime.status==='failed'||q.runtime.status==='renderer-held'||q.failures.length||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout)
            return check()
          def step(name,detail=None):
            row["steps"].append({"name":name,"detail":detail});save()
          def match(mark,expect):
            wait("__QUAL.find(arg.mark,arg.expect)!==null",{"mark":mark,"expect":expect})
            return p.evaluate("arg=>__QUAL.find(arg.mark,arg.expect)",{"mark":mark,"expect":expect})
          def pos(point):
            v=check()["view"];return v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]
          def move(point):
            m=p.evaluate("__QUAL.mark()");x,y=pos(point);p.mouse.move(x,y)
            r=match(m,{"point":point,"ordinary":True,"eventType":"pointermove"})
            return r,x,y
          def click_pose(seat):
            m=p.evaluate("__QUAL.mark()");p.mouse.down();p.mouse.up()
            return match(m,{"pose":"seated","seat":seat,"eventType":"click"})
          try:
            p.goto(origin+"/world/test/qualification.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded")
            p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Exact successor boot")
            q=check();seal=p.evaluate("window.__nativeWorldProfile().sourceSeal")
            need(seal["rendererCommit"]==PRODUCT and seal["seatSourceCommit"]==SEAT_SOURCE and seal["buildCommit"]==BASE and seal["buildTree"]==BASE_TREE and q["receipt"]["source"]["buildCommit"]==BASE,"Exact accepted normal source seal")
            step("guarded boot",{"source":seal,"receipt":q["receipt"]})
            r,x,y=move([335,394]);need(p.evaluate("p=>getComputedStyle(document.elementFromPoint(...p)).cursor",[x,y])=="none","Actual system cursor escaped")
            step("trusted exact couch point",r)
            if case=="trusted-cursor-seat":
                move([327.5,465.5]);seat=click_pose("beanbag");need(math.dist(seat["avatar"]["petPose"]["point"],[328,467.6])<.2,"Exact beanbag anchor");step("trusted seated receipt",seat)
                r,x,y=move([560,340]);step("trusted departure receipt",r)
                p.screenshot(path=str(out/"ordinary-after-seat.png"))
                # Real extension/events only, never dispatch synthetic loss/restore or force visibility.
                m=p.evaluate("__QUAL.mark()");loss=p.evaluate("__QUAL.loseContext()")
                if not loss["available"]:
                    step("real context loss",{"status":"HOST_UNAVAILABLE","covered":False})
                else:
                    p.wait_for_function("arg=>{const q=__QUAL.snapshot();return q.events.some(e=>e.serial>arg&&e.type==='webglcontextlost'&&e.isTrusted)&&['context-lost','renderer-held'].includes(q.runtime.status);}",arg=m["eventSerial"],timeout=30000)
                    lost=snap();need(lost["runtime"]["viewAuthority"]["inputLocked"] and lost["host"]["phase"]!="open","Actual input should be locked on loss")
                    step("trusted actual GL lost",{"status":lost["runtime"]["status"],"events":lost["events"][-4:]})
                    p.evaluate("__QUAL.restoreContext()")
                    p.wait_for_function("arg=>{const q=__QUAL.snapshot();return q.events.some(e=>e.serial>arg.eventSerial&&e.type==='webglcontextrestored'&&e.isTrusted)&&q.runtime.status==='ready'&&q.runtime.recoveryCount>=arg.recovery&&q.receipt?.generation>arg.generation&&!q.runtime.viewAuthority.inputLocked;}",arg={"eventSerial":m["eventSerial"],"recovery":lost["runtime"]["recoveryCount"]+1,"generation":m["generation"]},timeout=60000)
                    q=check();step("trusted actual recovered accepted generation",q["receipt"]);r,x,y=move([375,419]);step("fresh movement after real recovery",r)
            else:
                mark=p.evaluate("__QUAL.mark()");p.evaluate("__QUAL.replay()")
                wait("__QUAL.replayResult()!==null");replay=p.evaluate("__QUAL.replayResult()")
                need(replay["receipt"]["ordinal"]>mark["ordinal"] and replay["receipt"]["generation"]==mark["generation"] and replay["receipt"]["viewKey"]==mark["viewKey"] and replay["receipt"]["source"]["buildCommit"]==BASE,"Same accepted source generation/viewport")
                need(replay["pixels"]["different"]==0 and replay["pixels"]["rgbPeak"]==0 and replay["pixels"]["alphaPeak"]==0,"Same accepted prepared GPU replay differs")
                step("same-revision prepared actual raw control/control replay",replay)
                p.screenshot(path=str(out/"compositor-after-replay-observational.png"))
                step("actual compositor screenshot",{"sameRevisionClaim":False,"note":"Normal live loop continues; only the raw A/B above is synchronous same-revision. Screenshot is observational."})
            need(not errors,"Actual page errors "+str(errors));row["status"]="PASS";row["covered"]=True
          except Exception as e:
            row["status"]="FAIL";row["error"]=str(e);row["traceback"]=traceback.format_exc()
            try:
              if p.evaluate("!!window.__QUAL"):row["last"]=snap()
            except Exception:pass
          finally:
            row["errors"]=errors;save();ctx.close()
        browser.close()
      result["passed"]=all(v["status"]=="PASS" and v["covered"] for v in result["cases"].values()) and len(result["cases"])==2
      save();print(json.dumps({k:{x:v.get(x) for x in ("status","covered","error")} for k,v in result["cases"].items()}))
      if not result["passed"]:raise SystemExit(1)
    finally:server.shutdown()
if __name__=="__main__":
 import sys
 if sys.argv[1]=="stage":stage(P(__file__).resolve().parents[1],P(sys.argv[2]).resolve())
 elif sys.argv[1]=="actual":actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())
 else:raise ValueError(sys.argv[1])

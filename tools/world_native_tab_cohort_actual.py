"""Exact G5 reproduction and latest normal cursor continuity fixture.
Software correctness only: generated entries replace the hardware preflight,
add observation/controlled loss ports, and keep actual runtime/CSS/source intact.
"""
import functools, hashlib, http.server, json, pathlib, shutil, struct, subprocess, threading, time, traceback
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
P=pathlib.Path
G5="7fa43a2ebb6924b3ff357df92d234a3cacb09049"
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
 window.__CURSOR_GL=gl;witness={physicalCandidate:false,correctnessOnly:true,renderer};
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
    return {"source":git(repo,"rev-parse","HEAD"),"tree":git(repo,"rev-parse","HEAD^{tree}"),"normalEntrySHA":sha(entry.read_bytes()),"normalHtmlSHA":sha(html.read_bytes()),"onlyTestEntryChanges":["explicit software identity"],"files":inv(out)}

def stage(root,out):
    need(git(root,"rev-parse","HEAD^")==BASE,"Exact parent")
    expected={"labs/world/native-world-runtime.js","labs/world/native-packed-sky-normal-entry.js","labs/world/native-entry-profile.js","labs/world/native-tab-cohort-profile.js","tests/native-tab-cohort-profile-source.mjs","tools/world_native_tab_cohort_actual.py",".github/workflows/native-tab-cohort-actual.yml"}
    need(set(git(root,"diff","--name-only",BASE,"HEAD").splitlines())==expected,"Exact diagnostic-only patch")
    esbuild=root/"node_modules/.bin/esbuild";need(call(root,str(esbuild),"--version")=="0.28.2","Pinned esbuild")
    out.mkdir();meta=stage_arm(root,out/"world",esbuild,True)
    h=out/"harness";h.mkdir();shutil.copyfile(root/"labs/world/native-tab-cohort-profile.js",h/"native-tab-cohort-profile.js")
    (h/"index.html").write_text("""<!doctype html><meta charset=utf-8><title>Real browser transport-only cohort fixture</title><button id="export">Census</button><script type="module">
import {createNativeTabCohortProfile} from './native-tab-cohort-profile.js';
const counters=Object.fromEntries(["requested","callbacks","simulated","schedulerSubmitted","hiddenCallbacks","submitted","updateCount","bootCount","recoveryCount","gpuFrames","gpuCalls","gpuUploads"].map(k=>[k,0]));
function sample(){return {hidden:document.hidden,status:"ready",pending:!document.hidden,targetsParked:document.hidden,counters};}
const p=createNativeTabCohortProfile({doc:document,win:window,buildKey:"real-browser-transport-fixture",read:sample});
window.__COHORT=p;
document.addEventListener("visibilitychange",()=>{p.transition(document.hidden?"parked":"visible",sample());if(!document.hidden)p.transition("draw",sample());});
if(!document.hidden)p.transition("draw",sample());document.querySelector("button").addEventListener("click",async e=>{if(e.isTrusted)window.__CENSUS=await p.census();});
</script>""")
    (out/"provenance.json").write_text(json.dumps({"world":meta,"harness":inv(h),"physicalVerified":False},indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def actual(root,out):
    from playwright.sync_api import sync_playwright
    out.mkdir();p=json.loads((root/"provenance.json").read_text());need(inv(root/"world")==p["world"]["files"] and inv(root/"harness")==p["harness"],"Exact staged bytes")
    result={"physicalVerified":False,"transportOnlyHarness":True,"source":p["world"]["source"],"passed":False}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx=browser.new_context(viewport={"width":960,"height":640},accept_downloads=True)
        # Count actual BC instances/messages, not simulated availability.
        ctx.add_init_script("""(()=>{const B=window.BroadcastChannel;if(!B)return;window.__BC_COUNT=0;window.__BC_SENT=0;window.BroadcastChannel=class extends B{constructor(name){super(name);window.__BC_COUNT++;}postMessage(v){window.__BC_SENT++;return super.postMessage(v);}};})()""")
        plain=ctx.new_page();plain.goto(origin+"/world/test/cursor.html");plain.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
        result["normalNoProfile"]=plain.evaluate("()=>({ready:!!window.__NATIVE_READY,bc:window.__BC_COUNT,profile:!!window.__nativeWorldProfile})")
        need(result["normalNoProfile"]=={"ready":True,"bc":0,"profile":False},"Non-opt-in route created profiler");plain.close()
        normal=ctx.new_page();normal.goto(origin+"/world/test/native-packed-sky-normal.html?profile=1");normal.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
        result["normalHardwareGuard"]=normal.evaluate("()=>({ready:!!window.__NATIVE_READY,error:window.__NATIVE_ERROR})");need(not result["normalHardwareGuard"]["ready"] and "HOLD" in result["normalHardwareGuard"]["error"],"Hardware normal guard weakened");normal.close()
        a=ctx.new_page();a.goto(origin+"/world/test/cursor.html?profile=1");a.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000);need(a.evaluate("window.__NATIVE_READY===true"),"Actual native profile boot")
        first=a.evaluate("window.__nativeWorldProfile().tabCohort");need(first["local"]["firstDraw"] and first["local"]["phase"]=="draw","Native initial accepted draw missing");result["firstNative"]=first
        b=ctx.new_page();b.goto(origin+"/world/test/cursor.html?profile=1");b.bring_to_front();b.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000);need(b.evaluate("window.__NATIVE_READY===true"),"Second actual native profile boot")
        b.wait_for_timeout(400)
        result["nativeVisibility"]=[x.evaluate("()=>({visibility:document.visibilityState,profile:window.__nativeWorldProfile().tabCohort})") for x in [a,b]]
        observed=result["nativeVisibility"][0]["visibility"]=="hidden"
        if observed:
          need(result["nativeVisibility"][0]["profile"]["local"]["phase"]=="parked","Actual native hidden runtime not parked")
        a.bring_to_front();a.wait_for_timeout(600)
        if observed:a.wait_for_function("window.__nativeWorldProfile().tabCohort.local.returns>=1",timeout=15000)
        result["nativeReturn"]=a.evaluate("window.__nativeWorldProfile().tabCohort")
        # Actual trusted click yields one downloaded JSON with census.
        with a.expect_download(timeout=15000) as dl:a.get_by_role("button",name="Download native world performance profile JSON").click()
        exported=json.loads(P(dl.value.path()).read_bytes());r=exported["tabCohort"]["lastCensus"];result["nativeExport"]=r
        need(r and r["responsiveTabs"]==2 and not r["tenTabParkEvidence"],"Two-tab actual export falsely qualified or missing response")
        result["nativeRealVisibilitySupported"]=observed;need(not r["tenTabParkEvidence"],"Not ten tabs")
        a.close();b.close();save()
        pages=[]
        for _ in range(10):
          page=ctx.new_page();page.goto(origin+"/harness/index.html");page.wait_for_function("!!window.__COHORT");pages.append(page)
        pages[-1].bring_to_front();pages[-1].wait_for_timeout(300)
        result["transportVisibility"]=[x.evaluate("document.visibilityState") for x in pages]
        before=[x.evaluate("window.__BC_SENT") for x in pages];pages[-1].wait_for_timeout(500);after=[x.evaluate("window.__BC_SENT") for x in pages];need(before==after,"Unexpected background broadcast polling")
        pages[-1].locator("button").click();pages[-1].wait_for_function("!!window.__CENSUS",timeout=10000)
        transport=pages[-1].evaluate("window.__CENSUS");result["transportCensus"]=transport
        need(transport["responsiveTabs"]==10 and len({x["tabId"] for x in transport["rows"]})==10,"Actual ten real-tab transport did not respond")
        visibilitySupported=result["transportVisibility"].count("hidden")>=9
        result["transportRealVisibilitySupported"]=visibilitySupported
        if not visibilitySupported:need(not transport["tenTabParkEvidence"],"Unsupported hosted visibility falsely qualified")
        # Harness uses synthetic counters, so never claim actual native ten-tab park evidence.
        result["nativeTenTabQualified"]=False
        for page in pages:page.close()
        ctx.close();browser.close()
      result["passed"]=True;save();print(json.dumps({"nativeExport":{k:v for k,v in result["nativeExport"].items() if k!="rows"},"nativeRealVisibilitySupported":result["nativeRealVisibilitySupported"],"transportCensus":{k:v for k,v in result["transportCensus"].items() if k!="rows"},"transportRealVisibilitySupported":result["transportRealVisibilitySupported"],"nativeTenTabQualified":False}),flush=True)
    except Exception:
      result["error"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
    import sys
    if sys.argv[1]=="stage":stage(P.cwd(),P(sys.argv[2]).resolve())
    else:actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())

"""Exact normal package profile cohort: generated loopback identity only, actual source options otherwise byte-identical."""
import functools, hashlib, http.server, json, pathlib, shutil, struct, subprocess, threading, time, traceback
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
P=pathlib.Path
G5="7fa43a2ebb6924b3ff357df92d234a3cacb09049"
BASE="d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b"
BASE_TREE="910086c6b46a0e1f7dde5d67c84f2a870909a356"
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
        need(original.count('qp.get(')==1 and 'failIfMajorPerformanceCaveat:true' in original and "continuousPointerPresentation:true" in original and "cursor-ui-tab-cohort" in original and "BUILD_COMMIT=__G6_BUILD_COMMIT__" in original,"Exact corrected source guard and build seal")
        planes=decode_planes((out/"assets/layered/sky.webp").read_bytes(),b);rawSky=pack_planes(planes);need(len(rawSky)==4064256 and sha(rawSky)==PACK_SHA,"Pinned RAW")
        sidecar=rowdelta_sidecar(planes);need(len(sidecar)==595474 and sha(sidecar)==SIDECAR_SHA,"Exact sidecar");q=out/"test/private/packed-yuv-sky-rowdelta.zlib";q.parent.mkdir(exist_ok=True);q.write_bytes(sidecar)
        # Untouched normal route also built to verify rejection on software.
        subprocess.run([str(esbuild),str(entry),"--bundle","--format=esm","--platform=browser","--target=es2022","--define:__G6_BUILD_COMMIT__="+json.dumps(BASE),"--define:__G6_BUILD_TREE__="+json.dumps(BASE_TREE),f"--outfile={out/'test/native-packed-sky-regression-normal-entry.js'}"],cwd=repo,check=True)
        (out/"test/native-packed-sky-regression-normal.html").write_bytes(html.read_bytes())
    i=original.index("function identity(){");j=original.index("function terminal(" if latest else "const preflightLifetime",i)
    diagnostic=original[:i]+SOFTWARE+original[j:]
    need(diagnostic[:i]+original[i:j]+diagnostic[i+len(SOFTWARE):]==original,"Only identity replacement permitted")
    need(git(repo,"rev-parse",BASE+":"+entry.relative_to(repo).as_posix())==blob(entry.read_bytes()),"Exact normal package entry")
    
    # Generated only in CI checkout, never committed to normal source.
    temp=entry.parent/".cursor-software-fixture.js";need(not temp.exists(),"Fresh generated fixture");temp.write_text(diagnostic)
    meta=out.parent/(out.name+"-meta.json")
    try:
        subprocess.run([str(esbuild),str(temp),"--bundle","--format=esm","--platform=browser","--target=es2022","--define:__G6_BUILD_COMMIT__="+json.dumps(BASE),"--define:__G6_BUILD_TREE__="+json.dumps(BASE_TREE),f"--metafile={meta}",f"--outfile={out/'test/cursor.js'}"],cwd=repo,check=True)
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
    need(git(root,"rev-parse","HEAD^")=="0217c308c053ff0518fbbcd484c47c30b342d55d" and git(root,"rev-parse","HEAD^^")==BASE and git(root,"rev-parse",BASE+"^{tree}")==BASE_TREE,"Exact package parent")
    need(set(git(root,"diff","--name-only",BASE,"HEAD").splitlines())=={"tools/world_native_g6_cohort_exact_actual.py",".github/workflows/native-g6-cohort-exact-actual.yml"},"Exact diagnostic-only patch")
    esbuild=root/"node_modules/.bin/esbuild";need(call(root,str(esbuild),"--version")=="0.28.2","Pinned esbuild")
    out.mkdir();meta=stage_arm(root,out/"world",esbuild,True)
    (out/"provenance.json").write_text(json.dumps({"world":meta,"normalBuildCommit":BASE,"normalBuildTree":BASE_TREE,"physicalVerified":False},indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def actual(root,out):
    from playwright.sync_api import sync_playwright
    out.mkdir();p=json.loads((root/"provenance.json").read_text());need(inv(root/"world")==p["world"]["files"],"Exact staged bytes")
    result={"physicalVerified":False,"normalBuildCommit":BASE,"normalBuildTree":BASE_TREE,"source":p["world"]["source"],"passed":False}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx=browser.new_context(viewport={"width":960,"height":640},accept_downloads=True)
        ctx.add_init_script("""(()=>{const B=window.BroadcastChannel;if(!B)return;window.__BC_COUNT=0;window.__BC_SENT=0;window.BroadcastChannel=class extends B{constructor(name){super(name);window.__BC_COUNT++;}postMessage(v){window.__BC_SENT++;return super.postMessage(v);}};})()""")
        plain=ctx.new_page();plain.goto(origin+"/world/test/cursor.html");plain.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=90000)
        result["plainEquivalent"]=plain.evaluate("()=>({ready:!!window.__NATIVE_READY,bc:window.__BC_COUNT,profile:!!window.__nativeWorldProfile})")
        need(result["plainEquivalent"]=={"ready":True,"bc":0,"profile":False},"Non-opt-in exact product created profiler");plain.close()
        normal=ctx.new_page();response=normal.goto(origin+"/world/test/native-packed-sky-regression-normal.html?profile=1&softwareCorrectness=1&diagnostic=1");need(response.status==200,"Exact normal stage route missing");normal.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
        result["normalHardwareGuard"]=normal.evaluate("()=>({ready:!!window.__NATIVE_READY,error:window.__NATIVE_ERROR,bc:window.__BC_COUNT,profile:!!window.__nativeWorldProfile})")
        need(not result["normalHardwareGuard"]["ready"] and "HOLD" in result["normalHardwareGuard"]["error"] and result["normalHardwareGuard"]["bc"]==0 and not result["normalHardwareGuard"]["profile"],"Hardware normal guard weakened");normal.close()
        def boot():
          a=ctx.new_page();a.goto(origin+"/world/test/cursor.html?profile=1");a.bring_to_front();a.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=90000);need(a.evaluate("window.__NATIVE_READY===true"),"Exact native profile boot")
          z=a.evaluate("window.__nativeWorldProfile()");s=z["sourceSeal"];need(s["rendererCommit"]==PRODUCT and s["buildCommit"]==BASE and s["buildTree"]==BASE_TREE and "cursor-ui-tab-cohort" in s["entryRevision"],"Exact source/build seal")
          need(z["device"]["gpuWitness"]["correctnessOnly"] and z["tabCohort"]["local"]["firstDraw"] and z["tabCohort"]["local"]["phase"]=="draw","Actual guarded first native draw missing")
          need(a.evaluate("window.__BC_COUNT===1"),"Explicit single profile channel")
          return a,z
        a,first=boot();result["firstNative"]=first
        b,second=boot();result["secondNative"]=second
        b.wait_for_timeout(400);result["visibility"]=[x.evaluate("document.visibilityState") for x in [a,b]]
        observed=result["visibility"][0]=="hidden"
        if observed:need(a.evaluate("window.__nativeWorldProfile().tabCohort.local.phase==='parked'"),"Actual hidden native owner not parked")
        a.bring_to_front();a.wait_for_timeout(600)
        if observed:a.wait_for_function("window.__nativeWorldProfile().tabCohort.local.returns>=1",timeout=20000)
        with a.expect_download(timeout=30000) as dl:a.get_by_role("button",name="Download native world performance profile JSON").click()
        exported=json.loads(P(dl.value.path()).read_bytes());r=exported["tabCohort"]["lastCensus"];result["nativeExport"]=r;result["exportSeal"]=exported["sourceSeal"]
        need(r and r["responsiveTabs"]==2 and len({x["tabId"] for x in r["rows"]})==2 and not r["tenTabParkEvidence"],"Two real native tabs must respond; no false ten-tab proof")
        need(exported["sourceSeal"]==first["sourceSeal"],"Export seal changed")
        result["nativeRealVisibilitySupported"]=observed;result["nativeTenTabQualified"]=False
        a.close();b.close();ctx.close();browser.close()
      result["passed"]=True;save()
    except BaseException as e:result["error"]=str(e);result["traceback"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
 import sys
 root=P(__file__).resolve().parents[1]
 if sys.argv[1]=="stage":stage(root,P(sys.argv[2]).resolve())
 elif sys.argv[1]=="actual":actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())
 else:raise ValueError(sys.argv[1])

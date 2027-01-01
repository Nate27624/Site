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
PORTS="""import {createNativeMailboxHit,MAIL_MASKS} from "./native-mailbox-provider.js";
import {createSharedSeatResolver,SHARED_PLAYER_MASKS} from "./native-shared-player-room.js";
let cursorFrame=null,cursorTargets=null;
function cursorObserve(id,s){
 if(id!=="player-room")return;
 const q=s.state;cursorFrame={revision:q.revision,player:q.player,visiblePlayer:q.visiblePlayer,riders:q.riders,ordinary:q.ordinary,avatarPresented:s.avatarPresented,unsupported:q.unsupportedPointer,lastUnsupported:q.lastUnsupportedPoint,band:q.band,depthActive:q.depthActive,depthIds:q.depthIds,staticMask:q.staticTreeMask,fallback:q.cursorDepthFallback??null,pet:q.petPose?.kind??null,desk:q.deskPose?.kind??null,overlay:q.overlay??null,bodySlots:Object.entries(s.slots).filter(([k,v])=>v.commands.some(c=>c.key==="playerCompact"||c.kind==="avatar-depth"&&c.commands.some(z=>z.key==="playerCompact"))).map(([k])=>k)};
}
function targetPoints(map,assets){
 const mail=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,assets.bytes(k+"Hit")]))),seat=createSharedSeatResolver(map,Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,assets.bytes(k+"Hit")])));
 function find(box,ok){let best=null,d=Infinity;const [x,y,w,h]=box;for(let py=y+.5;py<y+h;py++)for(let px=x+.5;px<x+w;px++){const p=[px,py],q=(px-x-w/2)**2+(py-y-h/2)**2;if(q<d&&[.27,.64,1,1.3].every(u=>ok(p,u))){best=p;d=q;}}if(!best)throw Error("No exact source target");return best;}
 return {mail:find(map.boxes.mailbox,mail),sofa:find(map.boxes.sofa,(p,u)=>seat.seat(p,u)?.id==="sofa")};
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
        need("continuousCustomPointer:true" in original and "continuousPointerPresentation:true" in original and original.count('qp.get(')==1 and "failIfMajorPerformanceCaveat:true" in original,"Exact fixed normal flags and strict hardware")
        planes=decode_planes((out/"assets/layered/sky.webp").read_bytes(),b);rawSky=pack_planes(planes);need(len(rawSky)==4064256 and sha(rawSky)==PACK_SHA,"Pinned RAW")
        sidecar=rowdelta_sidecar(planes);need(len(sidecar)==595474 and sha(sidecar)==SIDECAR_SHA,"Exact sidecar");q=out/"test/private/packed-yuv-sky-rowdelta.zlib";q.parent.mkdir(exist_ok=True);q.write_bytes(sidecar)
        # Untouched normal route also built to verify rejection on software.
        subprocess.run([str(esbuild),str(entry),"--bundle","--format=esm","--platform=browser","--target=es2022",f"--outfile={out/'test/native-packed-sky-normal-entry.js'}"],cwd=repo,check=True)
        (out/"test/native-packed-sky-normal.html").write_bytes(html.read_bytes())
    i=original.index("function identity(){");j=original.index("function terminal(" if latest else "const preflightLifetime",i)
    diagnostic=PORTS+original[:i]+SOFTWARE+original[j:]
    diagnostic=exact_replace(diagnostic,"createMultiRegionAssembly(map,{includeUi:true","createMultiRegionAssembly(map,{observe:cursorObserve,includeUi:true")
    diagnostic=exact_replace(diagnostic,"backend=gpu;","backend=gpu;cursorTargets??=targetPoints(map,assets);")
    view="currentView()" if latest else "view"
    diagnostic=exact_replace(diagnostic,"window.__NATIVE_READY=true;",f"""window.__CURSOR_WITNESS=()=>({{frame:cursorFrame,runtime:runtime.snapshot(),view:{view},targets:cursorTargets,renderer:witness,gestureBudget:backend?.snapshot()?.typedGestures?.performanceBudget??null,pageError:window.__NATIVE_ERROR??null}});
window.__CURSOR_TEST_LOSS=()=>{{window.__CURSOR_LOSS_EXT=window.__CURSOR_GL.getExtension("WEBGL_lose_context");window.__CURSOR_LOSS_EXT.loseContext();}};
window.__CURSOR_TEST_RESTORE=()=>window.__CURSOR_LOSS_EXT.restoreContext();
window.__NATIVE_READY=true;""")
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
    return {"source":git(repo,"rev-parse","HEAD"),"tree":git(repo,"rev-parse","HEAD^{tree}"),"normalEntrySHA":sha(entry.read_bytes()),"normalHtmlSHA":sha(html.read_bytes()),"onlyTestEntryChanges":["explicit software identity","source observer","test targets","actual context loss/restoration"],"files":inv(out)}
def stage(root,old,out):
    need(git(root,"rev-parse","HEAD^")=="8d4aaace9ad5e942e6184c82d8cc1d17e7b1dbe2","Exact cursor parent")
    need(git(root,"rev-parse","HEAD:labs/world/native-typed-gesture-gpu-owner.js")=="dc1ed04acd6f5197909287f4b27411bf32ec089c" and git(root,"rev-parse","HEAD:tests/native-shared-actor-transaction-fault-source.mjs")=="79a7e7aed7aad654251ba4e00a7c278372710887","Exact independent time-only gesture fix bytes")
    need(set(git(root,"diff","--name-only",BASE,"HEAD").splitlines())==CHANGES,"Exact cursor patch file scope")
    esbuild=root/"node_modules/.bin/esbuild";need(call(root,str(esbuild),"--version")=="0.28.2","Pinned esbuild")
    out.mkdir();p={"fixed":stage_arm(root,out/"fixed",esbuild,True),"priorG5Reproduction":{"run":53151339283,"artifact":18407050762,"sha256":"ad12fdbad13cad6090f9dc198675f847cb41adef53a955b6e4cd3acd82951c6e"},"physicalVerified":False,"performanceMeasured":False}
    (out/"provenance.json").write_text(json.dumps(p,indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def actual(root,out):
    from playwright.sync_api import sync_playwright
    out.mkdir();p=json.loads((root/"provenance.json").read_text())
    for arm in ("fixed",):need(inv(root/arm)==p[arm]["files"],"Exact stage bytes "+arm)
    result={"provenance":p,"passed":False,"g5":[],"fixed":[],"physicalVerified":False,"performanceMeasured":False}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    def css(page,x,y):
        return page.evaluate("""([x,y])=>{let e=document.elementFromPoint(x,y);for(let i=0;i<6&&e?.shadowRoot;i++){const child=e.shadowRoot.elementFromPoint(x,y);if(!child||child===e)break;e=child;}const style=e&&getComputedStyle(e);const dd=document.querySelector("#daily-deep-dive")?.shadowRoot,dialog=dd?.querySelector("dialog"),guide=dialog?.querySelector(".dive-guide");return {cursor:style?.cursor??null,tag:e?.tagName??null,classes:e?.className?.toString()??null,realm:document.documentElement.classList.contains("realm-mouse"),dialogOpen:!!dialog?.open,guideVisible:!!guide&&!guide.hidden&&getComputedStyle(guide).display!=="none",guideInput:dialog?.dataset.guideInput??null};}""",[x,y])
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        # Exact physical-route guard remains intact despite software diagnostic arm.
        normal=browser.new_page(viewport={"width":960,"height":640});normal.goto(origin+"/fixed/test/native-packed-sky-normal.html?profile=1&softwareCorrectness=1")
        normal.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=30000)
        result["normalGuard"]=normal.evaluate("()=>({ready:!!window.__NATIVE_READY,error:window.__NATIVE_ERROR,diagnostic:!!window.__CURSOR_WITNESS})")
        need(not result["normalGuard"]["ready"] and not result["normalGuard"]["diagnostic"] and "HOLD" in result["normalGuard"]["error"],"Normal hardware guard was weakened");normal.close();save()
        baseline_bad=[[335,394],[335,419],[375,419],[615,419]]
        result["baselineReproductions"]=baseline_bad
        for arm in ("fixed",):
          page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference")
          errors=[];foreign=[]
          page.on("pageerror",lambda e:errors.append(str(e)))
          page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin+"/") and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
          page.add_init_script("""(()=>{let ready;const p=new Promise(r=>ready=r),f=window.fetch;window.__CURSOR_BOOT_RELEASE=ready;window.fetch=async function(u,o){if(String(u).endsWith("/test/world.json"))await p;return f.call(this,u,o);};if(location.protocol==="http:")localStorage.setItem("personalRealm.loungeTvPower","off");})()""")
          page.goto(origin+"/"+arm+"/test/cursor.html",wait_until="domcontentloaded")
          loading=css(page,480,320);need(loading["cursor"]!="none" and not loading["realm"],"No native fallback during boot")
          page.evaluate("window.__CURSOR_BOOT_RELEASE()")
          page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=45000)
          need(page.evaluate("window.__NATIVE_READY===true"),"Actual diagnostic boot "+str(page.evaluate("window.__NATIVE_ERROR")))
          def snap():return page.evaluate("window.__CURSOR_WITNESS()")
          def move(label,p,require_avatar=False):
            prev=snap();v=prev["view"];x=v["left"]+p[0]*v["unit"];y=v["top"]+p[1]*v["unit"];page.mouse.move(x,y)
            page.wait_for_function("""([previous,p])=>{const q=window.__CURSOR_WITNESS(),s=q.frame;return q.runtime.status!=="ready"||q.runtime.submitted>previous&&s&&(s.player&&Math.hypot(s.player[0]-p[0],s.player[1]-p[1])<3||s.lastUnsupported&&Math.hypot(s.lastUnsupported[0]-p[0],s.lastUnsupported[1]-p[1])<3)}""",arg=[prev["runtime"]["submitted"],p],timeout=6000)
            page.wait_for_timeout(70);q=snap();c=css(page,x,y);row={"label":label,"point":p,"css":c,"frame":q["frame"],"submitted":q["runtime"]["submitted"],"status":q["runtime"]["status"],"failure":q["runtime"]["failure"],"pageError":q["pageError"],"gestureBudget":q["gestureBudget"]}
            result[arm].append(row);save();print(json.dumps({k:v for k,v in row.items() if k!="frame"}),flush=True)
            if require_avatar:need(q["runtime"]["status"]=="ready" and c["cursor"]=="none" and c["realm"] and q["frame"]["avatarPresented"] and q["frame"]["riders"]==1,"Cursor/player regression "+label)
            return row
          move("ordinary",[355,304],arm=="fixed")
          if arm=="g5":
            for point in [[x,y] for y in (344,369,394,419,444) for x in (335,375,415,455,495,535,575,615,655)]:
              row=move("couch-scan",point)
              if row["css"]["cursor"]!="none" and row["frame"]["riders"]==0:
                baseline_bad.append(point)
                if len(baseline_bad)>=4:break
            need(baseline_bad,"Exact G5 couch fallback not reproduced")
            result["baselineReproductions"]=baseline_bad;save();page.screenshot(path=str(out/"g5-couch-repro.png"))
          else:
            for pnt in baseline_bad:move("fixed-exact-G5-couch-point",pnt,True)
            for label,pnt in [("coffee-table",[505,435]),("lounge-books",[645,444]),("desk",[1001,394]),("fridge",[365,245]),("telescope",[655,241]),("pond",[200,575]),("tree",[140,480]),("lab-bench",[908,650]),("printer",[1015,623]),("sky-gutter",[-8,110])]:
              move(label,pnt,True)
            # Genuine click on original sofa mask, preserve one custom rider.
            sofa=snap()["targets"]["sofa"];move("sofa-target",sofa,True);v=snap()["view"];page.mouse.click(v["left"]+sofa[0]*v["unit"],v["top"]+sofa[1]*v["unit"])
            page.wait_for_function("window.__CURSOR_WITNESS().frame.pet!==null",timeout=7000);page.wait_for_timeout(150)
            q=snap();v=q["view"];c=css(page,v["left"]+sofa[0]*v["unit"],v["top"]+sofa[1]*v["unit"]);need(q["frame"]["riders"]==1 and q["frame"]["avatarPresented"] and c["cursor"]=="none","Seated one rider/OS cursor")
            result[arm].append({"label":"sofa-seated","frame":q["frame"],"css":c,"gestureBudget":q["gestureBudget"]});page.screenshot(path=str(out/"fixed-sofa-cursor.png"));save()
            move("leave-sofa",[335,280],True)
            # Original mailbox remains accessible: native cursor is deliberate
            # while its own modal, unlike the closed scene, owns interaction.
            mail=snap()["targets"]["mail"];move("mailbox-hover",mail,True);v=snap()["view"];page.mouse.click(v["left"]+mail[0]*v["unit"],v["top"]+mail[1]*v["unit"])
            page.wait_for_function("window.__CURSOR_WITNESS().frame.overlay==='mailbox'",timeout=7000)
            need(not page.evaluate("document.documentElement.classList.contains('realm-mouse')"),"Native cursor missing in mailbox modal")
            page.keyboard.press("Escape");page.wait_for_function("window.__CURSOR_WITNESS().frame.overlay===null",timeout=7000)
            move("mailbox-return",[690,590],True)
            # Real trigger and shadow DOM, guide hides native cursor only after
            # visible guide mount. Accessibility keyboard dismissal restores.
            trigger=page.locator("#daily-deep-dive").locator(".trigger");box=trigger.bounding_box();need(box,"Original Daily trigger")
            tx=box["x"]+box["width"]/2;ty=box["y"]+box["height"]/2;page.mouse.move(tx,ty)
            page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=9000)
            page.wait_for_function("""()=>{const d=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog'),g=d.querySelector('.dive-guide');return d.dataset.guideInput==='mouse'&&g&&!g.hidden;}""",timeout=9000)
            dc=page.evaluate("""()=>{const d=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog'),g=d.querySelector('.dive-guide');return {cursor:getComputedStyle(d).cursor,choice:getComputedStyle(d.querySelector('.game')).cursor,guide:!g.hidden,input:d.dataset.guideInput}}""")
            need(dc["cursor"]=="none" and dc["choice"]=="none" and dc["guide"],"Daily guide/native cursor mismatch")
            result[arm].append({"label":"Daily-guide","css":dc});page.screenshot(path=str(out/"fixed-daily-guide.png"));save()
            page.keyboard.press("Escape");page.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=9000)
            move("Daily-return",[350,300],True)
            # True physical browser pointer leaves canvas via profile button
            # (another DOM target); moving back re-admits mouse. Actual loss
            # uses WEBGL_lose_context, not synthetic event dispatch.
            page.mouse.move(-10,-10);page.wait_for_timeout(130);need(not page.evaluate("document.documentElement.classList.contains('realm-mouse')"),"Mouse exit cursor fallback")
            move("mouse-return",[355,304],True)
            page.evaluate("window.__CURSOR_TEST_LOSS()");page.wait_for_function("window.__CURSOR_WITNESS().runtime.status==='context-lost'",timeout=9000)
            need(not page.evaluate("document.documentElement.classList.contains('realm-mouse')"),"Context loss must restore native pointer")
            page.evaluate("window.__CURSOR_TEST_RESTORE()");page.wait_for_function("window.__CURSOR_WITNESS().runtime.status==='ready'",timeout=30000)
            move("real-context-recovery",[405,335],True)
            need(not errors and not foreign,"Actual errors/network: "+str(errors)+str(foreign))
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

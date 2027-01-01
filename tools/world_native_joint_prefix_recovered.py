"""Recover only the archived successful compact prefix. No baseline rerun or new product source."""
import argparse,functools,hashlib,http.server,json,pathlib,threading,traceback,zipfile
from PIL import Image
from playwright.sync_api import sync_playwright
from world_native_joint_actor_actual import Handler,need,dump,sha,img,snapshot,authority,step,move,click,capture,compare

BASE_STAGE="e40f0defb1015382285f21f2892127703579ee5c002b34404a9e0c2ddc5fd06a"
BASE_EVIDENCE="fcbb3bfe557b1cdb68a0f4b7bf0fc67c8dba74759a846b5f33a2373cbae1bbb3"
STAGE_SHA="fea38e5542865dacd07e4b1f1c53054633f8e080f13b7e3e215ac37552d1d455"
FIXTURE="f5f634fdb2efabbeccbf45a2ca2386fd0615d44e"
FIXTURE_TREE="8bd26b6cd196df7c5d8b19633b75af93a8c463d4"
OLD="fc066f2d4d77c416c348ab8e7d1d35d5821c658d"
JOINT="d13d748cb030b0c9aa6a8f8ea43c4a75115b5e6e"
LABELS=("compact-idle","compact-monitor","compact-mug")
REVISIONS=(5,15,33)
def extract(archive,expected,folder):
    need(sha(archive.read_bytes())==expected,"Archived ZIP SHA mismatch")
    folder.mkdir()
    with zipfile.ZipFile(archive) as z:
        for n in z.namelist():
            p=pathlib.PurePosixPath(n)
            need(not p.is_absolute() and ".." not in p.parts and "\\" not in n,"Unsafe archived path")
            need(not n.endswith("/../"),"Unsafe archive member")
        z.extractall(folder)
def verify_stage(folder):
    p=json.loads((folder/"provenance.json").read_text())
    need(p["sourceCommit"]==FIXTURE and p["sourceTree"]==FIXTURE_TREE and p["baseline"]==OLD and p["parent"]==JOINT and p["stagePaths"]==101,"Wrong archived exact source provenance")
    need(p["stageSHA256"]==STAGE_SHA and sha((folder/"stage.sha256").read_bytes())==STAGE_SHA,"Archived stage manifest drift")
    need(all(p[k] is False for k in ("artifactInputs","fullWorld","performanceMeasured","physicalDeviceVerified","releaseGatePass")),"Unexpected archived qualification")
    rows={}
    for line in (folder/"stage.sha256").read_text().splitlines():
        h,name=line.split("  ",1);path=folder/name;need(name.startswith("stage/") and path.is_file() and sha(path.read_bytes())==h,"Archived stage member drift "+name);rows[name]=h
    need(len(rows)==101 and set(rows)=={x.relative_to(folder).as_posix() for x in (folder/"stage").rglob("*") if x.is_file()},"Archived stage inventory drift")
    need(rows["stage/test/joint.js"]==p["bundles"]["joint"],"Archived joint bundle drift")
    return p
def verify_baseline(folder):
    r=json.loads((folder/"report.json").read_text());need(r["passed"] is False and list(r["arms"])==["baseline"] and r["arms"]["baseline"]["captures"]==list(LABELS) and not r["comparisons"],"Archive must be successful prefix only, no prior joint comparison")
    source=folder/"baseline";rows={};digests={}
    for label,rev in zip(LABELS,REVISIONS):
        c=json.loads((source/(label+".json")).read_text());q=c["state"];authority(q)
        v=q["view"];rt=q["runtime"];b=q["backend"];h=q["host"]
        need(not q["joint"] and v["w"]==390 and v["h"]==844 and v["width"]==780 and v["height"]==1688 and v["authority"]["dpr"]==2,"Wrong archived compact geometry")
        need(c["width"]==780 and c["height"]==1688 and c["projection"]==v["projection"] and c["revision"]==rt["revision"]==c["pose"]["revision"]==rev and c["pose"]["t"]==rev*(1000/60)/1000 and q["heldClock"]["callbacks"]==rev+1 and q["heldClock"]["budget"]==0,"Archived source phase/clock mismatch")
        need(rt["submitted"]==b["frames"]==rev+1 and h["publications"]==1 and c["gpuErrorFree"] and c["pose"]["media"]["power"]=="off","Archived host/backend acceptance or saved TV drift")
        need(rt["hitActions"]==c["hitActions"]==(1 if label=="compact-mug" else 0) and rt["independentMonitorActions"]==(0 if label=="compact-idle" else 1),"Archived actual trusted source input count")
        cmds=(source/(label+"-commands.json")).read_bytes();cs=json.loads(cmds)
        mon=[x for x in cs if x.get("kind")=="native-target-group"];crt=[x for x in cs if x.get("kind")=="projected-authored-target"];typed=[x for x in cs if x.get("kind")=="projected-authored-gesture"]
        need(len(mon)==3 and len(crt)==1 and crt[0]["key"]=="wii-crt" and len(typed)==(2 if label=="compact-mug" else 0),"Archived ordered actor scope")
        if typed:need([x["lane"] for x in typed]==[0,1] and all(x["gesture"]=="mug" and x["revision"]==rev for x in typed) and c["pose"]["sipPose"]["name"]=="left" and c["pose"]["sipPose"]["reach"]>0,"Archived original active mug source")
        need(img(source/(label+"-raw.png")).size==(780,1688) and sha(img(source/(label+"-raw.png")).tobytes())==c["rawSHA"] and sha(img(source/(label+"-compositor.png")).tobytes())==c["compositorSHA"],"Archived raw/compositor pixels drift")
        textures=c["textureRows"];need(len(textures)==len(typed)+1 and len(c["props"])==len(typed),"Archived actor texture inventory")
        need(textures[0]["kind"]=="screen" and (textures[0]["w"],textures[0]["h"])==(514,191),"Archived same screen atlas shape")
        for i,t in enumerate(textures):
            raw=(source/t["file"]).read_bytes();alpha=raw[3::4]
            need(len(raw)==t["w"]*t["h"]*4 and sha(raw)==t["sha"] and t["alphaOpaque"]==alpha.count(255) and t["alphaZero"]==alpha.count(0) and t["alphaPartial"]==len(alpha)-alpha.count(0)-alpha.count(255),"Archived exact actor texture bytes/alpha")
            if i:
                l,y,r,bottom=c["props"][i-1]["rect"];need(t["kind"]=="typed" and (t["w"],t["h"])==(r-l,bottom-y),"Archived typed lane extent")
        need([t["uploads"] for t in textures]==([4] if rev==5 else [10] if rev==15 else [20,5,5]),"Archived exact uploaded actor count")
        rows[label]=c;digests[label]={"revision":rev,"commandsSHA256":sha(cmds),"rawSHA":c["rawSHA"],"compositorSHA":c["compositorSHA"],"textures":[t["sha"] for t in textures],"uploads":[t["uploads"] for t in textures],"hostFloor":h["publications"],"backendAccepted":rt["submitted"]}
    return rows,digests
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--stage-zip",type=pathlib.Path,required=True);ap.add_argument("--baseline-zip",type=pathlib.Path,required=True);ap.add_argument("--work",type=pathlib.Path,required=True);ap.add_argument("--out",type=pathlib.Path,required=True);a=ap.parse_args();a.work.mkdir();a.out.mkdir()
    report={"passed":False,"baselineRerun":False,"scope":"archived exact successful compact prefix only; original source baseline vs actual joint Software SwiftShader; no cat/Wii/resize/physical/full qualification","stageArtifact":18386649492,"stageZipSHA":BASE_STAGE,"baselineArtifact":18387867318,"baselineZipSHA":BASE_EVIDENCE,"physicalDeviceVerified":False,"performanceMeasured":False,"comparisons":{},"jointCaptures":[],"errors":[]}
    def save():dump(a.out/"report.json",report)
    server=None
    try:
        stage=a.work/"stage";old=a.work/"old";extract(a.stage_zip,BASE_STAGE,stage);extract(a.baseline_zip,BASE_EVIDENCE,old)
        report["stageProvenance"]=verify_stage(stage);base,report["archivedVerified"]=verify_baseline(old);save()
        folder=a.out/"joint";folder.mkdir()
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str((stage/"stage").resolve())))
        threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1380,1024"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
            ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference");p=ctx.new_page();errors=[];foreign=[]
            ctx.add_init_script("if(location.protocol==='http:')localStorage.setItem('personalRealm.loungeTvPower','off')")
            p.on("pageerror",lambda e:errors.append(str(e)));p.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
            p.goto(origin+"/test/joint.html?diagnostic=1&softwareCorrectness=1&arm=joint",wait_until="domcontentloaded")
            p.wait_for_function("window.__NATIVE_READY===true || typeof window.__NATIVE_ERROR==='string'",timeout=45000,polling=100)
            need(p.evaluate("window.__NATIVE_READY===true"),"Actual joint startup HOLD "+str(p.evaluate("window.__NATIVE_ERROR")))
            q=snapshot(p);authority(q);need(q["joint"] and q["view"]["width"]==780 and q["view"]["height"]==1688 and q["pose"]["media"]["power"]=="off","Wrong joint compact arm")
            report["jointInitial"]=q;save()
            def cap(label):
                c=capture(p,folder,label);report["jointCaptures"].append(label);save()
                # No adjustment/retime: compare at this archived exact phase.
                row=compare(base[label],c,old/"baseline",folder,label);report["comparisons"][label]=row;save();need(row["pass"],"Actual strict prefix parity RED "+label)
                need(c["state"]["heldClock"]["callbacks"]==base[label]["state"]["heldClock"]["callbacks"] and c["state"]["host"]["publications"]==1,"Unmatched exact permits/host floor "+label)
            move(p,"cat-leave");cap("compact-idle")
            click(p,"monitor");need(snapshot(p)["runtime"]["independentMonitorActions"]==1,"Actual trusted monitor action");cap("compact-monitor")
            click(p,"mug-left");step(p,4);step(p,4)
            q=snapshot(p);need(q["runtime"]["revision"]==32 and q["pose"]["sipPose"] and q["backend"]["typedGestures"]["targetCount"]==2,"Actual joint exact original mug phase not present at archived permit")
            cap("compact-mug")
            report["jointFinal"]=snapshot(p);need(not errors and not foreign and not report["jointFinal"]["errors"],"Page or foreign request errors")
            ctx.close();browser.close()
        report["passed"]=True
    except Exception as e:report["errors"].append(repr(e));(a.out/"exception.txt").write_text(traceback.format_exc(),encoding="utf-8")
    finally:
        if server:server.shutdown();server.server_close()
        save();print(json.dumps({"passed":report["passed"],"captures":report["jointCaptures"],"errors":report["errors"],"comparisons":report["comparisons"]}),flush=True)
    return 0 if report["passed"] else 1
if __name__=="__main__":raise SystemExit(main())

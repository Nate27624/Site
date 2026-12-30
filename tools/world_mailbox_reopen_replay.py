"""Bounded actual headed Chrome reproduction of native mailbox close/reopen race.
Three exact pre-fix arms plus isolated candidate; no pacing or release claim.
"""
import argparse,hashlib,json,shutil,stat,subprocess,tempfile,traceback,zipfile
from pathlib import Path,PurePosixPath
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import server_for
from world_noon_stage import digest,manifest_bytes,parse_manifest,verify_stage,stage_path
from world_profile_stamp import stamp_world_profile

SOURCE="c8c23854380091491b6c894c20279cb451717239"
BASE="d87c41c2153c4cc8d6d5944eee2d387bb16f3577"
ZIP_SHA="ee0d9abb2a793dc48b793e63bcd72779820dc22a78423641cc5f0063660de79a"
STAGE_SHA="0cd3c2e98e7f5ad34d221cecbc1ff25824a52bd4156384639671e997ca809cc8"
BASE_SHA="8261867f325bc63dad29194d21e0f9d25ca10fc361d77ef23349114f1cfeba36"
ASSETS="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
BASE_BUILD="5d7282b3d73a754d30cf83657e016eb4ebd834d1bfb5bfbf417abc80bc37031c"
CURRENT_BUILD="051533735bbabdec47f9b6f7ed658a4d2acce805bd219264563a27912d6bbf93"

def stage(archive,out,repo,revision):
    assert digest(archive.read_bytes())==ZIP_SHA
    with zipfile.ZipFile(archive) as z:
        p=json.loads(z.read("provenance.json"));assert p["candidateSource"]==SOURCE and p["baseSource"]==BASE and p["candidateStageSha"]==STAGE_SHA and p["baseStageSha"]==BASE_SHA
        assert p["profileBuildSha256"]==CURRENT_BUILD and p["profileAssetsSha256"]==ASSETS
        names=z.namelist();assert len(names)==len(set(names))
        for prefix,dest,expected in (("original","base",BASE_SHA),("candidate","current",STAGE_SHA)):
            raw=z.read(prefix+"/stage.sha256");assert digest(raw)==expected
            files=parse_manifest(raw)
            assert len(files)==82 and {prefix+"/"+n for n in files}=={n for n in names if n.startswith(prefix+"/stage/") and not n.endswith("/")}
            for name,h in files.items():
                info=z.getinfo(prefix+"/"+name);assert not stat.S_ISLNK(info.external_attr>>16)
                data=z.read(info);assert digest(data)==h
                path=out/dest/stage_path(name);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
            (out/dest/"stage.sha256").write_bytes(raw);verify_stage(out/dest,expected)
    current=verify_stage(out/"current",STAGE_SHA)
    shutil.copytree(out/"current",out/"fixed")
    cmd=["node","node_modules/esbuild/bin/esbuild","labs/world/world.js","--bundle","--format=esm","--outfile="+str((out/"fixed/stage/test/world.js").resolve())]
    subprocess.run(cmd,cwd=repo,check=True)
    build,assets=stamp_world_profile(out/"fixed/stage")
    assert assets==ASSETS and build=="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
    (out/"fixed/stage.sha256").write_bytes(manifest_bytes(out/"fixed"))
    fixed=verify_stage(out/"fixed","1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4");assert fixed.keys()==current.keys()
    assert {k for k in current if current[k]!=fixed[k]}=={"stage/test/world.js","stage/test/index.html"}
    identity={"baseSource":BASE,"baseStage":BASE_SHA,"baseBuild":BASE_BUILD,
              "currentSource":SOURCE,"currentStage":STAGE_SHA,"currentBuild":CURRENT_BUILD,
              "fixedSource":revision,"fixedStage":digest((out/"fixed/stage.sha256").read_bytes()),"fixedBuild":build,
              "assetSet":assets,"stageFiles":82,"sourceArtifact":18263866173,"sourceArtifactSha":ZIP_SHA,
              "testOnly":True,"physicalDeviceVerified":False,"releaseGatePass":False}
    (out/"provenance.json").write_text(json.dumps(identity,indent=2)+"\n");print(json.dumps(identity),flush=True)
    return identity

PROBE=r"""(()=> {
 const records=[];window.mailRaceRecords=records;
 const find=()=>[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'))?.shadowRoot?.querySelector('dialog');
 const state=()=>({nativeOpen:!!find()?.open,moves:window.world?.moves??null,menu:!!window.world?.menuOpen,worldOpen:window.world?.mailboxState?.().open??null});
 function mark(name,e){const row={name,t:performance.now(),...state()};if(e)Object.assign(row,{target:e.composedPath?.()[0]?.nodeName??null,id:e.composedPath?.()[0]?.id??null,x:e.clientX,y:e.clientY,trusted:e.isTrusted});records.push(row);}
 const dialogIsMailbox=d=>d.matches('dialog[aria-labelledby="title"]')&&!!d.querySelector('#compose');
 for(const method of ['showModal','close']){
  const orig=HTMLDialogElement.prototype[method];
  HTMLDialogElement.prototype[method]=function(...args){
   if(!dialogIsMailbox(this))return orig.apply(this,args);
   mark(method+':before');try{return orig.apply(this,args);}finally{mark(method+':after');}
  };
 }
 const origDispatch=EventTarget.prototype.dispatchEvent;
 EventTarget.prototype.dispatchEvent=function(event){
  if(event.type!=='open-mailbox')return origDispatch.call(this,event);
  mark('open-mailbox:before');try{return origDispatch.call(this,event);}finally{mark('open-mailbox:after');}
 };
 document.addEventListener('pointerdown',e=>mark('document:pointerdown',e),true);
 document.addEventListener('pointerup',e=>mark('document:pointerup',e),true);
 window.attachMailRaceProbe=()=>{
  const dialog=find(),canvas=document.querySelector('canvas');if(!dialog||!canvas?.onpointerdown)throw Error('Missing mailbox or pointer handler');
  // Authored close listener is installed before this observer.
  dialog.addEventListener('close',e=>mark('close:event',e));
  const original=canvas.onpointerdown;
  canvas.onpointerdown=function(e){mark('canvas:before',e);try{return original.call(this,e);}finally{mark('canvas:after',e);}};
  window.mailRaceSnapshot=()=>({state:state(),records:records.slice()});
 };
})();"""

def summarize(records,hit):
    close=[i for i,r in enumerate(records) if r["name"]=="close:after" and not r["nativeOpen"]]
    if not close:return {"classification":"close-not-observed","staleLatchEvidence":False}
    i=close[0];after=records[i+1:]
    # Use actual trusted pointer event at intended scene point, not arbitrary
    # next motion. Compare to authoritative native state and close delivery.
    before=next((r for r in after if r["name"]=="canvas:before" and r.get("trusted") and abs(r.get("x",0)-hit[0])<=2 and abs(r.get("y",0)-hit[1])<=2),None)
    d=next((r for r in after if r["name"]=="document:pointerdown" and r.get("trusted") and abs(r.get("x",0)-hit[0])<=2 and abs(r.get("y",0)-hit[1])<=2),None)
    if not before:return {"classification":"no-canvas-target","staleLatchEvidence":False,"documentPointer":d}
    j=after.index(before);tail=after[j+1:]
    result=next((r for r in tail if r["name"]=="canvas:after"),None)
    dispatched=any(r["name"]=="open-mailbox:before" for r in tail[:tail.index(result)] if result) if result else False
    delivered=any(r["name"]=="close:event" for r in after[:j])
    stale=not before["nativeOpen"] and not before["worldOpen"] and not before["menu"] and not delivered and result is not None and result["moves"]==before["moves"] and not dispatched
    return {"classification":"stale-latch" if stale else "native-reopened" if dispatched and result and result["nativeOpen"] else "other",
            "staleLatchEvidence":stale,"canvasBefore":before,"canvasAfter":result,"documentPointer":d,"closeEventDeliveredBeforeHit":delivered,
            "dispatchedOpen":dispatched,"closeToPointerMs":round(before["t"]-records[i]["t"],3)}

def replay(stage_root,out,identity):
    report={"identity":identity,"headed":True,"physicalDeviceVerified":False,"releaseGatePass":False,"arms":[]}
    def save():out.write_text(json.dumps(report,indent=2)+"\n")
    w,h,dpr=1536,791,2.5;u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
    point=lambda x,y:(w/2+(x-672)*u,h/2+(y-378)*u)
    with tempfile.TemporaryDirectory(prefix="mail-reopen-") as tmp:
        site=Path(tmp)/"Site";site.mkdir()
        for n in ("base","current","fixed"):shutil.copytree(stage_root/n/"stage",site/n)
        server=server_for(Path(tmp));base=f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(channel="chrome",headless=False);report["browser"]=browser.version
                for label,folder,flags,build in (("d87-default","base","measure=1",BASE_BUILD),("c8-default","current","measure=1",CURRENT_BUILD),("fixed-default","fixed","measure=1",identity["fixedBuild"]),("c8-opt-in","current","measure=1&retain-avatar-damage&printer-changed-damage",CURRENT_BUILD)):
                    row={"arm":label,"trials":[],"errors":[],"network":[]};report["arms"].append(row);save()
                    ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
                    page=ctx.new_page();page.bring_to_front();page.add_init_script(PROBE)
                    page.on("pageerror",lambda e:row["errors"].append(str(e)))
                    page.on("response",lambda r:row["network"].append([r.url,r.status]) if r.status>=400 and not r.url.endswith("/favicon.ico") else None)
                    ctx.route("https://**/*",lambda route:route.abort())
                    try:
                        stage=site/folder/"test";m=json.loads((stage/"world.json").read_text())["mailMasks"]["mailbox"];l,t,ww,hh=m["box"];cw,ch=m["size"]
                        raw=(stage/"mailbox-hit.bin").read_bytes();hits=[(l+(i+.5)*ww/cw,t+(j+.5)*hh/ch) for j in range(2,ch-2) for i in range(2,cw-2) if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
                        hit=point(*min(hits,key=lambda xy:(xy[0]-732)**2+(xy[1]-668)**2))
                        page.goto(base+f"/Site/{folder}/test/?{flags}");page.wait_for_selector("canvas[data-ready]",timeout=90000)
                        assert page.locator('meta[name="realm-build"]').get_attribute("content")==build
                        assert page.locator('meta[name="realm-asset-set"]').get_attribute("content")==ASSETS
                        page.evaluate("attachMailRaceProbe()");dialog=page.get_by_role("dialog");close=page.get_by_role("button",name="Close mailbox")
                        page.mouse.click(*hit);expect(dialog).to_be_visible()
                        page.get_by_role("button",name="Write a letter").click();page.get_by_label("Subject").fill("Synthetic race probe");page.get_by_label("Letter").fill("This draft is local only.")
                        # Interleave immediate and control waits in one real page.
                        for index,delay in enumerate(("immediate","raf","immediate","50ms","immediate","immediate","raf","immediate","50ms","immediate","immediate","raf","immediate","50ms")):
                            assert page.evaluate("world.mailboxState().open")
                            # Eliminate moving button geometry as a confound.
                            page.wait_for_function("""()=>{const d=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose')).shadowRoot.querySelector('dialog');return getComputedStyle(d).opacity==='1'&&getComputedStyle(d).transform==='none'}""")
                            b=close.bounding_box();assert b
                            page.evaluate("mailRaceRecords.length=0")
                            page.mouse.click(b["x"]+b["width"]/2,b["y"]+b["height"]/2)
                            if delay=="raf":page.evaluate("new Promise(r=>requestAnimationFrame(()=>r()))")
                            elif delay=="50ms":page.wait_for_timeout(50)
                            page.mouse.click(*hit)
                            result=page.evaluate("mailRaceSnapshot()");opened=result["state"]["nativeOpen"]
                            row["trials"].append({"trial":index,"delay":delay,"opened":opened,"hit":hit,"summary":summarize(result["records"],hit),"records":result["records"]});save()
                            if not opened:
                                # Record failed trusted first attempt; recovery is
                                # only to enable the *next* independent trial.
                                page.wait_for_timeout(100);page.mouse.click(*hit);expect(dialog).to_be_visible()
                            else:expect(dialog).to_be_visible()
                        page.get_by_role("button",name="Drafts").click();assert page.get_by_label("Letter").input_value()=="This draft is local only."
                        close.click();expect(dialog).not_to_be_visible();page.wait_for_timeout(50)
                        trigger=page.get_by_role("button",name="Open mailbox");trigger.press("Enter");expect(dialog).to_be_visible()
                        focus=lambda:page.evaluate("""()=>{const h=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'));return {inner:h.shadowRoot.activeElement?.id??null,outer:document.activeElement?.getAttribute('aria-label')??null}}""")
                        initial=focus();assert initial["inner"]=="write",initial
                        page.keyboard.press("Tab");tabbed=focus();assert tabbed["inner"]=="close",tabbed
                        page.keyboard.press("Shift+Tab");assert focus()["inner"]=="write"
                        page.keyboard.press("Escape");expect(dialog).not_to_be_visible();restored=focus()
                        assert restored["outer"]=="Open mailbox",restored
                        page.wait_for_timeout(50);start=page.evaluate("world.moves");page.mouse.move(*point(650,350))
                        page.wait_for_function("n=>world.moves>n",arg=start)
                        row["keyboard"]={"initial":initial,"tab":tabbed,"escapeReturn":restored,"pointerResumed":True}
                        row["draftPreserved"]=True
                    except Exception as e:row["failure"]=str(e);row["traceback"]=traceback.format_exc()
                    finally:
                        row["summary"]={d:{"samples":sum(x["delay"]==d for x in row["trials"]),"opened":sum(x["delay"]==d and x["opened"] for x in row["trials"]),"staleLatch":sum(x["delay"]==d and x["summary"]["staleLatchEvidence"] for x in row["trials"])} for d in ("immediate","raf","50ms")}
                        print(label,row["summary"],"failure",row.get("failure"),flush=True);save();ctx.close()
                browser.close()
        finally:server.shutdown();server.server_close()
    base_rows=[r for r in report["arms"] if r["arm"]!="fixed-default"]
    fixed=next(r for r in report["arms"] if r["arm"]=="fixed-default")
    report["causalReproduced"]=any(x["summary"]["staleLatchEvidence"] for r in base_rows for x in r["trials"])
    report["fixedBehaviorPass"]=len(fixed["trials"])==14 and all(x["opened"] for x in fixed["trials"]) and not fixed.get("failure") and not fixed["errors"] and not fixed["network"] and fixed.get("draftPreserved") and bool(fixed.get("keyboard"))
    report["allArmsComplete"]=all(len(r["trials"])==14 and not r.get("failure") and not r["errors"] and not r["network"] for r in report["arms"])
    save()
    assert report["causalReproduced"] and report["fixedBehaviorPass"] and report["allArmsComplete"],{"causalReproduced":report["causalReproduced"],"fixedBehaviorPass":report["fixedBehaviorPass"],"allArmsComplete":report["allArmsComplete"]}

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("stage",type=Path);p.add_argument("report",type=Path);p.add_argument("--revision",required=True);a=p.parse_args()
    a.report.parent.mkdir(parents=True,exist_ok=True)
    identity=stage(a.archive,a.stage,Path.cwd().resolve(),a.revision)
    replay(a.stage,a.report,identity)

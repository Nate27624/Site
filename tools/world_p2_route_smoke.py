"""One headed Windows smoke of the exact p2 test package. No timing claim or deployment."""
import argparse, hashlib, json, shutil, stat, tempfile, traceback, zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, parse_qsl
from playwright.sync_api import sync_playwright, expect
from renderer_acceptance import server_for

SOURCE="c8c23854380091491b6c894c20279cb451717239"
ARTIFACT=18263866173
ZIP_SHA="ee0d9abb2a793dc48b793e63bcd72779820dc22a78423641cc5f0063660de79a"
STAGE_SHA="0cd3c2e98e7f5ad34d221cecbc1ff25824a52bd4156384639671e997ca809cc8"
BUILD="051533735bbabdec47f9b6f7ed658a4d2acce805bd219264563a27912d6bbf93"
ASSETS="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
WRAPPER_SHA="e3d7dcd593584b294689f4d2fb52fa85811c4fb8752801ca640e1c8762371d4d"
PROVENANCE_SHA="bf165485854a392261560141d077164bb00d4e966aec087d92a397a21516f9fb"
TARGET="test/?retain-avatar-damage&printer-changed-damage&measure=1"
sha=lambda d:hashlib.sha256(d).hexdigest()

def stage_exact(archive, site):
    assert sha(archive.read_bytes())==ZIP_SHA
    with zipfile.ZipFile(archive) as z:
        p=json.loads(z.read("provenance.json"))
        assert p["candidateSource"]==SOURCE and p["candidateStageSha"]==STAGE_SHA
        assert p["profileBuildSha256"]==BUILD and p["profileAssetsSha256"]==ASSETS
        raw=z.read("candidate/stage.sha256");assert sha(raw)==STAGE_SHA
        files={}
        for line in raw.decode().splitlines():
            h,n=line.split("  ",1);path=PurePosixPath(n)
            assert path.as_posix()==n and path.parts[0]=="stage" and len(path.parts)>1 and all(x not in ("",".","..") for x in path.parts)
            assert n not in files and len(h)==64;files[n]=h
        names=z.namelist();assert len(names)==len(set(names))
        assert len(files)==82 and {n for n in names if n.startswith("candidate/stage/") and not n.endswith("/")}=={"candidate/"+n for n in files}
        for n,h in files.items():
            e=z.getinfo("candidate/"+n);assert not stat.S_ISLNK(e.external_attr>>16)
            b=z.read(e);assert sha(b)==h,n
            dest=site/"p2"/Path(n).relative_to("stage");dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
        q={**p,"artifactId":ARTIFACT,"artifactZipSha256":ZIP_SHA,"candidateStageFileCount":82,
           "path":"/Site/p2/","resolvedPath":"/Site/p2/"+TARGET,"testOnly":True,"releaseGatePass":False,"strictVisualQualified":False,"physicalDeviceVerified":False,
           "existingPagesArtifactId":18256346203,"existingPagesZipSha256":"3f03dbd988cf49a4b2dbe7bbb7d561f2b218f7e71ae779a023e8c980fcb025fd",
           "existingPagesInventorySHA256":"cd791bad76bcf9c69063a107db4145c2f10de3b140d192ad0a5c3da965e15bce","existingFileCount":1932,
           "notes":["Exact staged c8 runtime/asset bytes; no windmill, portal or unrelated patch added.","Both damage experiments and opt-in measurement are explicit on entry.","Not a qualified release; strict timing/visual gates remain unresolved."]}
        target=TARGET.replace("&","&amp;")
        html='<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex">\n<title>Personal Realm test</title>\n<meta http-equiv="refresh" content="0;url='+target+'">\n<a href="'+target+'">Open the current performance test</a>\n'
        payload=html.encode();prov=(json.dumps(q,indent=2)+"\n").encode()
        assert sha(payload)==WRAPPER_SHA and sha(prov)==PROVENANCE_SHA
        (site/"p2/index.html").write_bytes(payload);(site/"p2/provenance.json").write_bytes(prov);(site/"p2/stage.sha256").write_bytes(raw)
        inventory={f.relative_to(site).as_posix():sha(f.read_bytes()) for f in site.rglob("*") if f.is_file()}
        assert inventory=={"p2/"+n.removeprefix("stage/"):h for n,h in files.items()}|{"p2/index.html":WRAPPER_SHA,"p2/provenance.json":PROVENANCE_SHA,"p2/stage.sha256":STAGE_SHA}
        return q,inventory

def main(archive,out):
    out.parent.mkdir(parents=True,exist_ok=True)
    report={"headed":True,"testOnly":True,"physicalDeviceVerified":False,"releaseGatePass":False,"checks":[],"errors":[],"networkFailures":[],"requests":[]}
    def save():out.write_text(json.dumps(report,indent=2)+"\n")
    with tempfile.TemporaryDirectory(prefix="p2-route-smoke-") as tmp:
        site=Path(tmp)/"Site";site.mkdir()
        p,inventory=stage_exact(archive,site)
        report["provenance"]=p;report["inventory"]=inventory;save()
        stage=site/"p2/test";world_map=json.loads((stage/"world.json").read_text())
        server=server_for(Path(tmp));base=f"http://127.0.0.1:{server.server_port}"
        w,h,dpr=1536,791,2.5
        u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
        point=lambda a,b:(w/2+(a-672)*u,h/2+(b-378)*u)
        report["viewport"]=[w,h,dpr]
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(channel="chrome",headless=False)
                ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,accept_downloads=True)
                page=ctx.new_page();page.bring_to_front();report["browser"]=browser.version
                page.on("pageerror",lambda e:report["errors"].append(str(e)))
                def response(r):
                    path=urlsplit(r.url).path
                    report["requests"].append({"path":path,"status":r.status})
                    if r.url.startswith(base) and path.endswith("/favicon.ico"):return
                    if not r.url.startswith(base+"/Site/p2/") or r.status>=400:report["networkFailures"].append([r.url,r.status])
                page.on("response",response)
                page.on("requestfailed",lambda r:report["networkFailures"].append([r.url,r.failure]))
                ctx.route("https://**/*",lambda route:route.abort())
                def wait(js,arg=None,timeout=8000):page.wait_for_function(js,arg=arg,polling=50,timeout=timeout)
                def check(name,detail=None):report["checks"].append({"name":name,"evidence":detail});save();print(name,"PASS",flush=True)
                def move(x,y):
                    before=page.evaluate("world.moves");page.mouse.move(*point(x,y));wait("n=>world.moves>n",before)
                try:
                    page.goto(base+"/Site/p2/",wait_until="domcontentloaded")
                    page.wait_for_url("**/Site/p2/test/?*",timeout=30000)
                    assert urlsplit(page.url).path=="/Site/p2/test/"
                    assert dict(parse_qsl(urlsplit(page.url).query,keep_blank_values=True))=={"retain-avatar-damage":"","printer-changed-damage":"","measure":"1"}
                    wait("document.querySelector('canvas[data-ready]')&&world.frames>=2",timeout=90000)
                    entry=page.evaluate("""()=>({build:document.querySelector('meta[name=realm-build]').content,assets:document.querySelector('meta[name=realm-asset-set]').content,canvases:document.querySelectorAll('canvas').length,hidden:document.hidden,retention:typeof world.avatarRetainedFrames==='number',printer:world.printerState(),profile:!!document.querySelector('#realm-performance')})""")
                    assert entry["build"]==BUILD and entry["assets"]==ASSETS and entry["canvases"]==1 and not entry["hidden"] and entry["retention"] and entry["printer"] and entry["profile"],entry
                    check("exact p2 nested entry and flags",entry)
                    move(650,350);wait("world.drive?.contact==='upper'&&world.drive.extension===1")
                    frames=[page.evaluate("world.drive.wheel.frame")]
                    for x in (665,680,695):
                        move(x,350);page.wait_for_timeout(90);frames.append(page.evaluate("world.drive.wheel.frame"))
                    assert len(set(frames))>1,frames
                    wait("world.drive?.energy===0");wheel=page.evaluate("world.drive.wheel.frame")
                    page.wait_for_timeout(180);assert page.evaluate("world.drive.wheel.frame")==wheel
                    check("wheels rolling and stationary",frames)
                    move(944.5939851370371,682.45801309825)
                    wait("world.depthOcclusion().groups.includes('lab-bench')&&world.depthOcclusion().maskedPixels>0")
                    depth=page.evaluate("world.depthOcclusion()")
                    assert 0<depth["maskedPixels"]<depth["scratchPixels"] and depth["avatarScratchPixels"]>0 and not depth["railIds"],depth
                    page.screenshot(path=str(out.parent/"p2-partial-furniture.jpg"),type="jpeg",quality=85)
                    check("partial furniture mask and actual screenshot",depth)
                    move(55,50);wait("world.depthOcclusion().maskedPixels===0")
                    check("clear depth control")
                    px,py=point(464,448);page.mouse.click(px,py);wait("world.mugState()?.name==='left'")
                    page.mouse.move(px+1,py);wait("world.mugState()?.holding&&world.mugState().contact>.9")
                    mug=page.evaluate("world.mugState()");assert mug["clearance"]>=2.24 and mug["distance"]<=22,mug
                    wait("world.mugState()===null");check("mug sip and return",mug)
                    scope=page.evaluate("world.telescope.age")
                    page.mouse.click(*point(620,284));page.mouse.move(*point(1000,400))
                    wait("world.journal.age<.5&&world.journal.active")
                    assert page.evaluate("world.telescope.age")>=scope
                    wait("world.journal.age>1.65");check("journal right page beside telescope")
                    meta=world_map["mailMasks"]["mailbox"];l,t,ww,hh=meta["box"];cw,ch=meta["size"];raw=(stage/"mailbox-hit.bin").read_bytes()
                    hits=[(l+(i+.5)*ww/cw,t+(j+.5)*hh/ch) for j in range(2,ch-2) for i in range(2,cw-2) if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
                    hit=min(hits,key=lambda xy:(xy[0]-732)**2+(xy[1]-668)**2)
                    page.mouse.click(*point(*hit));dialog=page.get_by_role("dialog");expect(dialog).to_be_visible()
                    assert page.evaluate("world.mailboxState().open")
                    page.get_by_role("button",name="Write a letter").click()
                    page.get_by_label("Recipient").fill("Synthetic recipient")
                    page.get_by_label("Subject").fill("Smoke test")
                    page.get_by_label("Letter").fill("Local draft only.")
                    assert "Unsent" in dialog.get_by_role("status").last.inner_text()
                    page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                    page.mouse.click(*point(*hit));expect(dialog).to_be_visible()
                    page.get_by_role("button",name="Drafts").click();assert page.get_by_label("Letter").input_value()=="Local draft only."
                    page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                    check("mailbox opens, local draft persists, closes")
                    host=page.locator("#daily-deep-dive");trigger=host.locator(".trigger");menu=host.locator("dialog");bounds=trigger.bounding_box()
                    page.mouse.move(bounds["x"]+bounds["width"]/2,bounds["y"]+bounds["height"]/2);expect(menu).to_be_visible()
                    wait("world.menuOpen===true&&world.drive===null")
                    wait("""()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')""")
                    expect(menu.locator(".dive-guide")).to_be_visible()
                    menu.locator("a.game").nth(1).hover()
                    wait("""()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.dive-guide').hasAttribute('data-reach-layer')""")
                    page.mouse.move(w-5,5);expect(menu).not_to_be_visible();wait("!world.menuOpen")
                    move(650,350);wait("world.drive?.contact==='upper'&&world.drive.extension===1")
                    check("Daily Dive guide and world handoff")
                    panel=page.locator("#realm-performance");panel.locator("summary").click();panel.get_by_role("button",name="Pause").click()
                    with page.expect_download() as dl:panel.get_by_role("button",name="Download JSON").click()
                    profile=json.loads(Path(dl.value.path()).read_text())
                    assert profile["context"]["urlPath"]=="/Site/p2/test/" and profile["context"]["build"]==BUILD and profile["context"]["assetSet"]==ASSETS,profile["context"]
                    captured=profile["attribution"]["interactions"]
                    assert {"dailyDive","mailbox"}<={i["name"] for i in captured if i["inputToNextRenderMs"] is not None},captured
                    (out.parent/"p2-profile.json").write_text(json.dumps(profile,indent=2)+"\n")
                    seen={x["path"] for x in report["requests"] if x["status"]<400}
                    assert {"/Site/p2/","/Site/p2/test/","/Site/p2/test/world.js","/Site/p2/test/world.json","/Site/p2/test/world-depth-alpha.bin","/Site/p2/assets/fonts/dynapuff-latin.woff2","/Site/p2/assets/game-icons/krillion.png"}<=seen,seen
                    assert not report["errors"] and not report["networkFailures"],report
                    check("local profiler identity, interactions, isolated assets",profile["context"])
                    report["pass"]=True
                except Exception as e:
                    report["pass"]=False;report["failure"]=str(e);report["traceback"]=traceback.format_exc();raise
                finally:
                    save();ctx.close();browser.close()
        finally:server.shutdown();server.server_close()

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("output",type=Path);a=p.parse_args();main(a.archive,a.output)

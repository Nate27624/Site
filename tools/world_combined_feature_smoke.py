"""Focused combined interaction smoke in actual headed Chrome.
Normal RAF, one page at a time, real input, exact nested preview entry.
Behavior checks are separate from deterministic strict raster gates.
"""
import json,shutil,sys,tempfile,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import server_for

stage_root,out=map(Path,sys.argv[1:3])
stage=stage_root/"stage"
world_map=json.loads((stage/"test/world.json").read_text())
native_probes=json.loads((stage_root/"depth-native-probes.json").read_text())
assert world_map["depthOcclusion"] and (stage/"test/world-depth-alpha.bin").is_file()
out.parent.mkdir(parents=True,exist_ok=True)
report={"headed":True,"physicalDeviceVerified":False,"behaviorOnly":True,"viewports":[],"failures":[]}
def save():out.write_text(json.dumps(report,indent=2)+"\n")
with tempfile.TemporaryDirectory(prefix="realm-combined-preview-") as d:
    site=Path(d)/"Site";site.mkdir()
    shutil.copytree(stage/"test",site/"preview")
    shutil.copytree(stage/"assets",site/"assets")
    server=server_for(Path(d));base=f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel="chrome",headless=False)
            report["browser"]=browser.version
            for native in native_probes:
                w,h,dpr=native["viewport"]
                row={"viewport":[w,h,dpr],"checks":[],"phaseFailures":[],"errors":[],"badResponses":[]};report["viewports"].append(row)
                ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
                page=ctx.new_page();page.bring_to_front()
                page.on("pageerror",lambda error:row["errors"].append(str(error)))
                page.on("response",lambda response:row["badResponses"].append([response.url,response.status]) if response.url.startswith(base) and response.status>=400 else None)
                ctx.route("https://**/*",lambda route:route.abort())
                u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
                point=lambda a,b:(w/2+(a-672)*u,h/2+(b-378)*u)
                def wait(js,arg=None,timeout=4000):
                    page.wait_for_function(js,arg=arg,polling=50,timeout=timeout)
                def check(name,detail=None):
                    row["checks"].append({"label":name,"evidence":detail});save();print(w,h,name,"PASS",flush=True)
                def shot(name):
                    page.screenshot(path=str(out.parent/f"combined-{w}-{name}.jpg"),type="jpeg",quality=75)
                def move(x,y):
                    start=page.evaluate("world.moves")
                    page.mouse.move(*point(x,y))
                    wait("(n)=>world.moves>n",start)
                def phase(name,fn):
                    try:fn()
                    except Exception as e:
                        row["phaseFailures"].append({"phase":name,"message":str(e),"traceback":traceback.format_exc()});save()
                        try:shot(name+"-failure")
                        except Exception:pass
                        # Keep testing independent interactions after a failure.
                        # Reload invalidates the previous profile; the phase
                        # failure and screenshot remain in the report.
                        page.reload();page.wait_for_selector("canvas[data-ready]")
                try:
                    page.goto(base+"/Site/preview/?measure=1")
                    page.wait_for_selector("canvas[data-ready]")
                    assert page.evaluate("!document.hidden && document.querySelectorAll('canvas').length===1")
                    entry=page.evaluate("({build:document.querySelector('meta[name=realm-build]').content,assets:document.querySelector('meta[name=realm-asset-set]').content,ready:document.querySelector('canvas').hasAttribute('data-ready')})")
                    assert entry=={"build":"5d7282b3d73a754d30cf83657e016eb4ebd834d1bfb5bfbf417abc80bc37031c","assets":"31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3","ready":True},entry
                    check("actual nested preview",entry)
                    def wheel():
                        move(650,350);wait("world.drive?.contact==='upper'&&world.drive.extension===1")
                        start=page.evaluate("world.drive.wheel.frame")
                        frames=[start]
                        for x in (665,680,695):
                            move(x,350);page.wait_for_timeout(90);frames.append(page.evaluate("world.drive.wheel.frame"))
                        assert len(set(frames))>1,frames
                        wait("world.drive?.energy===0");wheel=page.evaluate("world.drive.wheel.frame")
                        page.wait_for_timeout(180);assert page.evaluate("world.drive.wheel.frame")==wheel
                        shot("rolling");check("authored wheel contact, rolling, stationary",frames)
                        move(900,550);wait("world.drive?.extension===0&&world.drive.shadow?.dist>50")
                        move(1300,170);wait("world.drive?.extension===0&&world.drive.shadow===null")
                        move(650,350);wait("world.drive?.contact==='upper'&&world.drive.extension===1")
                        check("launch, open sky, landing",page.evaluate("world.drive"))
                    phase('wheel',wheel)
                    def depth():
                        evidence=[]
                        for probe in native["probes"]:
                            x,y=probe["native"]["axle"];move(x,y)
                            key="railIds" if probe["kind"]=="rail" else "groups"
                            wait("([key,id])=>{const p=world.depthOcclusion();return p.maskedPixels>0&&p[key].includes(id)}",[key,probe["id"]])
                            mask=page.evaluate("world.depthOcclusion()")
                            assert mask["scratchPixels"]+mask["avatarScratchPixels"]<=65536
                            evidence.append({"id":probe["id"],"mask":mask,"drive":page.evaluate("world.drive")})
                        assert sum(r["mask"]["avatarScratchPixels"]>0 and bool(r["drive"] and r["drive"]["extension"]>.001) for r in evidence)>=2,evidence
                        x,y=native["rearControl"]["native"]["axle"];move(x,y);wait("world.depthOcclusion().railIds.length===0")
                        move(55,50);wait("world.depthOcclusion().maskedPixels===0")
                        check("native depth targets and rear/clear controls",evidence)
                    phase('depth',depth)
                    def mugs():
                        for side,x in (("left",464),("right",550)):
                            px,py=point(x,448);page.mouse.click(px,py)
                            wait("name=>world.mugState()?.name===name",side)
                            page.mouse.move(px+1,py);page.mouse.move(px+2,py+1)
                            wait("world.mugState()?.holding&&world.mugState().contact>.9")
                            page.mouse.move(px+3,py-1)
                            assert page.evaluate("world.mugState()?.holding&&world.drive===null"),page.evaluate("world.mugState()")
                            state=page.evaluate("world.mugState()")
                            assert state["clearance"]>=2.24 and state["distance"]<=22,state
                            wait("world.mugState()===null")
                            move(780,474);check("mug "+side+" jitter and clean return",state)
                        page.get_by_role("button",name="Drink from the left coffee mug").press("Enter")
                        wait("world.mugState()?.holding");move(720,450);wait("world.mugState()===null")
                        check("keyboard mug and deliberate cancellation")
                    phase('mugs',mugs)
                    def journal():
                        for label,x,y in (("binding",593,281),("left page",570,282),("right page beside telescope",620,284)):
                            scope=page.evaluate("world.telescope.age")
                            page.mouse.click(*point(x,y));page.mouse.move(*point(1000,400))
                            wait("world.journal.age<.5&&world.journal.active")
                            assert page.evaluate("world.telescope.age")>=scope
                            shot("journal-"+label.split()[0])
                            wait("world.journal.age>1.65")
                        check("journal clicks turn; telescope not intercepted")
                    phase('journal',journal)
                    def mailbox():
                        meta=world_map["mailMasks"]["mailbox"];l,t,ww,hh=meta["box"];cw,ch=meta["size"]
                        raw=(stage/"test/mailbox-hit.bin").read_bytes()
                        hits=[(l+(i+.5)*ww/cw,t+(j+.5)*hh/ch) for j in range(2,ch-2) for i in range(2,cw-2)
                              if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
                        hit=min(hits,key=lambda xy:(xy[0]-732)**2+(xy[1]-668)**2)
                        page.mouse.click(*point(*hit));dialog=page.get_by_role("dialog");expect(dialog).to_be_visible()
                        assert page.evaluate("world.mailboxState().open")
                        page.get_by_role("button",name="Write a letter").click()
                        page.get_by_label("Recipient").fill("Synthetic test recipient")
                        page.get_by_label("Subject").fill("Synthetic test only")
                        page.get_by_label("Letter").fill("This draft stays in the isolated browser.")
                        assert "Unsent" in dialog.get_by_role("status").last.inner_text()
                        shot("mailbox")
                        page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                        page.mouse.click(*point(*hit));expect(dialog).to_be_visible()
                        page.get_by_role("button",name="Drafts").click()
                        assert page.get_by_label("Letter").input_value()=="This draft stays in the isolated browser."
                        page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                        check("mailbox real hit, local draft and fresh reopen")
                    phase('mailbox',mailbox)
                    def daily_dive():
                        host=page.locator("#daily-deep-dive");trigger=host.locator(".trigger");menu=host.locator("dialog")
                        bounds=trigger.bounding_box();x,y=bounds["x"]+bounds["width"]/2,bounds["y"]+bounds["height"]/2
                        page.mouse.move(x,y);expect(menu).to_be_visible()
                        wait("world.menuOpen===true&&world.drive===null")
                        wait("""()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')""")
                        guide=menu.locator(".dive-guide");expect(guide).to_be_visible()
                        choice=menu.locator("a.game").nth(1);choice.hover()
                        wait("""()=>{const s=document.querySelector('#daily-deep-dive').shadowRoot;return s.querySelector('.dive-guide').hasAttribute('data-reach-layer')}""")
                        shot("daily-dive")
                        page.mouse.move(w-5,5);expect(menu).not_to_be_visible()
                        wait("!world.menuOpen")
                        move(650,350);wait("world.drive?.contact==='upper'&&world.drive.extension===1")
                        check("Daily Dive guide visible, close and rolling world handoff")
                    phase('daily_dive',daily_dive)
                    def profile():
                        # Test screenshots above are evidence only, not pacing samples.
                        # Collect raw local profiler JSON after actual UI interactions.
                        panel=page.locator("#realm-performance");panel.locator("summary").click()
                        panel.get_by_role("button",name="Pause").click()
                        with page.expect_download() as dl:panel.get_by_role("button",name="Download JSON").click()
                        profile=json.loads(Path(dl.value.path()).read_text())
                        (out.parent/f"combined-{w}-profiler.json").write_text(json.dumps(profile,indent=2)+"\n")
                        captured=profile["attribution"]["interactions"]
                        assert {"dailyDive","mailbox"} <= {i["name"] for i in captured if i["inputToNextRenderMs"] is not None},captured
                        assert not row["errors"] and not row["badResponses"],row
                        check("local profiler interaction attribution preserved",captured)
                    phase('profile',profile)
                    row["pass"]=not row["phaseFailures"] and not row["errors"] and not row["badResponses"]
                    if not row["pass"]:report["failures"].append({"viewport":row["viewport"],"phases":row["phaseFailures"],"pageErrors":row["errors"],"badResponses":row["badResponses"]})
                except Exception as e:
                    row["pass"]=False;row["failure"]=str(e);report["failures"].append({"viewport":row["viewport"],"message":str(e),"traceback":traceback.format_exc()})
                    try:shot("failure")
                    except Exception:pass
                finally:
                    ctx.close();save()
            browser.close()
    finally:
        server.shutdown();server.server_close()
report["pass"]=not report["failures"] and len(report["viewports"])==len(native_probes) and all(r.get("pass") for r in report["viewports"])
save();assert report["pass"],report["failures"]

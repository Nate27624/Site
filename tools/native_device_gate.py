"""Strict native-static Chrome pacing gate, independent of the retired GPU graph.
Run by an engineering operator, not as a requirement for user feedback.
Hosted/emulated measurements never establish physical-device qualification.
"""
import argparse
import json
import platform
from pathlib import Path

from playwright.sync_api import sync_playwright
from renderer_acceptance import CATEGORIES, INIT, artifact, server_for, trace_end, travel
from renderer_acceptance_metrics import parse_trace, percentile
from device_gate import PROBE
from grade_device import _finite_nonnegative

MODE = "scene-v2-static-native-atlas-view"
PINNED_RUNTIME = {
    "54121962511c": "3608f0af3ffa3a1b87fdaca95140b44260c654cddde11cd0b450c6d2e22258d1",
    "66848c480d9c": "0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d",
}
PINNED_CSS = "b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969"


def artifact_matches(info, revision):
    return (revision in PINNED_RUNTIME and info.get("revision") == revision
            and info.get("main_sha256") == PINNED_RUNTIME[revision]
            and info.get("style_sha256") == PINNED_CSS)


def browser_signature(browser):
    gpu = browser.new_browser_cdp_session().send("SystemInfo.getInfo")["gpu"]
    return dict(chrome=browser.version, devices=gpu["devices"],
                featureStatus=gpu.get("featureStatus", {})), gpu
QUERY = ("view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene"
         "&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world"
         "&kitchenPresent=early-native-source&batch=" + MODE)
READY = """()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&
o.regions.length===5&&s.kitchenPresentationProgress?.earlyDirect===35&&o.regions.every(r=>!r.failed)&&
(innerWidth>=900?o.regions.every(r=>r.members>0)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39:
o.regions.every(r=>r.members===0&&r.atlasViews===0))}"""
STATE = """name=>{const s=document.querySelector('#layered-stage'),t=window.__realmAcceptance,
g=s.sceneV2Stats(),o=s.staticEffectCoordinatorStats(),now=performance.now(),p=document.querySelector('#layered-player');
performance.mark('realm-accept-'+name);
const gaps=t.times.slice(1).map((v,i)=>v-t.times[i]);t.times=[now];
const moves=t.movesX;t.movesX=[];
return {now,gaps,moves,moveCount:t.moves,hidden:t.hidden||document.hidden,lost:t.lost,
pointer:!!p&&!p.hidden&&p.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),
visibleAt:t.firstVisible,firstInput:t.firstMove,dimensions:[innerWidth,innerHeight,devicePixelRatio],
backend:g.backend,mode:g.mode,native:g.nativeSelected,active:g.active,failure:g.failure,graphPrepares:g.graphPrepares,
owners:o.sourceOwners,regions:o.regions.length,activeRegions:o.regions.filter(r=>r.members>0).length,
atlasViews:o.regions.reduce((n,r)=>n+r.atlasViews,0),regionFailures:o.regions.filter(r=>r.failed).length,
kitchen:s.kitchenPresentationProgress?.earlyDirect,
sceneMs:performance.getEntriesByName('realm-scene-painted').at(-1)?.startTime,
kitchenMs:performance.getEntriesByName('realm-kitchen-presented').at(-1)?.startTime}}"""
def state_ok(s, dimensions):
    wide = dimensions[0] >= 900
    return (s["dimensions"] == dimensions and s["backend"] == "native" and s["mode"] == MODE
            and s["native"] and not s["active"] and not s["failure"] and not s["graphPrepares"]
            and s["owners"] == 52 and s["regions"] == 5 and not s["regionFailures"]
            and s["activeRegions"] == (5 if wide else 0)
            and s["atlasViews"] == (39 if wide else 0) and s["kitchen"] == 35
            and not s["lost"] and not s["hidden"] and s["pointer"])

def assess(report):
    """Fail closed on incomplete measurements. Pacing is not panel scanout proof."""
    failures = []
    try:
        rounds, seconds, dimensions = report["rounds"], report["seconds"], report["dimensions"]
        if not artifact_matches(report["artifact"], report["expectedRevision"]):
            failures.append("wrong artifact")
        if type(report["headless"]) is not bool or report["physicalDeviceVerified"] is not False:
            failures.append("invalid provenance")
        signatures = report["sessions"]
        if ([x["trial"] for x in signatures] != list(range(rounds))
                or not signatures or not signatures[0]["signature"]["devices"]
                or not signatures[0]["signature"]["chrome"]
                or any(x["signature"] != signatures[0]["signature"] for x in signatures)):
            failures.append("missing or inconsistent browser sessions")
        if type(rounds) is not int or rounds < 4 or not _finite_nonnegative(seconds) or seconds < 15:
            failures.append("short protocol")
        if [(r["trial"],r["cache"]) for r in report["rows"]] != [(i,c) for i in range(rounds) for c in ("cold","warm")]:
            return failures + ["missing or out-of-order sessions"]
        for r in report["rows"]:
            label = f"{r['trial']}/{r['cache']}"
            s = r["startup"]
            if r["errors"] or not state_ok(s,dimensions):
                failures.append(label+" native startup")
            if (not _finite_nonnegative(s["sceneMs"],s["kitchenMs"],s["worstMs"],s["responseMs"])
                or max(s["sceneMs"],s["kitchenMs"]) > 3000 or s["worstMs"] > 100 or s["responseMs"] > 150):
                failures.append(label+" startup budget")
            for name in ("idle","move"):
                p,t = r["phases"][name],r["trace"][name]
                f=t["presentation"]
                if not state_ok(p,dimensions):
                    failures.append(label+" native state "+name)
                if (not _finite_nonnegative(p["seconds"],p["callbackP95"],p["worstMs"],
                        f["fps"],f["frames"],f["p95_ms"],f["worst_ms"])
                    or not seconds <= p["seconds"] <= seconds+1 or f["fps"]<58
                    or not f["frames"] or max(p["callbackP95"],f["p95_ms"])>20
                    or max(p["worstMs"],f["worst_ms"])>50):
                    failures.append(label+" pacing "+name)
                if name=="move":
                    latency=t["input_next_presentation_proxy"]["p95_ms"]
                    if (not _finite_nonnegative(p["sent"],p["trusted"],p["travelFraction"],latency)
                        or p["sent"]<55*p["seconds"] or p["trusted"]<30*p["seconds"]
                        or p["travelFraction"]<.24 or latency>34):
                        failures.append(label+" movement")
        return failures
    except (KeyError,TypeError,ValueError,OverflowError,ZeroDivisionError) as error:
        return failures+[f"invalid report: {type(error).__name__}"]

def sample(page,url,seconds):
    errors=[]; page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("response",lambda r:errors.append(f"{r.status} {r.url}") if r.status>=400 else None)
    page.on("requestfailed",lambda r:errors.append(f"{r.failure} {r.url}"))
    cdp=page.context.new_cdp_session(page);done=[]
    cdp.on("Tracing.tracingComplete",lambda e:done.append(e["stream"]))
    cdp.send("Tracing.start",{"categories":CATEGORIES,"transferMode":"ReturnAsStream"})
    page.goto(url,wait_until="domcontentloaded",timeout=120000)
    rect=page.locator("#layered-stage").bounding_box(timeout=60000)
    page.mouse.move(rect["x"]+.48*rect["width"],rect["y"]+.63*rect["height"])
    page.wait_for_function(READY,timeout=90000)
    page.wait_for_function("window.__realmAcceptance.firstVisible!==null",timeout=6000)
    startup=page.evaluate(STATE,"startup-stop")
    startup["worstMs"]=max(startup.pop("gaps"),default=None)
    startup["responseMs"]=startup["visibleAt"]-startup["firstInput"]
    startup.pop("moves")
    page.wait_for_timeout(1000)
    phases={}
    for phase in ("idle","move"):
        before=page.evaluate(STATE,phase+"-start")
        sent=0
        if phase=="idle":page.wait_for_timeout(seconds*1000)
        else:sent=travel(page,rect,[(.48,.63),(.61,.68),(.48,.63),(.35,.58),(.48,.63)]*max(1,round(seconds/2)),seconds)
        after=page.evaluate(STATE,phase+"-stop")
        intervals=after.pop("gaps");moves=after.pop("moves")
        after.update(seconds=(after["now"]-before["now"])/1000,sent=sent,
                    trusted=after["moveCount"]-before["moveCount"],
                    travelFraction=(max(moves)-min(moves))/rect["width"] if moves else 0,
                    callbackP95=percentile(intervals,.95),worstMs=max(intervals,default=None))
        phases[phase]=after
    trace=parse_trace(json.loads(trace_end(cdp,done,page))["traceEvents"],("startup","idle","move"))
    cdp.detach()
    return dict(startup=startup,phases=phases,trace=trace,errors=errors)

def run(a):
    dimensions=[709,775,2] if a.narrow else [1536,791,2.5]
    info=artifact(a.root)
    if not artifact_matches(info,a.expected_revision):
        raise ValueError(f"Built artifact does not match expected revision {a.expected_revision}: {info}")
    result=dict(artifact=info,expectedRevision=a.expected_revision,host=platform.platform(),headless=a.hosted,
                physicalDeviceVerified=False,rounds=a.rounds,seconds=a.seconds,dimensions=dimensions,
                rows=[],sessions=[])
    if a.out.exists():raise FileExistsError(a.out)
    server=server_for(a.root.resolve())
    try:
        with sync_playwright() as pw:
            for i in range(a.rounds):
                browser=pw.chromium.launch(channel="chrome",headless=a.hosted)
                try:
                    signature,gpu=browser_signature(browser)
                    result["sessions"].append(dict(trial=i,signature=signature))
                    # Retain the latest full details for existing inspection tools.
                    result["chrome"]=browser.version
                    result["gpu"]=gpu
                    context=browser.new_context(viewport={"width":dimensions[0],"height":dimensions[1]},device_scale_factor=dimensions[2])
                    context.add_init_script(INIT+";"+PROBE)
                    for cache in ("cold","warm"):
                        # A fresh page in the same context preserves the HTTP cache, but not document state.
                        page=context.new_page()
                        try:
                            row=sample(page,f"http://127.0.0.1:{server.server_port}/?{QUERY}",a.seconds)
                            row.update(trial=i,cache=cache)
                            result["rows"].append(row)
                            print(i,cache,row["trace"]["move"]["presentation"],flush=True)
                        finally:
                            page.close()
                            a.out.write_text(json.dumps(result,indent=2))
                finally:
                    browser.close()
        result["technicalFailures"]=assess(result)
    finally:
        server.shutdown();server.server_close()
        a.out.write_text(json.dumps(result,indent=2))
    return result

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,required=True);p.add_argument("--out",type=Path,required=True)
    p.add_argument("--expected-revision",choices=tuple(PINNED_RUNTIME),required=True)
    p.add_argument("--require-pass",action="store_true",help="Return nonzero if technical checks fail")
    p.add_argument("--rounds",type=int,default=4);p.add_argument("--seconds",type=int,default=15)
    p.add_argument("--narrow",action="store_true");p.add_argument("--hosted",action="store_true")
    a=p.parse_args()
    if a.rounds<1 or a.seconds<1:p.error("positive rounds and seconds required")
    r=run(a)
    print("Technical findings:",r["technicalFailures"])
    print("Physical device qualification: NOT ESTABLISHED by runner alone")
    if a.require_pass and r["technicalFailures"]:
        raise SystemExit(1)

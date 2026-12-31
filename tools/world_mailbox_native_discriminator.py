"""Diagnostic only: exact c75 world vs same native mailbox controller in isolated shell.
Never a release gate. Each arm launches clean headed Chrome; host order crossed.
"""
import argparse, gzip, hashlib, json, math, os, shutil, subprocess, tempfile, time, traceback
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, expect
from renderer_acceptance import server_for
from world_noon_stage import verify_stage

STAGE="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
BUILD="d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0"
ASSETS="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
PINS={"mailbox.js":"d3d71c54c4ac07dc4434c8a1f00c724de796627c","mailbox-view.js":"a93ccd2239f2d822b9394cbf047966ea90c5cab0","mailbox-drafts.js":"dbfb38bb8d94f46a45b7af1144a82800e6cb3707"}
W,H,DPR=1536,791,2.5
FIXTURE="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mailbox layout isolated diagnostic</title>
<style>body{margin:0;background:#222}#open{position:fixed;left:50%;top:80%;width:80px;height:44px}</style>
<button id="open" aria-label="Open mailbox">Open</button>
<script type="module">
import {initializeMailbox} from './mailbox.js';
const stage=new EventTarget();
const modal=initializeMailbox({stage,world:true});
const button=document.querySelector('#open');
button.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.button===0)stage.dispatchEvent(new Event('open-mailbox'))});
button.addEventListener('click',e=>{if(e.isTrusted&&e.detail===0)stage.dispatchEvent(new Event('open-mailbox'))});
window.__shellReady=!!modal;
</script>"""
sha=lambda data:hashlib.sha256(data).hexdigest()
git_blob=lambda data:hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
def fixture(site):
    sub=site/"fixture";sub.mkdir()
    for name,h in PINS.items():
        data=(Path("src/ui")/name).read_bytes()
        assert git_blob(data)==h,(name,h)
        (sub/name).write_bytes(data)
    (sub/"index.html").write_text(FIXTURE,encoding="utf-8")

# Wrapper installation never opens or queries layout before trusted input.
INIT=r"""(()=>{
const p={round:null,marks:[],frames:[],inputs:[]};window.__mb=p;
const mark=name=>{if(!p.round)return;const t=performance.now();p.marks.push({round:p.round,name,t});performance.mark('MB:'+p.round+':'+name)};
const dialogMatch=d=>d instanceof HTMLDialogElement&&d.getAttribute('aria-labelledby')==='title'&&!!d.querySelector('#compose');
const wrap=(proto,key,match,name)=>{const orig=proto[key];proto[key]=function(...args){if(!p.round||!match(this,args))return orig.apply(this,args);mark(name+':begin');try{return orig.apply(this,args)}finally{mark(name+':end')}}};
wrap(EventTarget.prototype,'dispatchEvent',(_,args)=>args[0]?.type==='open-mailbox','dispatch');
wrap(HTMLDialogElement.prototype,'showModal',dialogMatch,'modal');
wrap(Storage.prototype,'getItem',(_,args)=>args[0]==='personalrealm.mail.drafts.v1','legacy');
wrap(Element.prototype,'replaceChildren',e=>e.id==='list'&&!!e.getRootNode().querySelector?.('#compose'),'list');
document.addEventListener('pointerdown',e=>{if(!p.round||!e.isTrusted||e.button!==0)return;p.inputs.push({round:p.round,t:e.timeStamp,trusted:true});mark('pointer')},true);
p.observe=()=>{
 const host=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'));
 const d=host?.shadowRoot?.querySelector('dialog');if(!d||d.open)throw Error('Missing closed mailbox');
 const observer=new MutationObserver(()=>{
   if(!p.round||!d.open)return;mark('opened');const round=p.round;let n=0;
   function follow(t){if(p.round!==round)return;p.frames.push({round,t,world:window.world?.frames??null});
     if(n===0)mark('raf1');if(n===1)mark('raf2');if(++n<31)requestAnimationFrame(follow);else mark('raf31')}
   requestAnimationFrame(follow);
 });observer.observe(d,{attributeFilter:['open'],attributes:true});
};
})()"""
BASE_CATS={"blink.user_timing","devtools.timeline","cc","benchmark"}
DEEP_CATS={"disabled-by-default-devtools.timeline","disabled-by-default-devtools.timeline.invalidationTracking","disabled-by-default-blink.debug.layout","blink","gpu"}
def extract_round(events,round_name,p):
    prefix="MB:"+round_name+":"
    marks={}
    for e in events:
        if e.get("name","").startswith(prefix):
            k=e["name"][len(prefix):]
            assert k not in marks,("duplicate mark",k)
            marks[k]=e
    required=["pointer","dispatch:begin","legacy:begin","legacy:end","list:begin","list:end","modal:begin","modal:end","dispatch:end","opened","raf1","raf2","raf31"]
    assert all(k in marks for k in required),("missing trace marks",set(required)-marks.keys())
    ts=[marks[k]["ts"] for k in required];assert ts==sorted(ts),("mark order",ts)
    pid,tid=marks["pointer"]["pid"],marks["pointer"]["tid"]
    assert all((m["pid"],m["tid"])==(pid,tid) for m in marks.values())
    a,b=marks["modal:begin"]["ts"],marks["modal:end"]["ts"]
    lo,hi=marks["pointer"]["ts"],marks["raf31"]["ts"]
    def overlap(e,l,h):return max(0,min(h,e.get("ts",0)+e.get("dur",0))-max(l,e.get("ts",0)))/1000
    spans=[e for e in events if e.get("ph")=="X" and e.get("pid")==pid and e.get("tid")==tid and overlap(e,a,b)>0]
    layout=[e for e in spans if e.get("name")=="Layout"]
    assert layout,"Missing synchronous Layout trace"
    other=[{"name":e.get("name"),"pid":e.get("pid"),"tid":e.get("tid"),"atMs":(e["ts"]-lo)/1000,"dur":e.get("dur"),"args":e.get("args")} for e in events
             if lo<=e.get("ts",-1)<=hi and e.get("pid")==pid and any(w in e.get("name","").lower() for w in ("font","typeface","fallback","invalidat"))]
    inp=[v for v in p["inputs"] if v["round"]==round_name]
    fs=[v for v in p["frames"] if v["round"]==round_name]
    assert len(inp)==1 and inp[0]["trusted"] and len(fs)==31
    js_marks=[x for x in p["marks"] if x["round"]==round_name and x["name"]=="pointer"];assert len(js_marks)==1
    gaps=[y["t"]-x["t"] for x,y in zip(fs,fs[1:])];assert min(gaps)>0
    d=lambda x,y:(marks[y]["ts"]-marks[x]["ts"])/1000
    return {"trusted":True,"pointerCallbackLagMs":js_marks[0]["t"]-inp[0]["t"],"pointerToOpenedMs":d("pointer","opened"),"pointerToRaf1Ms":d("pointer","raf1"),
        "pointerToRaf2Ms":d("pointer","raf2"),"nativeModalMs":d("modal:begin","modal:end"),"dispatchMs":d("dispatch:begin","dispatch:end"),
        "legacyMs":d("legacy:begin","legacy:end"),"listReplaceMs":d("list:begin","list:end"),
        "layoutMs":sum(overlap(e,a,b) for e in layout),"layoutData":[e.get("args",{}) for e in layout],
        "followingP95Ms":sorted(gaps)[math.ceil(.95*len(gaps))-1],"followingWorstMs":max(gaps),"frames":fs,
        "candidateFontInvalidationEvents":other[:2000],"fontInvalidationEventCount":len(other),"rendererPidTid":[pid,tid]}
def fonts(session):
    session.send("DOM.enable");session.send("CSS.enable")
    root=session.send("DOM.getDocument",{"depth":-1,"pierce":True})["root"]
    def walk(n):
        yield n
        for key in ("children","shadowRoots","pseudoElements"):
            for ch in n.get(key,[]):yield from walk(ch)
    selector="h1,h2,p.lines,#write,#close,#list i,#status,#list b,#list small,nav button"
    hits=[]
    for n in walk(root):
        if n.get("nodeName")=="#document-fragment" and n.get("shadowRootType"):
            comp=session.send("DOM.querySelector",{"nodeId":n["nodeId"],"selector":"#compose"})["nodeId"]
            if comp:hits.append(n["nodeId"])
    assert len(hits)==1,hits
    ids=session.send("DOM.querySelectorAll",{"nodeId":hits[0],"selector":selector})["nodeIds"]
    assert len(ids)==11,len(ids)
    rows=[]
    for nid in ids:
        n=session.send("DOM.describeNode",{"nodeId":nid})["node"]
        style={x["name"]:x["value"] for x in session.send("CSS.getComputedStyleForNode",{"nodeId":nid})["computedStyle"]}
        used=session.send("CSS.getPlatformFontsForNode",{"nodeId":nid})["fonts"]
        assert used,(n["nodeName"],n.get("attributes"))
        rows.append({"tag":n["nodeName"],"attributes":n.get("attributes"),"fonts":used,"style":{k:style[k] for k in ("font-family","font-size","font-weight","line-height")}})
    return rows
def trial(pw,server,point,arm,cohort,out,visual=False):
    browser=pw.chromium.launch(channel="chrome",headless=False)
    ctx=None;events=[];done=[];errors=[];external=[]
    try:
        ctx=browser.new_context(viewport={"width":W,"height":H},device_scale_factor=DPR,reduced_motion="no-preference")
        def blocked(route):external.append(1);route.abort()
        ctx.route("https://**/*",blocked);ctx.route("http://**/*",lambda r:r.continue_() if r.request.url.startswith(server+"/") else blocked(r))
        page=ctx.new_page();page.add_init_script(INIT);page.on("pageerror",lambda e:errors.append(str(e)))
        url=server+("/Site/p2/test/?measure=1" if arm=="world" else "/fixture/")
        response=page.goto(url);assert response and response.ok and page.url==url
        page.bring_to_front()
        if arm=="world":
            page.wait_for_function("document.querySelector('canvas[data-ready]')&&world.frames>=2",timeout=90000)
            assert page.evaluate("document.querySelectorAll('canvas').length===1&&!document.hidden")
            # Exact safe mask point from existing verified native stage; no hit-test layout reads.
            x,y=point
            unit=min((W-2*max(8,min(26,W*.012)))/1344,H/862)
            click=(W/2+(x-672)*unit,H/2+(y-378)*unit)
        else:
            page.wait_for_function("window.__shellReady===true&&!document.hidden")
            click=(W*.5+40,H*.8+22)
        assert page.evaluate("""()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).every(k=>!k.startsWith("personalrealm.mail.drafts."))""")
        session=ctx.new_cdp_session(page)
        if not visual:
            page.evaluate("__mb.observe()")
            # Exact first-ready timing cohort (no font or modal geometry before open).
            # A pre-start target category inventory may be empty even when
            # Tracing.start accepts the known categories and emits their data.
            # Discovery is advisory; actual timing marks and Layout remain hard.
            available=set(session.send("Tracing.getCategories")["categories"])
            selected=BASE_CATS|(DEEP_CATS if cohort=="deep" else set())
            session.on("Tracing.dataCollected",lambda e:events.extend(e.get("value",[])))
            session.on("Tracing.tracingComplete",lambda e:done.append(True))
            session.send("Tracing.start",{"categories":",".join(sorted(selected)),"transferMode":"ReportEvents"})
            for name in ("first","reopen"):
                page.evaluate("name=>__mb.round=name",name)
                page.mouse.click(*click)
                if arm=="world":assert page.evaluate("world.mailboxState().open===true")
                page.wait_for_function("name=>__mb.frames.filter(x=>x.round===name).length===31",arg=name,polling=50,timeout=10000)
                page.evaluate("__mb.round=null")
                page.get_by_role("button",name="Close mailbox").click()
                page.wait_for_function("""()=>![...document.body.children].some(h=>h.shadowRoot?.querySelector('#compose')&&h.shadowRoot.querySelector('dialog').open)""")
                if arm=="world":page.wait_for_function("!world.mailboxState().open&&world.mailboxState().age>=2.5",timeout=10000)
                else:page.wait_for_timeout(2500)
            session.send("Tracing.end");deadline=time.monotonic()+15
            while not done and time.monotonic()<deadline:page.wait_for_timeout(50)
            assert done and not any(e.get("name")=="Screenshot" for e in events)
            with gzip.open(out/(arm+".trace.json.gz"),"wt",encoding="utf-8") as f:json.dump({"traceEvents":events},f,separators=(",",":"))
            p=page.evaluate("__mb")
            rows=[extract_round(events,name,p) for name in ("first","reopen")]
            if arm=="world":assert all(all(f["world"] is not None for f in r["frames"]) for r in rows)
            assert not errors,errors
            assert page.evaluate("""()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).every(k=>!k.startsWith("personalrealm.mail.drafts."))""")
            return {"arm":arm,"chrome":browser.version,"renderer":session.send("Browser.getVersion"),"cohort":cohort,"selectedCategories":sorted(selected),"advertisedCategories":sorted(available),"unadvertisedRequested":sorted(selected-available),
                    "rounds":rows,"externalRequestsBlocked":len(external),"noPrivateStorage":True}
        # Separate fresh visual process only after both timing processes: fresh authored UI reopen and normal keyboard/crop.
        page.get_by_role("button",name="Open mailbox").press("Enter")
        dialog=page.get_by_role("dialog");expect(dialog).to_be_visible()
        focus=page.evaluate("""()=>[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose')).shadowRoot.activeElement?.id""")
        assert focus=="write",focus
        page.keyboard.press("Tab")
        assert page.evaluate("""()=>[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose')).shadowRoot.activeElement?.id""")=="close"
        page.keyboard.press("Shift+Tab")
        page.wait_for_function("""()=>{const d=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose')).shadowRoot.querySelector('dialog');return getComputedStyle(d).opacity==='1'&&getComputedStyle(d).transform==='none'}""")
        # Fonts queried only now, when actual glyphs are laid out. Crop does not include scene or backdrop.
        font_rows=fonts(session)
        region=dialog.locator(".layout")
        geometry={k:dialog.locator(k).bounding_box() for k in ("header","article","#list","#write","#close",".layout")}
        # Compare authored opaque panel interior (not shadow/backdrop or borders).
        region.screenshot(path=str(out/(arm+".panel.png")),animations="disabled")
        page.keyboard.press("Escape");expect(dialog).not_to_be_visible()
        restored=page.evaluate("document.activeElement?.getAttribute('aria-label')")
        assert restored=="Open mailbox",restored
        assert not errors,errors
        assert page.evaluate("""()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).every(k=>!k.startsWith("personalrealm.mail.drafts."))""")
        if arm=="world":
            panel=page.locator("#realm-performance");panel.locator("summary").click();panel.get_by_role("button",name="Pause").click()
            with page.expect_download() as download:panel.get_by_role("button",name="Download JSON").click()
            profile=json.loads(Path(download.value.path()).read_text())
            assert profile["context"]["urlPath"]=="/Site/p2/test/" and profile["context"]["build"]==BUILD and profile["context"]["assetSet"]==ASSETS
            fingerprint={k:profile["context"][k] for k in ("urlPath","build","assetSet")}
        else:fingerprint=None
        return {"arm":arm,"geometry":geometry,"fonts":font_rows,"profileFingerprint":fingerprint,"externalRequestsBlocked":len(external),"noPrivateStorage":True}
    finally:
        if ctx:ctx.close()
        browser.close()

def main():
    ap=argparse.ArgumentParser();ap.add_argument("stage",type=Path);ap.add_argument("out",type=Path);ap.add_argument("--order",choices=("world-first","shell-first"),required=True);ap.add_argument("--cohort",choices=("base","deep"),required=True);args=ap.parse_args()
    args.out.mkdir(parents=True,exist_ok=True);out=args.out.resolve()
    stage=args.stage/"candidate";before=verify_stage(stage,STAGE);assert len(before)==85 and before["stage/test/world.js"]==BUILD
    provenance=json.loads((args.stage/"provenance.json").read_text());assert provenance["candidateBuild"]==BUILD and provenance["candidateAssets"]==ASSETS
    point=json.loads((args.stage/"points.json").read_text())["mailbox"]
    result={"diagnosticOnly":True,"physicalDeviceVerified":False,"releaseGatePass":False,"coldOsFontCacheVerified":False,"order":args.order,"cohort":args.cohort,"runnerJob":os.environ.get("GITHUB_JOB"),"runnerRun":os.environ.get("GITHUB_RUN_ID"),"runnerName":os.environ.get("RUNNER_NAME"),"trials":[],"failures":[]}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    try:
        with tempfile.TemporaryDirectory(prefix="modal-font-discriminator-") as d:
            site=Path(d);shutil.copytree(stage/"stage",site/"Site"/"p2");fixture(site)
            server=server_for(site);url=f"http://127.0.0.1:{server.server_port}"
            try:
                with sync_playwright() as pw:
                    for arm in (("world","shell") if args.order=="world-first" else ("shell","world")):
                        result["trials"].append(trial(pw,url,point,arm,args.cohort,out));save()
                    result["visual"]=[]
                    for arm in ("world","shell"):
                        result["visual"].append(trial(pw,url,point,arm,args.cohort,out,visual=True));save()
            finally:server.shutdown();server.server_close()
        assert verify_stage(stage,STAGE)==before
        a,b=[Image.open(out/(name+".panel.png")).convert("RGB") for name in ("world","shell")]
        assert a.size==b.size,(a.size,b.size)
        peak=max(v for _,v in ImageChops.difference(a,b).getextrema())
        world,shell=[next(x for x in result["visual"] if x["arm"]==name) for name in ("world","shell")]
        def relative(g):
            root=g[".layout"];return {k:[round(v["x"]-root["x"],3),round(v["y"]-root["y"],3),round(v["width"],3),round(v["height"],3)] for k,v in g.items()}
        same_geometry=relative(world["geometry"])==relative(shell["geometry"])
        same_fonts=world["fonts"]==shell["fonts"]
        timer_world,timer_shell=[next(x for x in result["trials"] if x["arm"]==name) for name in ("world","shell")]
        assert timer_world["chrome"]==timer_shell["chrome"] and timer_world["renderer"]==timer_shell["renderer"],"Unmatched version/renderer"
        assert timer_world["selectedCategories"]==timer_shell["selectedCategories"],"Unmatched trace categories"
        result["panelComparison"]={"peak":peak,"sameRelativeGeometry":same_geometry,"sameFonts":same_fonts}
        result["holdReasons"]=["No proof OS font cache was cold; host matrix review required", "No physical Windows evidence", "Isolated shell excludes world and cannot qualify as a release"]
        if args.cohort=="deep" and (not any(r["fontInvalidationEventCount"] for t in result["trials"] for r in t["rounds"])):
            result["holdReasons"].append("No attributable deep trace events; cannot claim font or invalidation cause")
        assert peak<=5 and same_geometry and same_fonts,result["panelComparison"]
        result["diagnosticComplete"]=True;result["causalFixQualified"]=False
    except Exception as e:
        result["failures"].append({"error":str(e),"traceback":traceback.format_exc()});raise
    finally:save()

if __name__=="__main__":main()

"""Test-only mailbox containment/focus A/B/C on unchanged exact integrated stage.
Timing cohort: no screenshots; visual cohort separately uses content witness and native
keyboard focus/trap/Escape/return, settled modal screenshot and mailbox hinge evidence.
No pre-opening or boot pre-layout. Fresh headed Chrome process per arm/trial.
"""
import argparse,base64,gzip,io,json,math,shutil,tempfile,time,traceback
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import server_for

p=argparse.ArgumentParser()
p.add_argument("stage_root",type=Path);p.add_argument("output",type=Path)
p.add_argument("--trials",type=int,default=6)
p.add_argument("--cohort",choices=("timing","visual"),default="timing")
args=p.parse_args();stage=args.stage_root/"stage";out=args.output
assert 1<=args.trials<=10
out.parent.mkdir(parents=True,exist_ok=True)
world_map=json.loads((stage/"test/world.json").read_text())
w,h,dpr=1536,791,2.5
u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
point=lambda x,y:(w/2+(x-672)*u,h/2+(y-378)*u)
meta=world_map["mailMasks"]["mailbox"];l,t,ww,hh=meta["box"];cw,ch=meta["size"]
raw=(stage/"test/mailbox-hit.bin").read_bytes()
hits=[(l+(i+.5)*ww/cw,t+(j+.5)*hh/ch) for j in range(2,ch-2) for i in range(2,cw-2)
      if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
hit=min(hits,key=lambda xy:(xy[0]-732)**2+(xy[1]-668)**2)
INIT=r"""(() => {
 const probe={round:null,active:false,records:[],events:[],longTasks:[],following:[],variant:MAIL_VARIANT,visual:VISUAL_COHORT};
 window.__mailColdProbe=probe;
 function mark(name){
   if(!probe.active)return;
   const full='mail-cold:'+probe.round+':'+name,t=performance.now();
   probe.records.push({round:probe.round,name,t,frames:window.world?.frames??null});
   performance.mark(full);
 }
 probe.arm=round=>{probe.round=round;probe.active=true};
 probe.disarm=()=>{probe.active=false};
 function wrap(proto,method,matches,name){
   const original=proto[method];
   proto[method]=function(...args){
     if(!probe.active||!matches.call(this,...args))return original.apply(this,args);
     if(method==='showModal'){
       mark('variant:begin');
       if(probe.variant==='contain'){
         this.style.contain='layout';this.querySelector('.layout').style.contain='layout';
       }else if(probe.variant==='focus')this.querySelector('#write').autofocus=true;
       if(probe.visual&&!this.querySelector('[data-test-witness]')){
         const w=document.createElement('span');w.setAttribute('data-test-witness','');w.setAttribute('aria-hidden','true');
         w.style.cssText='position:absolute;left:50%;top:50%;width:48px;height:48px;transform:translate(-50%,-50%);background:#ff00ee;pointer-events:none;z-index:2147483646';this.querySelector('article').append(w);
       }
       mark('variant:end');
     }
     mark(name+':begin');
     try{return original.apply(this,args)}
     finally{mark(name+':end')}
   }
 }
 const isMailbox=function(){return this.matches('dialog[aria-labelledby="title"]')&&!!this.querySelector('#compose')};
 const isList=function(){return this.id==='list'&&!!this.getRootNode()?.querySelector?.('#compose')};
 wrap(HTMLDialogElement.prototype,'showModal',isMailbox,'showModal');
 wrap(EventTarget.prototype,'dispatchEvent',function(event){return event.type==='open-mailbox'},'dispatch');
 wrap(Storage.prototype,'getItem',function(key){return key==='personalrealm.mail.drafts.v1'},'legacyRead');
 wrap(Element.prototype,'replaceChildren',isList,'listReplace');
 wrap(Element.prototype,'append',isList,'listAppend');
 document.addEventListener('pointerdown',e=>{
   if(!probe.active||!e.isTrusted)return;
   mark('pointerdown');
   probe.records.push({round:probe.round,name:'pointerTimestamp',t:e.timeStamp,processingAt:performance.now()});
 },true);
 // Observe only the one modal, once it has been inserted by the real app.
 probe.observe=()=>{
   const host=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'));
   const dialog=host?.shadowRoot?.querySelector('dialog');
   if(!dialog)throw Error('Missing actual mailbox dialog');
   const observer=new MutationObserver(()=>{
     if(dialog.open&&probe.active){
       mark('mutationOpened');const round=probe.round;
       let n=0;
       const follow=stamp=>{
         if(!probe.active||round!==probe.round)return;
         probe.following.push({round,stamp,frames:window.world?.frames??null});
         if(n===0)mark('firstObserverRAF');if(n===1)mark('secondObserverRAF');
         if(++n<31)requestAnimationFrame(follow);else mark('followingRAF:end');
       };requestAnimationFrame(follow);
     }
   });
   observer.observe(dialog,{attributes:true,attributeFilter:['open']});
 };
 if(PerformanceObserver.supportedEntryTypes.includes('event')){
   new PerformanceObserver(list=>{for(const e of list.getEntries())probe.events.push({name:e.name,start:e.startTime,duration:e.duration,processingStart:e.processingStart,processingEnd:e.processingEnd,interactionId:e.interactionId})}).observe({type:'event',durationThreshold:16});
 }
 if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
   new PerformanceObserver(list=>{for(const e of list.getEntries())probe.longTasks.push({start:e.startTime,duration:e.duration})}).observe({type:'longtask'});
 }
})();"""

def event_summary(events,round):
    prefix=f"mail-cold:{round}:"
    marks={e["name"][len(prefix):]:e for e in events if e.get("name","").startswith(prefix) and "ts" in e}
    needed=("pointerdown","dispatch:begin","dispatch:end","legacyRead:begin","legacyRead:end",
            "listReplace:begin","listReplace:end","listAppend:begin","listAppend:end","variant:begin","variant:end",
            "showModal:begin","showModal:end","mutationOpened","firstObserverRAF","secondObserverRAF","followingRAF:end")
    missing=set(needed)-set(marks)
    assert not missing,("missing trace marks",round,missing)
    click=marks["pointerdown"];pid,tid=click["pid"],click["tid"]
    def delta(a,b):return round_ms((marks[b]["ts"]-marks[a]["ts"])/1000)
    def phase(a,b):
        lo,hi=marks[a]["ts"],marks[b]["ts"]
        # Individual event type totals may overlap each other. Separate
        # renderer-main and raster/compositor threads; never sum as wall time.
        selected=[e for e in events if e.get("ph")=="X" and e.get("pid")==pid and e.get("tid")==tid
                 and isinstance(e.get("dur"),(int,float)) and e.get("ts",0)<hi and e.get("ts",0)+e.get("dur",0)>lo]
        observed=("EventDispatch","FunctionCall","Layout","UpdateLayoutTree","Paint","PrePaint","Layerize","ParseHTML","RunTask","V8.GC","GC")
        result={}
        for name in observed:
            rows=[e for e in selected if e.get("name")==name or (name in ("V8.GC","GC") and e.get("name","").startswith(name))]
            durations=[max(0,min(hi,e["ts"]+e["dur"])-max(lo,e["ts"]))/1000 for e in rows]
            result[name]={"count":len(rows),"overlapMs":round_ms(sum(durations)),"largestMs":round_ms(max(durations,default=0))}
            if name=="Layout":result[name]["layoutData"]=[e.get("args",{}).get("beginData",{}) for e in rows]
        return result
    return {"round":round,"pid":pid,"tid":tid,"inputToDispatchMs":delta("pointerdown","dispatch:begin"),
            "dispatchMs":delta("dispatch:begin","dispatch:end"),"variantApplyMs":delta("variant:begin","variant:end"),"legacyReadMs":delta("legacyRead:begin","legacyRead:end"),
            "listDOMMs":delta("listReplace:begin","listAppend:end"),"showModalMs":delta("showModal:begin","showModal:end"),
            "dispatchBeforeShowModalMs":delta("dispatch:begin","showModal:begin"),
            "dispatchAfterShowModalMs":delta("showModal:end","dispatch:end"),
            "inputToMutationCheckpointMs":delta("pointerdown","mutationOpened"),
            "inputToFirstObserverRAFMs":delta("pointerdown","firstObserverRAF"),
            "inputToSecondObserverRAFMs":delta("pointerdown","secondObserverRAF"),
            "dispatchRendererMain":phase("dispatch:begin","dispatch:end"),
            "showModalRendererMain":phase("showModal:begin","showModal:end"),
            "postDispatchToSecondRAFRendererMain":phase("dispatch:end","secondObserverRAF")}
def round_ms(v):return round(v,3)


def raf_following(probe,round_name):
    samples=[x for x in probe["following"] if x["round"]==round_name]
    assert len(samples)==31,(round_name,len(samples))
    gaps=[b["stamp"]-a["stamp"] for a,b in zip(samples,samples[1:])]
    advance=[b["frames"]-a["frames"] for a,b in zip(samples,samples[1:])]
    assert min(gaps)>0 and min(advance)>0,(gaps,advance)
    g=sorted(gaps);return {"gapsMs":gaps,"p50Ms":round_ms(g[14]),"p95Ms":round_ms(g[math.ceil(.95*len(g))-1]),"worstMs":round_ms(g[-1]),"worldFrameAdvances":advance}
def witness_pixels(im):
    r,g,b=im.convert("RGB").split()
    mask=ImageChops.multiply(ImageChops.multiply(r.point(lambda n:255 if n>=210 else 0),g.point(lambda n:255 if n<=45 else 0)),b.point(lambda n:255 if n>=190 else 0))
    return mask.histogram()[255]
def witness_response(events,round_name):
    mark=lambda n:next(e["ts"] for e in events if e.get("name")==f"mail-cold:{round_name}:{n}")
    entered,opened,end=mark("pointerdown"),mark("dispatch:end"),mark("followingRAF:end")
    shots=sorted((e["ts"],e.get("args",{}).get("snapshot")) for e in events if e.get("name")=="Screenshot" and e.get("args",{}).get("snapshot"))
    before=[(t,s) for t,s in shots if t<entered];after=[(t,s) for t,s in shots if opened<=t<=end+250000]
    assert before and after,("missing trace screenshots",len(before),len(after))
    prior=Image.open(io.BytesIO(base64.b64decode(before[-1][1])))
    assert witness_pixels(prior)<4,"witness already visible before input"
    for t,s in after:
        count=witness_pixels(Image.open(io.BytesIO(base64.b64decode(s))))
        if count>=12:return {"inputToVisibleContentWitnessMs":round_ms((t-entered)/1000),"witnessPixels":count,"beforeJpeg":before[-1][1],"witnessJpeg":s}
    raise AssertionError("no visible content witness")
def focus_state(page):
    return page.evaluate("""()=>{const h=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'));return {inner:h.shadowRoot.activeElement?.id??null,outer:document.activeElement?.getAttribute('aria-label')??null}}""")
def visual_keyboard(page,name):
    # Remove the test witness after the trace before comparing authored UI.
    page.evaluate("""()=>{const h=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'));h.shadowRoot.querySelector('[data-test-witness]')?.remove();window.__mailColdProbe.visual=false}""")
    trigger=page.get_by_role("button",name="Open mailbox")
    # Resting and active hinge evidence uses real CSS/world animation after
    # all performance tracing; this captures an isolated part of the scene.
    x0,y0=point(l,t);x1,y1=point(l+ww,t+hh)
    clip={"x":max(0,x0),"y":max(0,y0),"width":min(w,x1)-max(0,x0),"height":min(h,y1)-max(0,y0)}
    pre=Image.open(io.BytesIO(page.screenshot(clip=clip))).convert("RGB")
    trigger.press("Enter");dialog=page.get_by_role("dialog");expect(dialog).to_be_visible()
    active=focus_state(page);assert active["inner"]=="write",active
    page.wait_for_function("""()=>{const h=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'));const d=h.shadowRoot.querySelector('dialog');return getComputedStyle(d).opacity==='1'&&getComputedStyle(d).transform==='none'}""",polling=50)
    dialog.screenshot(path=str(out.parent/(name+".modal.png")))
    geometry={k:dialog.locator(k).bounding_box() for k in ("header","article","#list","#write","#close",".layout")}
    geometry["dialog"]=dialog.bounding_box()
    page.keyboard.press("Tab");tabbed=focus_state(page);assert tabbed["inner"]=="close",tabbed
    page.keyboard.press("Shift+Tab");assert focus_state(page)["inner"]=="write"
    cycle=[]
    for _ in range(8):
        page.keyboard.press("Tab");cycle.append(focus_state(page))
    # Native dialog focus remains within its shadow-root controls; compare
    # actual order with the unchanged control instead of fabricating a trap.
    assert all(x["inner"] is not None for x in cycle),cycle
    page.keyboard.press("Escape");expect(dialog).not_to_be_visible()
    restored=focus_state(page);assert restored["outer"]=="Open mailbox",restored
    age=page.evaluate("world.mailboxState().age")
    assert age is not None
    # Reopen quickly using keyboard then close before motion settles, so the
    # active hinge crop is not contaminated by the modal backdrop.
    trigger.press("Enter");expect(dialog).to_be_visible();page.keyboard.press("Escape");expect(dialog).not_to_be_visible()
    page.wait_for_function("world.mailboxState().age>=.45",polling=30)
    active_age=page.evaluate("world.mailboxState().age")
    active_image=Image.open(io.BytesIO(page.screenshot(clip=clip))).convert("RGB")
    page.wait_for_function("world.mailboxState().age>=2.5",polling=100)
    after=Image.open(io.BytesIO(page.screenshot(clip=clip))).convert("RGB")
    mean=lambda a,b:sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
    hinge={"activeAge":active_age,"activeVsRestMean":mean(pre,active_image),"settledVsRestMean":mean(pre,after)}
    assert active_age<2.1 and hinge["activeVsRestMean"]>1,hinge
    active_image.save(out.parent/(name+".hinge.png"));pre.save(out.parent/(name+".rest.png"));after.save(out.parent/(name+".after.png"))
    return {"initial":active,"tab":tabbed,"focusCycle":cycle,"escapeReturn":restored,"geometry":geometry,"hinge":hinge}
report={"headed":True,"physicalDeviceVerified":False,"screenshotCapture":args.cohort=="visual","viewport":[w,h,dpr],"cohort":args.cohort,
    "traceCaveat":"Fresh browser per trial, actual native dialog focus and trusted clicks. Timing cohort has no screenshots. Visible content witness and screenshots are separate visual cohort. RAF observers are not physical presentation.","trials":[],"failures":[]}
variants=("control","contain","focus")
orders=[variants,tuple(reversed(variants)),("contain","focus","control"),("control","focus","contain"),("focus","control","contain"),("contain","control","focus")]
with tempfile.TemporaryDirectory(prefix="mail-layout-ab-") as d:
    site=Path(d)/"Site";site.mkdir();shutil.copytree(stage/"test",site/"preview");shutil.copytree(stage/"assets",site/"assets")
    server=server_for(Path(d));url=f"http://127.0.0.1:{server.server_port}/Site/preview/?measure=1"
    try:
        with sync_playwright() as pw:
            for trial in range(args.trials):
                for variant in orders[trial%len(orders)]:
                    browser=pw.chromium.launch(channel="chrome",headless=False)
                    ctx=None
                    try:
                        ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
                        page=ctx.new_page();page.bring_to_front()
                        page.add_init_script(INIT.replace("MAIL_VARIANT",json.dumps(variant)).replace("VISUAL_COHORT",json.dumps(args.cohort=="visual")))
                        ctx.route("https://**/*",lambda route:route.abort())
                        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                        session=ctx.new_cdp_session(page);events=[];done=[]
                        session.on("Tracing.dataCollected",lambda value:events.extend(value.get("value",[])))
                        session.on("Tracing.tracingComplete",lambda value:done.append(True))
                        categories="blink.user_timing,devtools.timeline,v8,cc,benchmark"
                        if args.cohort=="visual":categories+=",disabled-by-default-devtools.screenshot"
                        session.send("Tracing.start",{"categories":categories,"transferMode":"ReportEvents"})
                        page.goto(url);page.wait_for_selector("canvas[data-ready]")
                        assert page.evaluate("!document.hidden&&document.querySelectorAll('canvas').length===1")
                        page.evaluate("__mailColdProbe.observe()")
                        focus=[]
                        for round_name in ("first","reopen"):
                            page.evaluate("r=>__mailColdProbe.arm(r)",round_name)
                            page.mouse.click(*point(*hit))
                            dialog=page.get_by_role("dialog");expect(dialog).to_be_visible()
                            assert page.evaluate("world.mailboxState().open")
                            page.wait_for_function("r=>__mailColdProbe.following.filter(x=>x.round===r).length===31",arg=round_name,polling=50,timeout=7000)
                            page.wait_for_timeout(100);page.evaluate("__mailColdProbe.disarm()")
                            # Trusted scene opening dispatches on pointerdown, before subsequent
                            # mouseup/default focus behavior. Native keyboard-open focuses Write;
                            # pointer focus can differ. Record it after the timed interval and
                            # require the variants to match the unmodified control below.
                            focus.append(focus_state(page))
                            page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                            page.wait_for_function("!world.mailboxState().open&&world.mailboxState().age>=2.5",polling=100,timeout=8000)
                        session.send("Tracing.end")
                        deadline=time.monotonic()+10
                        while not done and time.monotonic()<deadline:page.wait_for_timeout(100)
                        assert done,"Tracing completion missing"
                        probe=page.evaluate("__mailColdProbe")
                        panel=page.locator("#realm-performance");panel.locator("summary").click();panel.get_by_role("button",name="Pause").click()
                        with page.expect_download() as dl:panel.get_by_role("button",name="Download JSON").click()
                        profile=json.loads(Path(dl.value.path()).read_text())
                        assert profile["context"]["urlPath"]=="/Site/preview/" and profile["context"]["build"]=="5d7282b3d73a754d30cf83657e016eb4ebd834d1bfb5bfbf417abc80bc37031c" and profile["context"]["assetSet"]=="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
                        captures=[x for x in profile["attribution"]["interactions"] if x["name"]=="mailbox"]
                        assert len(captures)==2 and all(x["inputToNextRenderMs"] is not None for x in captures),captures
                        name=f"mail-layout-{args.cohort}-{variant}-{trial}"
                        visible=[]
                        if args.cohort=="visual":
                            for round_name in ("first","reopen"):
                                evidence=witness_response(events,round_name)
                                for field,suffix in (("beforeJpeg","before"),("witnessJpeg","witness")):(out.parent/f"{name}-{round_name}-{suffix}.jpg").write_bytes(base64.b64decode(evidence.pop(field)))
                                visible.append(evidence)
                            for event in events:
                                if event.get("name")=="Screenshot" and event.get("args",{}).get("snapshot"):event["args"]["snapshot"]="omitted; selected evidence stored separately"
                        with gzip.open(out.parent/(name+".trace.json.gz"),"wt",encoding="utf-8") as f:json.dump({"traceEvents":events},f,separators=(",",":"))
                        (out.parent/(name+".profile.json")).write_text(json.dumps(profile,indent=2)+"\n")
                        result={"variant":variant,"trial":trial,"browser":browser.version,"profileContext":profile["context"],"interactions":captures,
                                "timings":[event_summary(events,r) for r in ("first","reopen")],"following":[raf_following(probe,r) for r in ("first","reopen")],"focus":focus,"visible":visible,"probe":probe,"errors":errors}
                        if args.cohort=="visual":result["keyboardVisual"]=visual_keyboard(page,name)
                        report["trials"].append(result);out.write_text(json.dumps(report,indent=2)+"\n")
                        print(variant,trial,[(x["round"],x["dispatchMs"],x["showModalMs"],x["showModalRendererMain"]["Layout"]["overlapMs"]) for x in result["timings"]],result["following"][0]["p95Ms"],flush=True)
                        assert not errors,errors
                    except Exception as e:
                        report["failures"].append({"variant":variant,"trial":trial,"error":str(e),"traceback":traceback.format_exc()})
                        out.write_text(json.dumps(report,indent=2)+"\n");print(variant,trial,"FAILED",str(e),flush=True)
                    finally:
                        if ctx:ctx.close()
                        browser.close()
    finally:server.shutdown();server.server_close()
def statistics(values):
    ordered=sorted(values)
    if not ordered:return {"count":0,"samples":[]}
    return {"count":len(ordered),"samples":values,"p50":round_ms((ordered[(len(ordered)-1)//2]+ordered[len(ordered)//2])/2),
            "p95":round_ms(ordered[math.ceil(.95*len(ordered))-1]),"worst":round_ms(ordered[-1])}
report["summary"]={}
for variant in variants:
    rows=[x for x in report["trials"] if x["variant"]==variant]
    report["summary"][variant]={}
    for i,round_name in enumerate(("first","reopen")):
        partial=[r["timings"][i]["showModalRendererMain"]["Layout"]["layoutData"] for r in rows]
        vals={"dispatchMs":statistics([r["timings"][i]["dispatchMs"] for r in rows]),
              "showModalMs":statistics([r["timings"][i]["showModalMs"] for r in rows]),
              "layoutMs":statistics([r["timings"][i]["showModalRendererMain"]["Layout"]["overlapMs"] for r in rows]),
              "firstObserverRAFMs":statistics([r["timings"][i]["inputToFirstObserverRAFMs"] for r in rows]),
              "followingP95Ms":statistics([r["following"][i]["p95Ms"] for r in rows]),
              "followingWorstMs":statistics([r["following"][i]["worstMs"] for r in rows]),
              "layoutData":partial}
        if args.cohort=="visual":vals["visibleWitnessMs"]=statistics([r["visible"][i]["inputToVisibleContentWitnessMs"] for r in rows])
        # EventTiming is thresholded to >=16ms; absence is not zero.
        durations=[]
        for r in rows:
            start=next(x["t"] for x in r["probe"]["records"] if x["round"]==round_name and x["name"]=="pointerTimestamp")
            matched=[e["duration"] for e in r["probe"]["events"] if e["name"]=="pointerdown" and abs(e["start"]-start)<2]
            durations.append(max(matched) if matched else None)
        vals["pointerEventTiming"]=durations
        report["summary"][variant][round_name]=vals
report["pointerFocusParity"]=[]
for trial in range(args.trials):
    control=next((x for x in report["trials"] if x["trial"]==trial and x["variant"]=="control"),None)
    if not control:continue
    for variant in ("contain","focus"):
        row=next((x for x in report["trials"] if x["trial"]==trial and x["variant"]==variant),None)
        if not row:continue
        result={"variant":variant,"trial":trial,"control":control["focus"],"observed":row["focus"],"accepted":row["focus"]==control["focus"]}
        report["pointerFocusParity"].append(result)
        if not result["accepted"]:report["failures"].append({"pointerFocusParity":result})
print(json.dumps(report["summary"],indent=2),flush=True)
if args.cohort=="visual":
    report["visualParity"]=[]
    for trial in range(args.trials):
        control=next((x for x in report["trials"] if x["trial"]==trial and x["variant"]=="control"),None)
        if not control:continue
        base=Image.open(out.parent/f"mail-layout-visual-control-{trial}.modal.png").convert("RGB")
        for variant in ("contain","focus"):
            row=next((x for x in report["trials"] if x["trial"]==trial and x["variant"]==variant),None)
            if not row:continue
            image=Image.open(out.parent/f"mail-layout-visual-{variant}-{trial}.modal.png").convert("RGB")
            same_size=image.size==base.size;peak=None;mean=None
            if same_size:
                delta=ImageChops.difference(base,image);peak=max(v for _,v in delta.getextrema());mean=ImageStat.Stat(delta).mean
            geometry=row["keyboardVisual"]["geometry"]==control["keyboardVisual"]["geometry"]
            focus_order=row["keyboardVisual"]["focusCycle"]==control["keyboardVisual"]["focusCycle"]
            result={"variant":variant,"trial":trial,"sameSize":same_size,"peak":peak,"mean":mean,"sameGeometry":geometry,"sameFocusCycle":focus_order,"accepted":same_size and peak<=5 and geometry and focus_order}
            report["visualParity"].append(result)
            if not result["accepted"]:report["failures"].append({"visualParity":result})
out.write_text(json.dumps(report,indent=2)+"\n")
assert not report["failures"] and len(report["trials"])==args.trials*len(variants),report["failures"]

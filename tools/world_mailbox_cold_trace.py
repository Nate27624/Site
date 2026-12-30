"""Bounded headed cold/reopen mailbox trace, unchanged staged runtime.
Run: python tools/world_mailbox_cold_trace.py qualification/combined out.json
No screenshots, no font preload, no modal pre-open, no timing matrix.
Each scenario gets a fresh Chrome process/context, two real mailbox clicks.
The first-ready trace starts before navigation to retain cold startup.
"""
import argparse,gzip,json,math,shutil,tempfile,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import server_for

p=argparse.ArgumentParser()
p.add_argument("stage_root",type=Path);p.add_argument("output",type=Path)
p.add_argument("--viewport",choices=("desktop","compact"),default="desktop")
p.add_argument("--trials",type=int,choices=(1,2,3),default=3)
p.add_argument("--scenario",choices=("all","first-ready","settled","interaction-history"),default="all")
args=p.parse_args();stage=args.stage_root/"stage";out=args.output
out.parent.mkdir(parents=True,exist_ok=True)
world_map=json.loads((stage/"test/world.json").read_text())
w,h,dpr=(1536,791,2.5) if args.viewport=="desktop" else (709,775,2)
u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
point=lambda x,y:(w/2+(x-672)*u,h/2+(y-378)*u)
native=next(x for x in json.loads((args.stage_root/"depth-native-probes.json").read_text()) if x["viewport"]==[w,h,dpr])
meta=world_map["mailMasks"]["mailbox"];l,t,ww,hh=meta["box"];cw,ch=meta["size"]
raw=(stage/"test/mailbox-hit.bin").read_bytes()
hits=[(l+(i+.5)*ww/cw,t+(j+.5)*hh/ch) for j in range(2,ch-2) for i in range(2,cw-2)
      if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
hit=min(hits,key=lambda xy:(xy[0]-732)**2+(xy[1]-668)**2)
INIT=r"""(() => {
 const probe={round:null,active:false,records:[],events:[],longTasks:[]};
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
       requestAnimationFrame(()=>{
         if(!probe.active||round!==probe.round)return;
         mark('firstObserverRAF');
         requestAnimationFrame(()=>{if(probe.active&&round===probe.round)mark('secondObserverRAF')});
       });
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
            "listReplace:begin","listReplace:end","listAppend:begin","listAppend:end",
            "showModal:begin","showModal:end","mutationOpened","firstObserverRAF","secondObserverRAF")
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
        return result
    return {"round":round,"pid":pid,"tid":tid,"inputToDispatchMs":delta("pointerdown","dispatch:begin"),
            "dispatchMs":delta("dispatch:begin","dispatch:end"),"legacyReadMs":delta("legacyRead:begin","legacyRead:end"),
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
def history(page):
    # Mirror the successful combined interaction sequence up to the first
    # mailbox, without its screenshots or external network/focus changes.
    for x,y in ((650,350),(665,350),(680,350),(695,350),(900,550),(1300,170),(650,350)):
        page.mouse.move(*point(x,y));page.wait_for_timeout(100)
    for item in native["probes"]:
        page.mouse.move(*point(*item["native"]["axle"]));page.wait_for_timeout(70)
    page.mouse.move(*point(*native["rearControl"]["native"]["axle"]));page.mouse.move(*point(55,50))
    for side,x in (("left",464),("right",550)):
        px,py=point(x,448);page.mouse.click(px,py)
        page.wait_for_function("name=>world.mugState()?.name===name",arg=side,polling=50)
        page.mouse.move(px+1,py);page.mouse.move(px+2,py+1)
        page.wait_for_function("world.mugState()?.holding&&world.mugState().contact>.9",polling=50)
        page.mouse.move(px+3,py-1);page.wait_for_function("world.mugState()===null",polling=50)
        page.mouse.move(*point(780,474))
    page.get_by_role("button",name="Drink from the left coffee mug").press("Enter")
    page.wait_for_function("world.mugState()?.holding",polling=50)
    page.mouse.move(*point(720,450));page.wait_for_function("world.mugState()===null",polling=50)
    for x,y in ((593,281),(570,282),(620,284)):
        page.mouse.click(*point(x,y));page.mouse.move(*point(1000,400))
        page.wait_for_function("world.journal.age<.5&&world.journal.active",polling=50)
        page.wait_for_function("world.journal.age>1.65",polling=50)

report={"headed":True,"physicalDeviceVerified":False,"screenshotCapture":False,"viewport":[w,h,dpr],
        "traceCaveat":"Normal RAF and trusted input; UserTiming instrumentation + CDP adds diagnostic overhead. No screenshots or hidden prewarming. RAF observers are not compositor or scanout.","trials":[],"failures":[]}
scenarios=("first-ready","settled","interaction-history") if args.scenario=="all" else (args.scenario,)
with tempfile.TemporaryDirectory(prefix="mail-cold-") as d:
    site=Path(d)/"Site";site.mkdir();shutil.copytree(stage/"test",site/"preview");shutil.copytree(stage/"assets",site/"assets")
    server=server_for(Path(d));url=f"http://127.0.0.1:{server.server_port}/Site/preview/?measure=1"
    try:
        with sync_playwright() as pw:
            for scenario in scenarios:
                for trial in range(args.trials):
                    browser=pw.chromium.launch(channel="chrome",headless=False)
                    ctx=None
                    try:
                        ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
                        page=ctx.new_page();page.bring_to_front();page.add_init_script(INIT)
                        ctx.route("https://**/*",lambda route:route.abort())
                        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                        session=ctx.new_cdp_session(page);events=[];done=[]
                        session.on("Tracing.dataCollected",lambda value:events.extend(value.get("value",[])))
                        session.on("Tracing.tracingComplete",lambda value:done.append(True))
                        session.send("Tracing.start",{"categories":"blink.user_timing,devtools.timeline,v8,cc,benchmark","transferMode":"ReportEvents"})
                        page.goto(url);page.wait_for_selector("canvas[data-ready]")
                        assert page.evaluate("!document.hidden&&document.querySelectorAll('canvas').length===1")
                        page.evaluate("__mailColdProbe.observe()")
                        if scenario=="settled":page.wait_for_timeout(1800)
                        elif scenario=="interaction-history":history(page)
                        for round_name in ("first","reopen"):
                            page.evaluate("r=>__mailColdProbe.arm(r)",round_name)
                            page.mouse.click(*point(*hit))
                            dialog=page.get_by_role("dialog");expect(dialog).to_be_visible()
                            assert page.evaluate("world.mailboxState().open")
                            page.wait_for_function("r=>__mailColdProbe.records.some(x=>x.round===r&&x.name==='secondObserverRAF')",arg=round_name,polling=50)
                            page.wait_for_timeout(350)
                            page.evaluate("__mailColdProbe.disarm()")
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
                        captures=[x for x in profile["attribution"]["interactions"] if x["name"]=="mailbox"]
                        assert len(captures)==2 and all(x["inputToNextRenderMs"] is not None for x in captures),captures
                        name=f"mail-cold-{scenario}-{trial}"
                        with gzip.open(out.parent/(name+".trace.json.gz"),"wt",encoding="utf-8") as f:json.dump({"traceEvents":events},f,separators=(",",":"))
                        (out.parent/(name+".profile.json")).write_text(json.dumps(profile,indent=2)+"\n")
                        result={"scenario":scenario,"trial":trial,"browser":browser.version,"profileContext":profile["context"],"interactions":captures,
                                "timings":[event_summary(events,r) for r in ("first","reopen")],"probe":probe,"errors":errors}
                        report["trials"].append(result);out.write_text(json.dumps(report,indent=2)+"\n")
                        print(scenario,trial,[(x["round"],x["dispatchMs"],x["showModalMs"],x["showModalRendererMain"]["Layout"]["overlapMs"]) for x in result["timings"]],flush=True)
                        assert not errors,errors
                    except Exception as e:
                        report["failures"].append({"scenario":scenario,"trial":trial,"error":str(e),"traceback":traceback.format_exc()})
                        out.write_text(json.dumps(report,indent=2)+"\n");print(scenario,trial,"FAILED",str(e),flush=True)
                    finally:
                        if ctx:ctx.close()
                        browser.close()
    finally:server.shutdown();server.server_close()
assert not report["failures"] and len(report["trials"])==args.trials*len(scenarios),report["failures"]

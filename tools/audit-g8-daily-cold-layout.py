"""Exact G8 matched cold layout diagnostic: identical source, test-only hidden preparation, trusted hover/guide/close; CPU receipt and DOM timeline evidence,
not actual display timing. Controlled proof captures identical world render bytes,
CSS remains authored and runtime real-clock interaction is separate."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics,time
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
CAND="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
TREES={BASE:"195c4b25047b2d0cd4be28b93cec24183b2757e5",CAND:"195c4b25047b2d0cd4be28b93cec24183b2757e5"}
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def end_headers(self):
  self.send_header("Cache-Control","no-store");super().end_headers()
def need(ok,msg):
 if not ok:raise AssertionError(msg)
def metric(cdp):
 rows=cdp.send("Performance.getMetrics")["metrics"]
 return {r["name"]:r["value"] for r in rows if r["name"] in ("LayoutCount","RecalcStyleCount","LayoutDuration","RecalcStyleDuration","ScriptDuration","TaskDuration")}
def main(root,out):
 out.mkdir();result={"scope":"hosted SwiftShader; trusted native input, CPU phases and browser DOM/animation timeline only; not physical FPS/presentation","base":BASE,"patch":CAND,"proof":[],"rows":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def profile(p):return p.evaluate("__nativeWorldProfile()")
 def boot(browser,arm,v,dpr,proof=False,reduced=False):
  c=browser.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
  p=c.new_page();errors=[];network=[];responses={};p.on("pageerror",lambda e:errors.append(str(e)));p.on("requestfailed",lambda q:network.append({"url":q.url,"failure":q.failure}));p.on("response",lambda r:responses.update({r.url:r.status}))
  if proof:p.add_init_script('window.__coalesceProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));')
  try:
   p.goto(f"{origin}/{arm}/test/g7-coalesce.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded")
   p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
   need(p.evaluate("window.__NATIVE_READY===true"),str(p.evaluate("window.__NATIVE_ERROR??null")))
   r=profile(p);commit=BASE if arm=="base" else CAND
   need(r["sourceSeal"]["buildCommit"]==commit and r["sourceSeal"]["buildTree"]==TREES[commit] and r["device"]["gpuWitness"]["correctnessOnly"],"Wrong actual immutable source seal")
   # Exact bounded RAW reader calls reader.cancel() in finally EVEN after
   # done and verified bytes. Chrome sometimes reports that as ERR_ABORTED.
   # Treat only this exact 200-response URL as an observed cleanup, not
   # generic request failures; boot/asset source guards remain unchanged.
   def check_network():
    bad=[x for x in network if not (x["url"].endswith("/test/private/packed-yuv-sky-rowdelta.zlib") and x["failure"]=="net::ERR_ABORTED" and responses.get(x["url"])==200)]
    need(not bad and not errors,{"pageErrors":errors,"unexpectedNetwork":bad})
    return network[:]
   return c,p,errors,check_network
  except BaseException:c.close();raise
 def menu_state(p):
  return p.evaluate("""()=>{const m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog'),g=m.querySelector('.dive-guide'),h=m.querySelector('h2'); const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};const style=e=>{const c=getComputedStyle(e);return [c.fontFamily,c.fontSize,c.fontWeight,c.opacity,c.color,c.backgroundImage,c.transform,c.translate]};return {menu:box(m),title:box(h),titleStyle:style(h),titleText:h.textContent,fonts:document.fonts.check('650 35px DynaPuff'),links:[...m.querySelectorAll('.game')].map(e=>({box:box(e),url:e.href,text:e.innerText,style:style(e.querySelector('strong'))})),guideVisible:!!g&&!g.hidden,splashLive:m.classList.contains('splash-live'),settled:m.classList.contains('settled'),open:m.open};}""")
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for i,arm in enumerate(("base","patch","patch","base")):
    c,p,errors,check_network=boot(browser,arm,{"width":1536,"height":791},2.5)
    row={"arm":arm,"index":i,"pass":False};result["rows"].append(row);save()
    try:
     p.mouse.move(1000,650);trigger=p.locator("#daily-deep-dive .trigger");box=trigger.bounding_box();need(box and box["width"]>0,"No original trigger")
     p.wait_for_function("()=>__nativeWorldProfile().sourceCounters.frames>=5",timeout=90000,polling=250)
     # Monitor actual trusted events and authored CSS only; do not change
     # native RAF, clocks, CSS animations, pointer, profile or timer.
     p.evaluate("""()=>{const h=document.querySelector('#daily-deep-dive'),t=h.shadowRoot.querySelector('.trigger'),m=h.shadowRoot.querySelector('dialog');window.__diveProbe={};const r=window.__diveProbe;for(const e of ['pointerenter','pointermove','pointerleave'])t.addEventListener(e,x=>{if(x.isTrusted&&!r[e])r[e]={when:performance.now(),stamp:x.timeStamp};},{capture:true});new MutationObserver(()=>{if(m.open&&!r.open)r.open=performance.now()}).observe(m,{attributes:true,attributeFilter:['open']});for(const e of ['animationstart','animationend','transitionstart','transitionend'])m.addEventListener(e,x=>{if(x.isTrusted&&((x.animationName==='resurface')||(x.propertyName==='opacity'&&x.target.classList.contains('dive-panel')))){(r.css??=[]).push({event:e,time:performance.now(),stamp:x.timeStamp,name:x.animationName??x.propertyName,elapsed:x.elapsedTime})}},{capture:true});}""")
     # Diagnostic only: this style is inactive once the original dialog opens.
     # Warm AFTER the original trusted pointermove source handler, so the
     # acceptance deadline/actual event receipt precedes this measured work.
     if arm=="patch":
      p.evaluate("""()=>{const h=document.querySelector('#daily-deep-dive'),m=h.shadowRoot.querySelector('dialog'),t=h.shadowRoot.querySelector('.trigger'),r=window.__diveProbe;
      const style=document.createElement('style');style.textContent='dialog:not([open])[data-cold-layout-probe]{display:block!important;visibility:hidden!important;pointer-events:none!important}';h.shadowRoot.append(style);
      t.addEventListener('pointermove',e=>{if(!e.isTrusted||e.pointerType!=='mouse'||m.open||r.warm)return;const start=performance.now(),focusBefore=h.shadowRoot.activeElement;
       m.setAttribute('data-cold-layout-probe','');const rect=m.getBoundingClientRect(),header=m.querySelector('h2').getBoundingClientRect(),c=getComputedStyle(m);
       r.warm={start,end:performance.now(),width:rect.width,height:rect.height,headerWidth:header.width,visibility:c.visibility,pointerEvents:c.pointerEvents,open:m.open,modal:m.matches(':modal'),focusUnchanged:focusBefore===h.shadowRoot.activeElement};},{passive:true});
      t.addEventListener('pointerleave',()=>{if(!m.open)m.removeAttribute('data-cold-layout-probe')});new MutationObserver(()=>{if(m.open)m.removeAttribute('data-cold-layout-probe')}).observe(m,{attributes:true,attributeFilter:['open']});}""")
     cdp=c.new_cdp_session(p);cdp.send("Performance.enable")
     before=metric(cdp)
     p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
     p.wait_for_function("""()=>{const r=__nativeWorldProfile();return r.authority.status==='ready'&&document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&r.eventProfile.samples.some(s=>s.kind==='dailyDive'&&s.action==='open'&&s.outcome==='submitted');}""",timeout=45000,polling=150)
     after=metric(cdp);q=profile(p);sample=[s for s in q["eventProfile"]["samples"] if s["kind"]=="dailyDive" and s["action"]=="open" and s["outcome"]=="submitted"]
     need(len(sample)==1,sample);s=sample[0];need(s["mode"]=="hover" and s["eventAt"] is not None and s["acceptedAt"]-s["beginAt"]>=124 and s["submitRevision"]>=s["acceptedRevision"],s)
     row.update(event=s,metricsDelta={k:after[k]-before[k] for k in before},receiptToSubmit=s["submitAt"]-s["receiptAt"],acceptedToSubmit=s["submitAt"]-s["acceptedAt"],dwell=s["acceptedAt"]-s["beginAt"]);save()
     p.wait_for_function("""()=>{const m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');return m.open&&m.classList.contains('settled')&&!m.querySelector('.scene-spray').firstChild&&document.fonts.check('650 35px DynaPuff');}""",timeout=45000,polling=150)
     row["dom"]=p.evaluate("__diveProbe");row["receiptToCssStart"]=next(e["time"] for e in row["dom"].get("css",[]) if e["event"]=="animationstart" and e["name"]=="resurface")-s["receiptAt"];row["receiptToDomOpen"]=row["dom"]["open"]-s["receiptAt"];row["acceptanceLanes"]=[k for k in s["phases"] if k.startswith("hover-")];row["eventToCssStart"]=row["receiptToCssStart"]+s["receiptAt"]-s["eventAt"];need(row["dom"].get("pointerenter") or row["dom"].get("pointermove"),"No trusted hover")
     need(any(e["event"]=="animationend" and e["name"]=="resurface" and abs(e["elapsed"]-.65)<.001 for e in row["dom"].get("css",[])),"Original 650ms animation missing")
     p.locator("#daily-deep-dive .game").first.hover()
     p.wait_for_function("""()=>{const m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog'),g=m.querySelector('.dive-guide');return m.open&&g&&!g.hidden;}""",timeout=30000)
     p.wait_for_timeout(250)
     row["menu"]=menu_state(p);need(row["menu"]["guideVisible"] and row["menu"]["fonts"] and "DynaPuff" in row["menu"]["titleStyle"][0],"Original guide/font not visible")
     need(len(row["menu"]["links"])==4 and all(x["url"].startswith("https://") for x in row["menu"]["links"]),"Original links invalid")
     save()
     # Screen capture is a corroborating witness, not timed interaction.
     # Use the actual dialog's CSS-sized crop (not full 4K software readback).
     x,y,w,h=row["menu"]["menu"];clip={"x":max(0,x-15),"y":max(0,y-15),"width":min(1536-max(0,x-15),w+30),"height":min(791-max(0,y-15),h+30)}
     try:
      p.screenshot(path=str(out/f"{i}-{arm}-menu.png"),clip=clip,scale="css",timeout=90000)
      row["screenshotCaptured"]=True
     except Exception as e:
      row["screenshotCaptured"]=False;row["screenshotError"]=str(e)
     save()
     p.keyboard.press("Escape")
     p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=45000)
     p.mouse.move(1000,650);p.wait_for_function("()=>document.documentElement.classList.contains('realm-mouse')&&__nativeWorldProfile().authority.status==='ready'",timeout=30000)
     # Re-open after real exit at same committed geometry, then prove pointer
     # recession, not only Escape. Timed hover source cannot open twice.
     p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
     p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=45000,polling=150)
     p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')",timeout=45000,polling=150)
     p.mouse.move(1000,650)
     p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=45000,polling=150)
     row["afterEvents"]=[r for r in profile(p)["eventProfile"]["samples"] if r["kind"]=="dailyDive"]
     row["networkCleanup"]=check_network();need(not p.evaluate("window.__NATIVE_ERROR??null"),"Actual runtime error")
     if arm=="patch":
      warm=row["dom"].get("warm");need(warm and warm["width"]>0 and warm["height"]>0 and warm["headerWidth"]>0 and warm["visibility"]=="hidden" and warm["pointerEvents"]=="none" and not warm["open"] and not warm["modal"] and warm["focusUnchanged"],"Diagnostic closed layout was visible or affected focus")
      row["warmDuration"]=warm["end"]-warm["start"]
     row["pass"]=True
    except BaseException as e:row["error"]=str(e);row["trace"]=traceback.format_exc();raise
    finally:row["errors"]=errors;save();c.close()
   browser.close()
  # Static menu layout/style/link identity after visible guide settled; do not
  # compare uncontrolled animated scene pixels in the real clock runs.
  witness=result["rows"][0]["menu"]
  for row in result["rows"]:
   need(row["menu"]==witness,{"actualMenu":row["menu"],"expectedMenu":witness})
  result["summary"]={arm:{k:statistics.mean(r[k] for r in result["rows"] if r["arm"]==arm) for k in ("receiptToSubmit","acceptedToSubmit","dwell","receiptToCssStart","receiptToDomOpen","eventToCssStart")} for arm in ("base","patch")}
  result["screenshotWitnessAll"]=all(r.get("screenshotCaptured",False) for r in result["rows"])
  result["pass"]=len(result["rows"])==4 and all(r["pass"] for r in result["rows"])
  # Diagnostic only: missing screenshot remains an explicit failed visual
  # witness and would block any product qualification, not erase timing data.
  save();print(json.dumps({"pass":result["pass"],"screenshotWitnessAll":result["screenshotWitnessAll"],"summary":result["summary"],"rows":[{"arm":r["arm"],"receiptToSubmit":r["receiptToSubmit"],"acceptedToSubmit":r["acceptedToSubmit"],"dwell":r["dwell"],"receiptToCssStart":r["receiptToCssStart"],"receiptToDomOpen":r["receiptToDomOpen"],"eventToCssStart":r["eventToCssStart"],"warmDuration":r.get("warmDuration"),"acceptanceLanes":r["acceptanceLanes"],"event":r["event"],"dom":r["dom"],"metricsDelta":r["metricsDelta"]} for r in result["rows"]]},indent=2));need(result["pass"],"Qualification failed")
 except BaseException as e:result["failure"]=str(e);result["trace"]=traceback.format_exc();save();print(json.dumps({"pass":False,"partialTiming":[{k:r.get(k) for k in ("arm","index","receiptToSubmit","receiptToCssStart","eventToCssStart","dwell","warmDuration","event","dom","error")} for r in result["rows"]]},indent=2));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))

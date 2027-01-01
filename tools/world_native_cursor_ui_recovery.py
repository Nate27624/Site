"""Remaining UI closure/actual leave/loss cohort on exact combined cursor stage.
No full-path rerun, no source modifications, actual trusted browser input only.
"""
import pathlib,hashlib,json,http.server,functools,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path
def need(v,m):
    if not v:raise AssertionError(m)
def actual(stage,out):
    out.mkdir();p=json.loads((stage/"provenance.json").read_text())["fixed"];need(p["source"]=="232f78084ef5accb40daa1d46e0d93107cc2787e","Exact combined previously staged source")
    need({f.relative_to(stage/"fixed").as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in (stage/"fixed").rglob("*") if f.is_file()}==p["files"],"Exact prior stage")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    rows=[];result={"source":p["source"],"priorEvidence":18406513750,"rows":rows,"passed":False,"physicalVerified":False}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    page=None
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        page.add_init_script("""(()=>{window.__CURSOR_EVENTS=[];for(const type of ["pointermove","pointerleave","pointerenter","pointercancel"])document.addEventListener(type,e=>{if(!e.isTrusted)return;const q=window.__CURSOR_EVENTS;q.push({type,target:e.target?.tagName,related:e.relatedTarget?.tagName??null,x:e.clientX,y:e.clientY,t:e.timeStamp});if(q.length>48)q.shift();},{capture:true});if(location.protocol==="http:")localStorage.setItem("personalRealm.loungeTvPower","off")})()""")
        page.goto(f"http://127.0.0.1:{server.server_port}/fixed/test/cursor.html?profile=1",wait_until="domcontentloaded")
        page.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000);need(page.evaluate("window.__NATIVE_READY===true"),"Exact combined diagnostic ready")
        def snap(label,x=None,y=None):
            q=page.evaluate("""([x,y])=>{const q=window.__CURSOR_WITNESS(),d=document.querySelector('#daily-deep-dive')?.shadowRoot?.querySelector('dialog'),g=d?.querySelector('.dive-guide');let e=x===null?document.querySelector('canvas'):document.elementFromPoint(x,y);for(let i=0;i<6&&e?.shadowRoot;i++){const child=e.shadowRoot.elementFromPoint(x,y);if(!child||child===e)break;e=child;}let profile=null;try{profile=window.__nativeWorldProfile?.().authority??null}catch{}return {runtime:{status:q.runtime.status,failure:q.runtime.failure,submitted:q.runtime.submitted,ingress:q.runtime.viewAuthority},frame:q.frame,view:q.view,realm:document.documentElement.classList.contains('realm-mouse'),cursor:e?getComputedStyle(e).cursor:null,dialog:{open:!!d?.open,guide:!!g&&!g.hidden,input:d?.dataset.guideInput??null,modalCursor:d?getComputedStyle(d).cursor:null,choiceCursor:d?getComputedStyle(d.querySelector('.game')).cursor:null},profile,pageError:q.pageError,events:window.__CURSOR_EVENTS};}""",[x,y])
            q["label"]=label;rows.append(q);save();print(json.dumps({k:v for k,v in q.items() if k not in ("events","view","frame")}),flush=True);return q
        def move_world(label,p):
            q=page.evaluate("window.__CURSOR_WITNESS()");v=q["view"];x=v["left"]+p[0]*v["unit"];y=v["top"]+p[1]*v["unit"]
            page.mouse.move(x,y,steps=4)
            try:
                page.wait_for_function("""([p,n])=>{const q=window.__CURSOR_WITNESS(),f=q.frame;return q.runtime.status!=="ready"||q.runtime.submitted>n&&f?.player&&Math.hypot(f.player[0]-p[0],f.player[1]-p[1])<3&&f.avatarPresented===true&&document.documentElement.classList.contains("realm-mouse");}""",arg=[p,q["runtime"]["submitted"]],timeout=10000)
            except Exception:
                snap(label+"-timeout",x,y);raise
            q=snap(label,x,y);need(q["runtime"]["status"]=="ready" and q["realm"] and q["cursor"]=="none" and q["frame"]["riders"]==1,"Actual returned custom pointer "+label)
        def open_daily(label):
            box=page.locator("#daily-deep-dive").locator(".trigger").bounding_box();need(box,"Original trigger");x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
            page.mouse.move(x,y,steps=4)
            try:
                page.wait_for_function("""()=>{const d=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog'),g=d.querySelector('.dive-guide');return d.open&&d.dataset.guideInput==='mouse'&&g&&!g.hidden;}""",timeout=10000)
            except Exception:snap(label+"-timeout",x,y);raise
            q=snap(label,x,y);need(q["dialog"]["guide"] and q["dialog"]["modalCursor"]=="none" and q["dialog"]["choiceCursor"]=="none","Visible actual guide hides OS cursor")
        def closed_owner(label):
            try:
                page.wait_for_function("""()=>{const q=window.__CURSOR_WITNESS(),d=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');return !d.open&&q.runtime.status==='ready'&&!q.runtime.viewAuthority.inputLocked&&!q.runtime.viewAuthority.blocked&&q.frame.overlay===null;}""",timeout=10000)
            except Exception:snap(label+"-timeout");raise
            snap(label)
        move_world("ordinary-ready",[355,304]);open_daily("daily-keyboard-close-open")
        page.keyboard.press("Escape");closed_owner("daily-keyboard-owner-released")
        move_world("daily-keyboard-fresh-motion-return",[350,300])
        open_daily("daily-mouse-exit-open")
        # Real move well outside the menu; original guide/exit grace owns
        # dismissal and its actual latest point, no synthetic close command.
        page.mouse.move(880,190,steps=8);closed_owner("daily-pointer-exit-owner-released")
        q=snap("daily-pointer-exit-handoff",880,190)
        need(q["realm"] and q["frame"]["riders"]==1 and q["frame"]["avatarPresented"] and q["cursor"]=="none","Pointer exit handoff loses custom cursor before fresh motion")
        move_world("daily-pointer-fresh-motion-return",[410,300])
        page.mouse.move(-10,-10)
        try:page.wait_for_function("!document.documentElement.classList.contains('realm-mouse')",timeout=5000)
        except Exception:snap("mouse-leave-timeout");raise
        snap("mouse-leave-native-fallback");move_world("mouse-return",[355,304])
        page.evaluate("window.__CURSOR_TEST_LOSS()")
        try:page.wait_for_function("window.__CURSOR_WITNESS().runtime.status==='context-lost'",timeout=10000)
        except Exception:snap("context-loss-timeout");raise
        q=snap("actual-context-lost");need(not q["realm"] and q["cursor"]!="none","Actual context loss native fallback")
        page.evaluate("window.__CURSOR_TEST_RESTORE()")
        try:page.wait_for_function("""()=>{const q=window.__CURSOR_WITNESS();return q.runtime.status==='ready'&&!q.runtime.viewAuthority.blocked&&!q.runtime.viewAuthority.inputLocked;}""",timeout=30000)
        except Exception:snap("context-restore-timeout");raise
        snap("actual-context-restored");move_world("fresh-pointer-after-restored-context",[405,335]);need(not errors,"Page errors: "+str(errors))
        result["passed"]=True;save();browser.close()
    except Exception as e:
      result["error"]=str(e);save();raise
    finally:server.shutdown();save()
if __name__=="__main__":
    import sys
    actual(P(sys.argv[1]),P(sys.argv[2]))

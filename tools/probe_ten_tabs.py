"""Ten real tabs, one visible, not ten spoofed visibility flags.

Measure actual foreground pacing and background callback/heap/allocated
canvas dimensions; those dimensions are not GPU memory. No automation
flags disable browser background throttling. Verify same page state after
focus changes. Headed Chrome with real native tab visibility; headless Chrome exposes all
pages as visible and is invalid for this scenario.
"""
import argparse,json,os,platform,shutil,subprocess,tempfile,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect,TimeoutError as PlaywrightTimeout
from renderer_acceptance import artifact,server_for,travel
from native_device_gate import QUERY,READY
from renderer_acceptance_metrics import percentile
ap=argparse.ArgumentParser()
ap.add_argument('--root',type=Path,required=True);ap.add_argument('--out',type=Path,required=True)
args=ap.parse_args();args.out.mkdir(parents=True,exist_ok=True)
server=server_for(args.root.resolve());art=artifact(args.root);rows=[]
INIT="""(()=>{window.tabProbe={frames:0,gaps:[],tasks:[],visibility:[{t:performance.now(),hidden:document.hidden}],moves:0};let prev=performance.now();function tick(t){tabProbe.frames++;tabProbe.gaps.push([t,t-prev]);if(tabProbe.gaps.length>5000)tabProbe.gaps.shift();prev=t;requestAnimationFrame(tick);}requestAnimationFrame(tick);document.addEventListener('visibilitychange',()=>tabProbe.visibility.push({t:performance.now(),hidden:document.hidden}));addEventListener('pointermove',e=>{if(e.isTrusted)tabProbe.moves++},{passive:true});new PerformanceObserver(l=>{for(const e of l.getEntries())tabProbe.tasks.push({t:e.startTime,duration:e.duration})}).observe({type:'longtask',buffered:true});})()"""
STATE="""()=>{const s=document.querySelector('#layered-stage');const c=[...document.querySelectorAll('canvas')];return {hidden:document.hidden,visibility:document.visibilityState,boot:document.documentElement.dataset.realmBootstrap||null,scene:document.documentElement.dataset.realmBuild,painted:s?.dataset.scenePainted==='true',frog:s?.dataset.pondFrog??null,canvases:c.length,canvasPixels:c.reduce((n,x)=>n+x.width*x.height,0),frames:tabProbe.frames,dispatcher:s?.sceneFrameStats?.()??null,parked:document.documentElement.classList.contains('realm-parked'),moves:tabProbe.moves,events:tabProbe.visibility}}"""
def chrome_executable():
    if os.environ.get("REALM_CHROME_PATH"):return os.environ["REALM_CHROME_PATH"]
    if platform.system()=="Darwin":return "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    if platform.system()=="Windows":
        for base in (os.environ.get("PROGRAMFILES"),os.environ.get("PROGRAMFILES(X86)"),os.environ.get("LOCALAPPDATA")):
            if base:
                path=Path(base)/"Google/Chrome/Application/chrome.exe"
                if path.exists():return str(path)
    for name in ("google-chrome","google-chrome-stable","chromium"):
        if path:=shutil.which(name):return path
    raise RuntimeError("Cannot find installed Chrome")
def real_browser(p):
    # Playwright normal launch explicitly emulates focus for *every* page
    # (Emulation.setFocusEmulationEnabled). Native CDP attach with no_defaults
    # disables that override on the actual default Chrome profile/context.
    profile=tempfile.TemporaryDirectory(prefix="realm-tabs-",ignore_cleanup_errors=True)
    proc=subprocess.Popen([chrome_executable(),"--remote-debugging-port=0",
        "--user-data-dir="+profile.name,"--no-first-run","--no-default-browser-check",
        "--window-size=1536,900","--disable-search-engine-choice-screen","about:blank"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        portfile=Path(profile.name)/"DevToolsActivePort"
        for _ in range(300):
            if portfile.exists():break
            if proc.poll() is not None:raise RuntimeError("Chrome exited")
            time.sleep(.1)
        port=portfile.read_text().splitlines()[0]
        browser=p.chromium.connect_over_cdp("http://127.0.0.1:"+port,no_defaults=True)
        return browser,proc,profile
    except BaseException:
        proc.terminate();proc.wait(timeout=15);profile.cleanup();raise
def metrics(page):
    session=page.context.new_cdp_session(page)
    session.send("Emulation.setDeviceMetricsOverride",{
        "width":1536,"height":791,"deviceScaleFactor":2.5,"mobile":False})
    return session
def state(page,heap=False):
    x=page.evaluate(STATE)
    x['dimensions']=page.evaluate('()=>[innerWidth,innerHeight,devicePixelRatio]')
    assert x['dimensions']==[1536,791,2.5],x['dimensions']
    if heap:
        c=page.context.new_cdp_session(page)
        x['heap']=c.send('Runtime.getHeapUsage')
        x['dom']=c.send('Memory.getDOMCounters')
        c.detach()
    return x
def visible_one(pages,index):
    for _ in range(40):
        vis=[p.evaluate('document.hidden') for p in pages]
        if vis==[i!=index for i in range(len(pages))]:return
        time.sleep(.1)
    raise AssertionError('Not exactly one real foreground document: '+str(vis))
def diagnostic(page):
    return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {url:location.href,
        visible:document.visibilityState,focus:document.hasFocus(),ready:document.readyState,
        dimensions:[innerWidth,innerHeight,devicePixelRatio],boot:document.documentElement.dataset.realmBootstrap??null,
        scene:s?.sceneV2Stats?.(),owners:s?.staticEffectCoordinatorStats?.(),kitchen:s?.kitchenPresentationProgress,
        stage:s?{...s.dataset}:null,probe:!!window.tabProbe,frameCount:window.tabProbe?.frames??null}}""")
def wait_ready(page,result,label,timeout=90000):
    try:page.wait_for_function(READY,timeout=timeout,polling=250)
    except PlaywrightTimeout:
        result['readinessFailure']={'label':label,'diagnostic':diagnostic(page)}
        print('READINESS FAILURE',result['readinessFailure'],flush=True)
        try:page.screenshot(path=str(args.out/'readiness-failure.png'),timeout=10000)
        except Exception as e:print('screenshot failure',str(e),flush=True)
        raise
def pacing(page,label):
    rect=page.locator('#layered-stage').bounding_box()
    page.mouse.move(rect['x']+.48*rect['width'],rect['y']+.63*rect['height'])
    page.wait_for_function("!document.querySelector('#layered-player').hidden")
    page.wait_for_timeout(600)
    scope={}
    for phase in ('idle','move'):
        start=page.evaluate('performance.now()')
        if phase=='idle':page.wait_for_timeout(5000);sent=0
        else:sent=travel(page,rect,[(.18,.72),(.44,.61),(.68,.54),(.83,.73),(.52,.76),(.23,.42),(.50,.54)]*2,8)
        end=page.evaluate('performance.now()')
        data=page.evaluate('window.tabProbe');g=[d for t,d in data['gaps'] if start<=t<end and d>0]
        tasks=[e['duration'] for e in data['tasks'] if start<=e['t']<end]
        scope[phase]={'callbackFPS':round(1000*len(g)/(end-start),2),'p95':percentile(g,.95),'max':max(g,default=None),'tasks':len(tasks),'taskMs':sum(tasks),'sent':sent}
    print(label,scope,flush=True)
    return scope
try:
 with sync_playwright() as p:
  for candidate in (False,True):
   mode='tab-lifecycle' if candidate else 'atlas-view'
   url=f'http://127.0.0.1:{server.server_port}/?'+QUERY.replace('atlas-view',mode)
   b,proc,profile=real_browser(p)
   ctx=b.contexts[0];sessions=[]
   ctx.add_init_script(INIT);errors=[];network=[]
   def observe_page(page):
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('requestfailed',lambda r:network.append(str(r.failure)+' '+r.url))
    page.on('response',lambda r:network.append(str(r.status)+' '+r.url) if r.status>=400 else None)
   ctx.on('page',observe_page)
   result={'mode':mode,'browser':b.version,'host':platform.platform(),'errors':errors,'networkErrors':network,'headless':False,'statePreserved':False};rows.append(result)
   try:
    active=ctx.pages[0];observe_page(active);active.bring_to_front();sessions.append(metrics(active))
    result['beforeNavigation']=diagnostic(active);active.goto(url,wait_until='domcontentloaded')
    result['afterNavigation']=diagnostic(active);wait_ready(active,result,'single')
    assert not active.evaluate('document.hidden')
    result['single']=pacing(active,mode+' single')
    result['singleInventory']=state(active,True)
    active.get_by_role('button',name='Make the pond frog jump into the water').click()
    expect(active.locator('#layered-stage')).to_have_attribute('data-pond-frog','water',timeout=10000)
    pages=[active]
    # Real background tab creation in the same browser context; no JS
    # visibility spoofing, no explicit page freeze. A never-focused tab is
    # not counted as initialized until its actual scene is ready.
    c=ctx.new_cdp_session(active);info=c.send('Target.getTargetInfo')['targetInfo'];browser_cdp=b.new_browser_cdp_session()
    for i in range(9):
        params={'url':'about:blank','background':True,'newWindow':False}
        if info.get('browserContextId'):params['browserContextId']=info['browserContextId']
        with ctx.expect_page(timeout=30000) as evt:browser_cdp.send('Target.createTarget',params)
        page=evt.value;sessions.append(metrics(page));pages.append(page)
        visible_one(pages,0)
        page.goto(url,wait_until='domcontentloaded',timeout=60000)
    active.bring_to_front();visible_one(pages,0)
    # A short quiet period allows natural scheduling/background throttling.
    active.wait_for_timeout(1500)
    result['coldBackgroundInventory']=[state(x,True) for x in pages]
    if candidate:
        assert all(x['boot']=='deferred' and not x['painted'] for x in result['coldBackgroundInventory'][1:]),result['coldBackgroundInventory']
    result['coldBackgroundPacing']=pacing(active,mode+' nine cold background tabs')
    # Fully initialized tabs are a different workload: open each once,
    # verify scene readiness, then return to the original session.
    switches=[]
    for i,page in enumerate(pages[1:],1):
        t=time.monotonic();page.bring_to_front();visible_one(pages,i)
        wait_ready(page,result,'activation '+str(i),120000)
        switches.append(round((time.monotonic()-t)*1000,2))
        assert not page.evaluate('document.hidden')
        page.wait_for_timeout(100)
    result['activationMs']=switches
    active.bring_to_front();visible_one(pages,0)
    wait_ready(active,result,'return to original',120000)
    expect(active.locator('#layered-stage')).to_have_attribute('data-pond-frog','water')
    before=[state(x,True) for x in pages];result['fullyLoadedInventory']=before
    result['tenLoadedPacing']=pacing(active,mode+' ten fully loaded tabs')
    after=[state(x,True) for x in pages];result['afterInventory']=after
    result['hiddenFrameDeltas']=[after[i]['frames']-before[i]['frames'] for i in range(1,10)]
    if candidate:
        assert all(x['dispatcher']['paused'] and x['parked'] for x in after[1:]),after
        assert all(after[i]['dispatcher']['delivered']==before[i]['dispatcher']['delivered'] for i in range(1,10)),result['hiddenFrameDeltas']
    assert not errors,errors
    result['statePreserved']=True
   finally:
    (args.out/'result.json').write_text(json.dumps({'artifact':art,'rows':rows,'physicalDeviceVerified':False,'tenTabProof':len(rows)==2 and all(r.get('statePreserved') for r in rows)},indent=2))
    b.close()
    if proc.poll() is None:proc.terminate()
    try:proc.wait(timeout=15)
    except subprocess.TimeoutExpired:proc.kill();proc.wait()
    profile.cleanup()
finally:server.shutdown();server.server_close()
assert len(rows)==2 and all(r.get('statePreserved') for r in rows)

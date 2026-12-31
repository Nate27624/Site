"""Actual browser density/layout/input correctness only. No timing/FPS claims."""
import argparse, hashlib, json, math, re, shutil, tempfile, traceback, time
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

SIZE=(255,273)
PROJECT=(1.206186104263341,1.2053364269141533,198.94293793503476-455,63.8828306264501-246)
POINTS=[[255,210],[277,230],[299,207],[319,207],[341,215],[270.8683401639344,328.8713756443299],[304.34746413934425,321.7313949742268],[338.5705686475414,313.8774162371134],[300,230],[340,270],[355,290],[360,320],[365,335],[360,340],[350,350],[355,335],[320,250]]
CLIP=[(4,4),(251,4),(251,180),(249,180),(249,269),(35,269),(35,180),(4,180)]
# Independent original raw/Canvas matched fixture digest rows from exact
# artifact 18301876917, run 52897478898.
FIXTURE_DIGESTS={"normal":[[1,"e27e64901b7be5e6ef9846966f16515dea32e73215115908f58d65293fc51a4d","7c1323137d5ffd31b739bb60a00768a0ebfb9ba3449b72ff7c865a07f6202fde"],[12,"47cf3c15c75f7e0e3e03a61ddd762a6aa167cae7fcd1cb3c076cc357787316d2","afecaa45a21560b2c969beb1cfc63c914b6a549f9f691d0782d9419f10a8b09f"],[24,"01cf5aba56f20923f3a569ff5b327a228b18e2d984bb97b23e799ca786f76057","e979c5003e2552b0933f2ec1a37599241140b262650ec826f4db9d38e6941df9"],[42,"6f66b816783f2613954dc64990929a538f0e12d038485994872216ed04b52f4f","fbbcb870abc43167ac17be75ecb8378c2121516a23b4dcb9b7215e40f07bad53"],[60,"3ac8ef64f9286f15761453e8934316b5596b171b6c59e6bfece01dd565db88c2","7c076ef8fe56dd14fd5fac6ee62bdcef54860b8585be49e76e3fdd79ac9903a4"],[78,"b352b79f199ccf700ea01e6cfe56ca11ccec1726aac0c85ca731e8aadfac291f","c21cef4589d3758f4bdb178967b37eca06d02c8d2847738ef4465db2301f9110"],[96,"05f658df710a48551831ee130e3e448dd65d11302c7dea5c8038ff4fedf479ae","78fcb8655eba919807aee40569906cbe28aa546d57c11b942b634f723bb36748"],[144,"68074f7cbcef8d67b5348d515df310cada53bfffa8cd31856739c5757126ea53","ee6d5162d5d12830900cf3fac1a60e734959444c6f3e77754200dd328d23203e"],[204,"128928bda497bf6bdd9422c84c4a976d678a040b841d9f428aaa2c1458a5a67c","d6675f846938de92ab3fe76b3857718eea12910d5d2987007cf1a26198391b0f"],[264,"8ab79ea97a7bdcc8649865e3536cec1028e5319ebecb19e6707cf3cfc948aba7","3ecf5a1622b639cf064c107a1d8cfd4b2d0ed84fb9d63b3aca2bd0835c520fb0"],[330,"4c0d5553aa0a79ba4a094ec244ef46d26b4558dd4050219453ebf31252ca5b46","9cdea200e957fb7a94ce54bd85ab348f6ef6e5cb94418ce17abfbab4a4c1e1f1"],[360,"3e3733e03b3088b307c21a1fcd7c48cb482cd3d9f1415d613482abd35ed03e0d","e19993aba3062f77a7feaa25156f0574d78afe345b8677bb53e15dbd83fb6dca"],[420,"025e68ef1fdd45e32cb7101f8ac5a40e3f2e29804abc60c6503552c51f52b3c3","8bd7224f82005f04a1df04342aa890d4f0dd447092965ec7777a608e81a6ae2b"],[450,"c763196b07e26a4d6e9acc4fe1c3667fc17313a7730e6fa8533b5da74394a46f","61d321b04bf6e8cd401d595d0423f6ebf6b57512ea7642ba201ea30160b050c7"],[510,"85b5122f6cf825d8034e2363f89ff4486c5df7dee72a99f4f6fc2e270ddf59eb","62e0c6d0055b9d6febfe02fc76a260b1f9fd28d1f779557541b2d45e61736944"],[570,"360a233a70ecd4c81368ef1c5e53c5e63b387f90257925fa2d0d0d513d7700e0","cbe6de172f1b46586a13a7d5c529232e400abd8186b267dbce1acc7d58dbf235"],[599,"7ae2b8928ba5783ef2f34406c272e82ed7a9e76acbbf2f77e90e67b43e679fe4","14ed650e62bffcf07dd149512c6e2629e0dae455d4ff0f1a1b48d4c82ec63d86"]],"reduced":[[1,"4f3ace2eebb554d3e4ac3f357e31285fdbf792a9cdfc18ef440b6de14de491ac","7c1323137d5ffd31b739bb60a00768a0ebfb9ba3449b72ff7c865a07f6202fde"],[6,"1379a1087c80f1de9e1d9e16fad8df5064d016d5962b8ac4f102e817544cee16","df5a7c4ecf8640fcace541e364bc646e171b37e810aa180d6777e546b27f1b62"],[24,"7f3abe348389de4dd05dd0683dc6b65a86c4b42ef98d5ba042810601f4dbfdf0","adab1ca603383c0130b66d7581bdfb7f716ffaa9a117fc5404e6caaf7cd0de9b"],[42,"6de4e6242e0a55591ada29877a3d2c1a7d668ce75d6e28b733de025cc22d7563","764a673d2d735818977bf0e1b349ef023a51f8f5cb9e5b332863818bc2e21486"],[60,"c132beb4389586269244b5cf1aa73b8c5f3916b7e882228e8bdf76663e5875a0","7d11d28329032428eb577f27c2ed0893696ecf07b9e76ddcbad9fea69da20285"],[78,"e9cc6b2d0e5868284befc619ceae2caaa1c5689b03b85a43bb3c573d7649ad6c","6530e985809bd64751b2cea805ac371ab08b903d231330df178ebfea70da8acb"],[126,"e5046d26ece3724c7af27e692a548b503a6730f18959c3e9b468546238c02271","19566c40e191c4b3bc2d7236c0527090dbaa65a9949c9237ad1a31566d1d8d1d"],[186,"d0842c567d1b1f3deb1df709e78d9040b854ab8b9777a628ec06cb088bbe1cb2","536f6d8f5ba2bbff23e40e7bdd9be1ff0c386e93838c0b59f8b270eab31556ab"],[246,"625cbd3b1d0013e19f596fa9bf722c39c314f5ee253b0d4c0702921da05ff580","a530f29a4b3fe5cfe195a12d1fc211aa18590c6dbdefe0611dc8332f9968cc75"],[306,"5123bbbdd0b228c3d384b4be84519145c4e6ababd6894cdf0a40bb0da1b93583","882daec0706c3805c40df0704865c7d15f453ad2bfcf8523da00056f1e8dcf1e"],[360,"2d80e0656f52d39fb645b10948d19f1ab50e7137a730c259bc650f88e310d603","ecb96e34dd3f6f3df2e19757e0a1f5a7bc7a4916721deb14f62322cb705061af"],[420,"24b26e3c59f3a5a5233ec8730cdcf7f5831ed8fe2c570e0b48a01265aa75bad1","a642315e21b631d33a9d51c600ba715e9cfb3c308c5b5d51e97e58a0192105e1"],[480,"d0e0dc2273cebf78d2d99970e1369cabd61ec821153ca6227c9a30c587184d99","e621e80b905b06dfc0841b6fd33a9f53bf4d1810e68e39d467c57edb948acb1f"],[540,"bc417768bdf6c5b57307cad1b37f7c9553992fbc2a37baa6a68a406a412ec948","fb3fa7cb97ca464a6bac7d6ff95e3a221065632f22a4c4438bdade94d071cab0"],[570,"adeb0f7b4d264b3bb578af544c6c84af1c790f8329505db4c57bec1441f13870","3051338efbd04eb51de8eea59b8c11eebf6d410685c85e67ba10b33bd9905543"],[599,"7cb89542314dac68acf630694e1bb3f5acf52314f2dbc0ef476f460606b26ff8","3051338efbd04eb51de8eea59b8c11eebf6d410685c85e67ba10b33bd9905543"]]}

class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".mjs":"text/javascript"}
    protocol_version="HTTP/1.1"
    def log_message(self,*_):pass
class Server(ThreadingHTTPServer):
    request_queue_size=128;daemon_threads=True

def sha_bytes(b):return hashlib.sha256(b).hexdigest()
def digest(obj):return sha_bytes(json.dumps(obj,sort_keys=True,separators=(",",":"),allow_nan=False).encode())
def snap(page):
    return page.evaluate("""()=>{const c=document.querySelector('#stage'),r=c.getBoundingClientRect(),t=document.querySelector('#target').getBoundingClientRect(),body=document.body,main=document.querySelector('main').getBoundingClientRect(),bp=getComputedStyle(body),pad=[parseFloat(bp.paddingLeft),parseFloat(bp.paddingRight)];return {
      ready:window.__kitchenReady??null,error:window.__kitchenError??null,lifecycle:window.__kitchenLifecycle?.()??null,
      raw:window.__kitchenRawCounters?.()??null,live:window.__kitchenLiveSnapshot?.()??null,
      hidden:document.hidden,dimensions:[c.width,c.height],rect:r.toJSON(),target:t.toJSON(),
      viewport:[Math.min(innerWidth,body.clientWidth||innerWidth),Math.min(innerHeight,document.documentElement.clientHeight||innerHeight)],
      layoutWidth:Math.min(innerWidth,Math.round(main.width+pad[0]+pad[1])),mainRect:main.toJSON(),bodyRect:body.getBoundingClientRect().toJSON(),bodyPadding:pad,bodyClient:[body.clientWidth,body.clientHeight],bodyScroll:[body.scrollWidth,body.scrollHeight],rootClient:[document.documentElement.clientWidth,document.documentElement.clientHeight],
      dpr:devicePixelRatio,clip:getComputedStyle(c).clipPath,events:window.__densityTrustedEvents??[],scroll:[scrollX,scrollY],caption:document.querySelector("#caption").textContent,status:document.querySelector("#status").textContent
    }}""")
def visible(page,yes=True):
    page.wait_for_function("yes=>document.hidden===!yes",arg=yes,polling=100,timeout=10000)
def ready(page):
    page.wait_for_function("!!window.__kitchenReady||!!window.__kitchenError",timeout=30000)
    s=snap(page);assert s["ready"] and not s["error"],s
    w=s["ready"]["witness"];assert w["backend"]=="raw-native",w
    if not w["physicalCandidate"]:assert w["correctnessOnly"] is True,w
    assert s["lifecycle"]["boot"]["renderSubmissions"]>=1
    return s
def assert_clip(s):
    values=[float(v) for v in re.findall(r"(-?\d+(?:\.\d+)?)%",s["clip"])]
    want=[v for x,y in CLIP for v in (100*x/SIZE[0],100*y/SIZE[1])]
    assert len(values)==len(want) and max(abs(a-b) for a,b in zip(values,want))<.001,(s["clip"],want)
def expected(s):
    vw=s["layoutWidth"];vh=s["viewport"][1];dpr=s["dpr"]
    scale=min(1.7,max(1,vw-24)/SIZE[0],max(1,vh-160)/SIZE[1])
    cw,ch=(max(1,math.floor(n*scale)) for n in SIZE)
    bs=min(2.25,scale*max(1,dpr))
    bw,bh=(min(math.floor(n*2.25),max(c,math.floor(n*bs+.5))) for n,c in zip(SIZE,(cw,ch)))
    return cw,ch,bw,bh
def assert_layout(s,settled=True):
    cw,ch,bw,bh=expected(s);r=s["rect"]
    assert abs(r["width"]-cw)<.01 and abs(r["height"]-ch)<.01,(r,(cw,ch))
    assert r["left"]>=-.01 and r["right"]<=s["viewport"][0]+.01,(r,s["viewport"])
    m,b,pad=s["mainRect"],s["bodyRect"],s["bodyPadding"]
    assert r["left"]>=m["left"]-.01 and r["right"]<=m["right"]+.01,(r,m)
    assert r["left"]>=b["left"]+pad[0]-.01 and r["right"]<=b["right"]-pad[1]+.01,(r,b,pad)
    assert abs(s["scroll"][0])<.01 and s["bodyScroll"][0]<=s["bodyClient"][0],(s["scroll"],s["bodyScroll"],s["bodyClient"])
    assert_clip(s)
    if settled:
        assert s["dimensions"]==[bw,bh] and s["raw"]["backingWidth"]==bw and s["raw"]["backingHeight"]==bh,s
        assert s["raw"]["drawingBufferWidth"]==bw and s["raw"]["drawingBufferHeight"]==bh,s
        assert bw<=573 and bh<=614
        p=s["lifecycle"]["preview"];assert p["pending"] is None and not p["timerPending"],p
        assert p["committed"]["backingWidth"]==bw and p["committed"]["backingHeight"]==bh,p
    return cw,ch,bw,bh
def point(s,p):
    sx,sy,ox,oy=PROJECT;r=s["rect"]
    return (r["left"]+(p[0]*sx+ox)*r["width"]/SIZE[0],r["top"]+(p[1]*sy+oy)*r["height"]/SIZE[1])
def near(p,q,tol=1.25):
    return p is not None and math.dist(p,q)<=tol
def track(page):
    page.evaluate("""()=>{window.__densityTrustedEvents=[];for(const type of ['click','pointermove','pointerdown','pointerup'])document.addEventListener(type,e=>{
      if(e.target?.id==='stage'||e.target?.id==='target'||e.target?.id==='free'){
       const r=document.querySelector('#stage').getBoundingClientRect();
       window.__densityTrustedEvents.push({type,target:e.target.id,trusted:e.isTrusted,x:e.clientX,y:e.clientY,
        rect:r.toJSON(),scroll:[scrollX,scrollY],caption:document.querySelector('#caption').textContent,
        status:document.querySelector('#status').textContent});
      }
    },true)}""")
def rect_signature(s,document_position=False):
    r=s["rect"];x,y=r["x"],r["y"]
    if document_position:x+=s["scroll"][0];y+=s["scroll"][1]
    return [x,y,r["width"],r["height"]]
def assert_stable_layout(a,b,folder,label,expected=None,document_position=False,events=True):
    start=rect_signature(a,document_position);end=rect_signature(b,document_position)
    # Capturing actual event rects proves pointermove cannot relocate the
    # stage before pointerdown/up; no synthetic coordinates or test relaxation.
    seq=b["events"][len(a["events"]):] if events else []
    measured=[start]+[rect_signature(e,document_position) for e in seq]+[end]
    max_delta=max(abs(v-i) for row in measured for v,i in zip(row,start))
    row={"case":label,"proposedWorld":expected,"before":start,"after":end,
         "beforeCaption":a["caption"],"afterCaption":b["caption"],"beforeStatus":a["status"],"afterStatus":b["status"],
         "eventTrace":seq,"documentPosition":document_position,"maxDeltaCssPx":max_delta}
    path=folder/"layout-trace.json";saved=json.loads(path.read_text()) if path.exists() else []
    saved.append(row);path.write_text(json.dumps(saved,indent=2)+"\n")
    # One CSS layout quantization unit plus minor floating-point slack.
    assert max_delta<=.0625,(label,max_delta,start,end,seq)
    return row
def assert_resources(before,after):
    for k in ("rendererBuilds","rawPreflights","recoveryBuilds","contextLosses","contextRestores","fetches","decodeStarts"):
        assert before["lifecycle"]["boot"][k]==after["lifecycle"]["boot"][k],(k,before["lifecycle"],after["lifecycle"])
    for k in ("uploads","uploadedPixels","allocatedPixels"):
        assert before["raw"][k]==after["raw"][k],(k,before["raw"],after["raw"])
def arm_resize_trace(page):
    # Record actual viewport and root-size notifications. No synthetic events,
    # no writes to production layout, bounded test-only diagnostics.
    page.evaluate("""()=>{
      window.__densityResizeObserver?.disconnect();
      window.__densityResizeEvents=[];
      if(window.__densityResizeListener){removeEventListener('resize',window.__densityResizeListener);visualViewport?.removeEventListener('resize',window.__densityVisualResizeListener);}
      const take=kind=>{
        if(window.__densityResizeEvents.length>=64)return;
        const c=document.querySelector('#stage'),l=window.__kitchenLifecycle?.();
        window.__densityResizeEvents.push({kind,hidden:document.hidden,inner:[innerWidth,innerHeight],client:[document.documentElement.clientWidth,document.documentElement.clientHeight],bodyClient:[document.body.clientWidth,document.body.clientHeight],bodyScroll:[document.body.scrollWidth,document.body.scrollHeight],
          scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],visual:visualViewport?[visualViewport.width,visualViewport.height]:null,
          dpr:devicePixelRatio,rect:c.getBoundingClientRect().toJSON(),preview:l?.preview??null});
      };
      window.__densityResizeListener=()=>take('window.resize');addEventListener('resize',window.__densityResizeListener);
      window.__densityVisualResizeListener=()=>take('visualViewport.resize');visualViewport?.addEventListener('resize',window.__densityVisualResizeListener);
      if(typeof ResizeObserver==='function'){window.__densityResizeObserver=new ResizeObserver(()=>take('root.resizeObserver'));window.__densityResizeObserver.observe(document.body);}
      take('armed');
    }""")
def resize_state(page):
    # This is compact: no scene/command or event-history copies in each poll.
    return page.evaluate("""()=>{
      const c=document.querySelector('#stage'),r=c.getBoundingClientRect(),root=document.documentElement,body=document.body,main=document.querySelector('main').getBoundingClientRect(),bp=getComputedStyle(body),pad=[parseFloat(bp.paddingLeft),parseFloat(bp.paddingRight)],l=window.__kitchenLifecycle?.()??null,g=window.__kitchenRawCounters?.()??null;
      return {ready:!!window.__kitchenReady,error:window.__kitchenError??null,hidden:document.hidden,
        viewport:[Math.min(innerWidth,body.clientWidth||innerWidth),Math.min(innerHeight,root.clientHeight||innerHeight)],
        layoutWidth:Math.min(innerWidth,Math.round(main.width+pad[0]+pad[1])),mainRect:main.toJSON(),bodyRect:body.getBoundingClientRect().toJSON(),bodyPadding:pad,bodyClient:[body.clientWidth,body.clientHeight],bodyScroll:[body.scrollWidth,body.scrollHeight],scrollPosition:[scrollX,scrollY],
        inner:[innerWidth,innerHeight],client:[root.clientWidth,root.clientHeight],scroll:[root.scrollWidth,root.scrollHeight],
        visual:visualViewport?[visualViewport.width,visualViewport.height]:null,dpr:devicePixelRatio,
        gutter:getComputedStyle(root).scrollbarGutter,overflow:getComputedStyle(root).overflowY,
        rect:r.toJSON(),inlineCss:[c.style.width,c.style.height],dimensions:[c.width,c.height],
        lifecycle:l,raw:g,status:document.querySelector('#status').textContent,caption:document.querySelector('#caption').textContent};
    }""")
def resize_ready(s):
    if not s["ready"] or s["error"] or s["hidden"] or not s["lifecycle"] or not s["lifecycle"]["preview"]:return False
    p=s["lifecycle"]["preview"];cw,ch,bw,bh=expected(s)
    return (not p["timerPending"] and p["pending"] is None and
      p["measured"]["cssWidth"]==cw and p["measured"]["cssHeight"]==ch and
      p["committed"]["backingWidth"]==bw and p["committed"]["backingHeight"]==bh)
def wait_settled(page,folder,label,target,before):
    # Never hide a real context HOLD or a visibility loss behind generic RAF
    # polling timeout. Preserve immediate post-emulation and timeout evidence
    # even if subsequent assertions fail. Timeout budget is a test guard only.
    trace={"label":label,"requestedViewport":target,"before":before,"polls":[],"events":[]}
    path=folder/f"resize-{label}-trace.json"
    started=time.monotonic()
    try:
        while True:
            s=resize_state(page);s["expected"]=list(expected(s));trace["polls"].append(s)
            if s["error"] or (s["lifecycle"] and s["lifecycle"]["contextBlocked"]):
                raise RuntimeError(f"Resize {label} entered HOLD: {s['error'] or s['status']}")
            if s["hidden"]:raise RuntimeError(f"Resize {label} no longer actually visible")
            if resize_ready(s):
                final=ready(page);assert_layout(final);trace["outcome"]="settled";return final
            if time.monotonic()-started>=10:
                raise TimeoutError(f"Resize {label} unresolved: measured/committed/expected and timers in resize trace")
            page.wait_for_timeout(125)
    except Exception as e:
        trace["outcome"]=repr(e)
        # A final compact actual state even if the last evaluation itself failed.
        try:trace["atFailure"]=resize_state(page)
        except Exception as snapshot_error:trace["snapshotError"]=repr(snapshot_error)
        try:page.screenshot(path=str(folder/f"resize-{label}-failure.png"),timeout=5000)
        except Exception as screenshot_error:trace["screenshotError"]=repr(screenshot_error)
        raise
    finally:
        try:trace["events"]=page.evaluate("window.__densityResizeEvents??[]")
        except Exception as event_error:trace["eventError"]=repr(event_error)
        path.write_text(json.dumps(trace,indent=2)+"\n")

def guided(page,folder):
    track(page);rows=[]
    for i,p in enumerate(POINTS):
        page.wait_for_function("i=>window.__kitchenLiveSnapshot()?.idx===i&&!document.querySelector('#next').disabled&&!document.querySelector('#target').hidden",arg=i,timeout=30000)
        s=ready(page);assert_layout(s);x,y=point(s,p);t=s["target"]
        assert math.dist((x,y),(t["left"]+t["width"]/2,t["top"]+t["height"]/2))<1.1,(i,x,y,t)
        page.locator("#target").click()
        page.wait_for_function("i=>window.__kitchenLiveSnapshot()?.idx===i",arg=i+1,timeout=10000)
        after=ready(page)
        assert_stable_layout(s,after,folder,f"guided-{i}",p)
        assert near(after["live"]["state"]["player"],p,1e-6),(i,p,after["live"])
        trusted=[e for e in after["events"] if e["target"]=="target" and e["type"]=="click"]
        assert len(trusted)==i+1 and all(e["trusted"] for e in trusted),trusted
        rows.append({"point":p,"css":[x,y],"after":after["live"]})
    page.wait_for_function("window.__kitchenLiveSnapshot()?.frame===599",timeout=30000)
    page.locator("#stage").screenshot(path=str(folder/"guided-final.png"),scale="device")
    return rows

def free_pointer(page,folder):
    guided_final=ready(page)
    page.locator("#free").click()
    page.wait_for_function("window.__kitchenLiveSnapshot()?.free===true",timeout=10000)
    free_initial=ready(page)
    # A real deliberate browser scroll to the outer controls may alter screen
    # origin; the document-space canvas box must still stay fixed.
    assert_stable_layout(guided_final,free_initial,folder,"guided-to-free",document_position=True,events=False)
    track(page)
    # Known accepted source points from actual old matched gameplay.
    rows=[]
    def move(p):
        base=ready(page);x,y=point(base,p);page.mouse.move(x,y)
        page.wait_for_function("p=>{const q=window.__kitchenLiveSnapshot()?.state?.player;return !!q&&Math.hypot(q[0]-p[0],q[1]-p[1])<=1.25}",arg=p,timeout=10000)
        s=ready(page)
        assert_stable_layout(base,s,folder,"free-move",p)
        assert near(s["live"]["state"]["player"],p)
        assert any(e["target"]=="stage" and e["trusted"] and e["type"]=="pointermove" for e in s["events"]),s["events"]
        return x,y,s
    for p in ([255,210],[341,215],[304.34746413934425,321.7313949742268]):
        # Stool actions may be valid even where ordinary movement is not;
        # preserve native action ownership rather than require canMove first.
        b=ready(page);x,y=point(b,p);serial=b["live"]["state"]["kitchen"]["serial"];events=b["live"]["state"]["events"]
        page.mouse.click(x,y)
        page.wait_for_function("b=>window.__kitchenLiveSnapshot()?.state?.events>b",arg=events,timeout=10000)
        a=ready(page)
        assert_stable_layout(b,a,folder,"free-click",p)
        assert a["live"]["state"]["events"]==events+1
        assert near(a["live"]["state"]["player"],p),(p,a["live"])
        if p!=[304.34746413934425,321.7313949742268]:assert a["live"]["state"]["kitchen"]["serial"]==serial+1
        assert any(e["target"]=="stage" and e["type"]=="pointerdown" and e["trusted"] for e in a["events"])
        assert any(e["target"]=="stage" and e["type"]=="pointerup" and e["trusted"] for e in a["events"])
        rows.append({"point":p,"after":a["live"]})
    move([355,290]);move([360,320]);move([320,250])
    page.locator("#stage").screenshot(path=str(folder/"free-before-resize.png"),scale="device")
    return rows,move

def resize_checks(page,context,move,folder,target,returned_target):
    before=ready(page);assert_layout(before);arm_resize_trace(page)
    pre=resize_state(page)
    page.set_viewport_size(target)
    after=wait_settled(page,folder,"first",target,pre);assert_resources(before,after)
    expected_delta=int(before["dimensions"]!=after["dimensions"])
    assert after["raw"]["backingResizes"]==before["raw"]["backingResizes"]+expected_delta
    assert after["lifecycle"]["preview"]["backingCommits"]==before["lifecycle"]["preview"]["backingCommits"]+expected_delta
    move([340,270]);page.locator("#stage").screenshot(path=str(folder/"free-after-resize.png"),scale="device")
    # Host tab visibility is separately held until native-CDP lifecycle test.
    # Test the return resize visibly instead of pretending hidden.
    arm_resize_trace(page);pre=resize_state(page)
    page.set_viewport_size(returned_target)
    returned=wait_settled(page,folder,"return",returned_target,pre);assert_resources(after,returned)
    assert returned["raw"]["backingResizes"]==after["raw"]["backingResizes"]+int(after["dimensions"]!=returned["dimensions"])
    move([355,290])
    page.locator("#stage").screenshot(path=str(folder/"free-after-return.png"),scale="device")
    return {"before":before,"after":after,"returned":returned,"hiddenResize":"HOLD: separate genuine native-CDP tab visibility qualification"}

def fixture_checks(context,url,folder):
    report={}
    for label,rows in FIXTURE_DIGESTS.items():
        p=context.new_page();p.bring_to_front();p.goto(url+("&reduced=1" if label=="reduced" else ""),wait_until="domcontentloaded")
        s=ready(p);assert s["dimensions"]==list(SIZE)
        assert s["ready"]["witness"]["fullCrop"]==list(SIZE) and s["lifecycle"].get("preview") is None
        assert_clip(s);samples=[]
        for n,st,cmd in rows:
            r=p.evaluate("n=>window.__kitchenFixture.stepTo(n)",n)
            assert r["frame"]==n and digest(r["state"])==st and digest(r["commands"])==cmd,(label,n)
            samples.append({"frame":n,"stateSHA":st,"commandSHA":cmd})
        final=snap(p);assert final["raw"]["frames"]==600 and final["raw"]["uploads"]==s["raw"]["uploads"]
        assert final["lifecycle"]["boot"]["fixtureSimulationSteps"]==600 and final["dimensions"]==list(SIZE)
        p.locator("#stage").screenshot(path=str(folder/f"{label}-fixture.png"),scale="css")
        report[label]={"samples":samples,"final":final["raw"]};p.close()
    return report

def run(stage,out,route,entry,expected_sha,strict_route):
    stage=Path(stage).resolve();out=Path(out).resolve();out.mkdir(parents=True,exist_ok=True)
    assert (stage/entry).resolve().is_relative_to(stage) and (stage/route).resolve().is_relative_to(stage) and (stage/strict_route).resolve().is_relative_to(stage)
    actual_sha=sha_bytes((stage/entry).read_bytes());assert actual_sha==expected_sha
    report={"scope":"actual headed browser visible raw preview density and trusted input correctness; hidden resize HOLD; no timing/FPS/physical GPU claim",
            "entrySHA256":actual_sha,"releaseGatePass":False,"failures":[],"cases":[],"pageErrors":[],"foreignRequests":[]}
    try:
        with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
            root=Path(td);shutil.copytree(stage,root/"Site"/"p2")
            server=Server(("127.0.0.1",0),partial(Handler,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
            b=None
            try:
                url=f"http://127.0.0.1:{server.server_port}/Site/p2/{route}"
                b=pw.chromium.launch(channel="chrome",headless=False)
                def context(w,h,dpr):
                    c=b.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr);origin=urlsplit(url).netloc
                    def guard(r):
                        u=urlsplit(r.request.url)
                        if u.scheme in ("http","https") and u.netloc!=origin:report["foreignRequests"].append(r.request.url);r.abort()
                        else:r.continue_()
                    c.route("**/*",guard);return c
                # Normal physical preflight is tested without explicit software flag.
                c=context(900,760,1);p=c.new_page();p.goto(f"http://127.0.0.1:{server.server_port}/Site/p2/{strict_route}?backend=raw&witness=1&correctnessOnly=1",wait_until="domcontentloaded")
                p.wait_for_function("!!window.__kitchenReady||!!window.__kitchenError",timeout=30000);s=snap(p);report["strictNormal"]=s
                if s["ready"]:assert s["ready"]["witness"]["physicalCandidate"] is True
                else:assert s["error"] and any(k in s["error"] for k in ("no live WebGL2 context","GPU identity unavailable","software or virtual renderer:","unrecognized GPU:"))
                c.close()
                c=context(900,760,1);c.on("page",lambda p:p.on("pageerror",lambda e:report["pageErrors"].append(str(e))))
                report["fixture"]=fixture_checks(c,url+"?fixture=1&backend=raw&correctnessOnly=1",out);c.close()
                for name,w,h,dpr,resized in (("wide-dpr1",900,760,1,{"width":320,"height":568}),("narrow-dpr2",320,568,2,{"width":250,"height":500})):
                    folder=out/name;folder.mkdir();c=context(w,h,dpr)
                    c.on("page",lambda p:p.on("pageerror",lambda e:report["pageErrors"].append(str(e))))
                    p=c.new_page();p.goto(url+"?backend=raw&diagnosticInteraction=1&correctnessOnly=1&witness=1&profile=1",wait_until="domcontentloaded");p.bring_to_front();visible(p)
                    initial=ready(p);assert_layout(initial);p.locator("#stage").screenshot(path=str(folder/"initial.png"),scale="device")
                    rows=guided(p,folder);free,move=free_pointer(p,folder);resizes=resize_checks(p,c,move,folder,resized,{"width":w,"height":h})
                    report["cases"].append({"name":name,"initial":initial,"guided":rows,"freeClicks":free,"resize":resizes});c.close()
                    (out/"summary.json").write_text(json.dumps(report,indent=2)+"\n")
                assert not report["pageErrors"] and not report["foreignRequests"],(report["pageErrors"],report["foreignRequests"])
            finally:
                if b:b.close()
                server.shutdown();server.server_close()
    except Exception as e:report["failures"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc())
    report["visibleDensityCorrectnessPass"]=not report["failures"] and len(report["cases"])==2 and set(report.get("fixture",{}))=={"normal","reduced"}
    (out/"summary.json").write_text(json.dumps(report,indent=2)+"\n");return 0 if report["visibleDensityCorrectnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage");p.add_argument("out");p.add_argument("--route",required=True);p.add_argument("--entry",required=True);p.add_argument("--entry-sha",required=True)
    p.add_argument("--strict-route",required=True)
    a=p.parse_args();raise SystemExit(run(a.stage,a.out,a.route,a.entry,a.entry_sha,a.strict_route))

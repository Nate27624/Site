"""Actual software browser ivy qualification, exact source overlap/order and trusted behavior."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64,hashlib
from PIL import Image
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="93502ca285d20709e72a91a2f384bb5ac38265b3"
CAND="b555b52731e7a9500b74e9db80829d1d389799cb"
TREE="33185f29a9e0e1d6a9d94ebf4ed1b5c7b7608705"
class ProofServer(http.server.ThreadingHTTPServer):
 request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
REF_JS="""async ({layer,manifest,view})=>{
 const [l,t,r,b]=layer.inside,w=r-l,h=b-t,[vw,vh]=view,a=manifest.atlasSize,[cw,ch]=manifest.cell,[sw,sh]=manifest.stride,pad=manifest.padding,indices=layer.indices;
 const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
 if(!window.__ivyReference){
  const bitmap=await createImageBitmap(await (await fetch("./workshop-ivy-direct/ivy-direct-cels.webp",{cache:"force-cache"})).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
  const canvas=new OffscreenCanvas(vw,vh),gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});
  if(!gl||bitmap.width!==a[0]||bitmap.height!==a[1])throw Error("Independent source texture decode");
  const vert='#version 300 es\\nprecision highp float;precision highp int;uniform int phase;uniform vec4 crop,cell;uniform vec2 size,asize;out vec2 uv;void main(){if(phase==0){vec2 a[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));gl_Position=vec4(a[gl_VertexID],0.,1.);uv=vec2(0.);}else{vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vec2 v=crop.xy+q*crop.zw;gl_Position=vec4(v/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=cell.xy+q*cell.zw;}}';
  const frag='#version 300 es\\nprecision highp float;precision highp int;uniform sampler2D s,d;uniform int phase;uniform vec2 origin;in vec2 uv;out vec4 color;void main(){color=phase==0?texelFetch(d,ivec2(gl_FragCoord.xy-origin),0):texture(s,uv);}';
  const shader=(kind,source)=>{const q=gl.createShader(kind);gl.shaderSource(q,source);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));return q;};
  const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const tex=(unit,filter)=>{const q=gl.createTexture();gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,q);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return q;};
  const src=tex(gl.TEXTURE0,gl.LINEAR);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);bitmap.close();
  const dst=tex(gl.TEXTURE1,gl.NEAREST),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,"s"),0);gl.uniform1i(gl.getUniformLocation(program,"d"),1);
  window.__ivyReference={canvas,gl,program,src,dst,vao};
 }
 const {canvas,gl,program,src,dst,vao}=window.__ivyReference;if(canvas.width!==vw||canvas.height!==vh)throw Error("Unexpected independent reference resize");
 gl.viewport(0,0,vw,vh);gl.enable(gl.SCISSOR_TEST);gl.scissor(l,vh-b,w,h);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dst);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,raw(layer.before));gl.useProgram(program);gl.bindVertexArray(vao);
 const u=(n,...v)=>gl["uniform"+v.length+"f"](gl.getUniformLocation(program,n),...v);const [x,y,bw,bh]=layer.box;u("crop",x,y,bw,bh);u("size",vw,vh);u("asize",...a);u("origin",l,vh-b);
 gl.disable(gl.BLEND);gl.uniform1i(gl.getUniformLocation(program,"phase"),0);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(gl.getUniformLocation(program,"phase"),1);for(const idx of indices){u("cell",((idx%manifest.cols)*sw+pad)/a[0],(Math.floor(idx/manifest.cols)*sh+pad)/a[1],cw/a[0],ch/a[1]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}const rgba=new Uint8Array(w*h*4);gl.readPixels(l,vh-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);if(gl.getError()!==gl.NO_ERROR)throw Error("Independent reference GPU draw");
 return encode(rgba);
}"""
def compare_gpu(p,layer,manifest,view):
 reference=base64.b64decode(p.evaluate(REF_JS,{"layer":layer,"manifest":{k:manifest[k] for k in ("atlasSize","cell","stride","padding","cols")},"view":view}))
 actual=base64.b64decode(layer["after"]);assert len(reference)==len(actual)
 e=sorted(abs(a-b) for i,(a,b) in enumerate(zip(reference,actual)) if i%4!=3)
 return {"mean":sum(e)/len(e),"p95":e[int(.95*(len(e)-1))],"max":max(e),"pass":max(e)==0,"indices":layer["indices"]}
def main(root,out):
 out.mkdir();report={"scope":"Hosted software original ivy, gear/cabinet overlap, source order and trusted actions; no physical FPS","proof":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=ProofServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 art=root/"patch"/"test"/"workshop-ivy-direct";original=json.loads((art/"ivy-proof.json").read_text());manifest=dict(original["atlas"]);direct=original["directExperiment"];manifest["atlasSize"]=manifest["size"];manifest["cellSHA256"]=direct["directCellSHA256"];atlas=Image.open(art/"ivy-direct-cels.webp").convert("RGBA")
 sha=lambda b:hashlib.sha256(b).hexdigest()
 assert sha((art/"ivy-direct-cels.webp").read_bytes())==direct["directAtlasSHA256"]=="42e01496b57a7e658fc050133df67202a5223f8627576746162375c2868c7eaa" and sha((art/"table-consolidated-2.webp").read_bytes())==direct["cleanPlateSHA256"]=="ec0e8deedfca6408496fd86e6f98195196cbbe1a16ac89c6aa89695eb421b262" and direct["all138DirectRecompositionMax"]==0 and direct["outsideChanged"]==0 and direct["reducedIndex"]==138
 assert atlas.size==tuple(manifest["atlasSize"]) and original["gearOverlap"]==285 and original["selectedChangeSupport"]==281 and original["sourceSupportPixels"]==2389 and original["trusted"]["retrigger"] and original["reduced"]["pixelsFrozen"]
 assert all(q["meanPremul"]<=1.5 and q["p95"]<=4 and q["max"]<=18 for q in original["nativeCompositions"]+manifest["concurrentGearCases"])
 cw,ch=manifest["cell"];sw,sh=manifest["stride"];pad=manifest["padding"]
 def cell(i):
  x=(i%manifest["cols"])*sw+pad;y=(i//manifest["cols"])*sh+pad
  return atlas.crop((x,y,x+cw,y+ch))
 assert all(sha(cell(i).tobytes())==v for i,v in enumerate(manifest["cellSHA256"]))
 hits=(root/"patch"/"test"/"workshop-ivy"/"ivy-hit.bin").read_bytes();assert len(hits)==27048 and sha(hits)==manifest["hitSHA256"]=="328627bf13e11f0eb2305f32c6ef38acfd3c26e5cbb6eb28927376e99c9b567b"
 import math
 def authored(s):
  a=.017*math.sin(.8*s["t"])+.09*math.sin(5*s["age"])*math.exp(-s["age"])
  return abs(a-s["angle"])<1e-8 and abs((manifest["angleMin"]+(manifest["angleMax"]-manifest["angleMin"])*s["index"]/(manifest["count"]-1))-s["angle"])<=.00051
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(browser,arm,viewport,dpr,proof=False,reduced=False,perf=False):
  c=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page()
  if perf:p.add_init_script("window.__ivyPerfMode=true")
  if proof:p.add_init_script("""window.__ivyProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  errors=[];requests=[];p.on("request",lambda req:requests.append(req.url));p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.goto(f"{origin}/{arm}/test/g8-ivy.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(p.evaluate("window.__NATIVE_ERROR??null"),errors)
  assert prof(p)["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
  assert prof(p)["sourceSeal"]["worldMapSHA256"]=="3ef88259cdd55f641e26a4552e2da99da017f1236301aa6125273835feac2183" and prof(p)["sourceSeal"]["composedTableSHA256"]==("09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430" if arm=="base" else "ec0e8deedfca6408496fd86e6f98195196cbbe1a16ac89c6aa89695eb421b262")
  if arm=="patch":assert prof(p)["sourceSeal"]["buildTree"]==TREE and prof(p)["sourceSeal"]["ivyParentGearPlateSHA256"]=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
  q=prof(p);assert q["sourceSeal"]["sakuraPlateSHA256"]=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05" and q["sourceCounters"]["sakuraRaster"]["sakura-body"]["uploads"]==1
  assert {x["name"] for x in q["entryBoot"]["phaseMarks"]}>={"canonical-map","gear-map","sakura-images","registry-start","backend-ready","ui-ready"}
  if not proof:assert q["entryBoot"]["visibleToFirstSubmissionWallMs"]>=0 and q["sourceCounters"]["assetRegistry"]["startupFetchBatch"]["maxInFlight"]>0
  assert all(any(x.endswith(y) for x in requests) for y in ("/test/projector-variant/house-3.webp",("/test/gear-variant/table-consolidated-2.webp" if arm=="base" else "/test/workshop-ivy-direct/table-consolidated-2.webp"),"/test/sakura-variant/base-consolidated-0.webp","/test/dial-variant/house-consolidated-1.webp")),requests
  assert not any(x.endswith(("/test/house-3.webp","/test/beam-variant/house-3.webp","/test/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-workshop-variant/table-consolidated-2.webp","/test/base-consolidated-0.webp","/test/house-consolidated-1.webp")) for x in requests),requests
  if arm=="patch":assert sum(x.endswith("/test/workshop-ivy-direct/ivy-direct-cels.webp") for x in requests)==1 and sum(x.endswith("/test/workshop-ivy/ivy-hit.bin") for x in requests)==1 and not any(x.endswith(("/test/gear-variant/table-consolidated-2.webp","/test/workshop-ivy/ivy-cels.webp")) for x in requests),requests
  return c,p
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def receipt(p):
  p.wait_for_function("()=>window.__ivyReceipt&&!window.__ivyReceipt.pending&&!!window.__ivyPending",timeout=90000,polling=100)
  return p.evaluate("__ivyReceipt")
 def step(p,elapsed=100):
  old=receipt(p)["revision"];p.evaluate("elapsed=>window.__ivyStep(elapsed)",elapsed)
  p.wait_for_function("old=>window.__ivyReceipt?.revision>old&&!window.__ivyReceipt.pending&&!!window.__ivyPending",arg=old,timeout=90000,polling=100)
  return receipt(p)
 def click(p,pt):p.mouse.click(*world(p,pt))
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 def action(p,pt,portal=False):
  key="portalOpeningActions" if portal else "hitActions";old=prof(p)["actions"][key];click(p,pt);p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.old",arg={"key":key,"old":old},timeout=25000)
 ivy=(1082.5,597.484375);gear=(1125.359375,587.4434375);upper=(1178,447)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5),("compact-projected",{"width":430,"height":740},1)]:
    sides={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      idle=receipt(p);assert idle["revision"]==30
      ambient=[step(p) for _ in range(6)]
      click(p,ivy);r1=[step(p) for _ in range(8)]
      click(p,gear);r2=[step(p) for _ in range(12)]
      click(p,upper);r3=[step(p) for _ in range(8)]
      click(p,ivy);r4=[step(p) for _ in range(8)]
      finish=[step(p) for _ in range(12)]
      captures=ambient+r1+r2+r3+r4+finish;refs={}
      if arm=="patch":
       assert all(w["ivy"] and authored(w["ivy"]) for w in captures)
       assert len(set(w["ivy"]["index"] for w in ambient))>=2 and r1[-1]["ivy"]["serial"]==1 and r4[-1]["ivy"]["serial"]==2
       for i,w in enumerate(captures):
        if w["layer"] and i%3==1:refs[i]=compare_gpu(p,w["layer"],manifest,w["view"])
       assert len(refs)>=16 and all(x["pass"] for x in refs.values()),refs
      sides[arm]=(idle,captures,refs)
     finally:c.close()
    a,z=sides["base"],sides["patch"]
    def same(v,w):return {k:v[k]==w[k] for k in ("revision","t","rect","view","frameSHA","commandSHA","pixelSHA")}
    idle=same(a[0],z[0]);rows=[same(v,w) for v,w in zip(a[1],z[1])]
    def local(v,w):
     av=base64.b64decode(v["crop"]);bv=base64.b64decode(w["crop"]);assert len(av)==len(bv)
     e=sorted(abs(a-b) for i,(a,b) in enumerate(zip(av,bv)) if i%4!=3)
     return {"mean":sum(e)/len(e),"p95":e[int(.95*(len(e)-1))],"max":max(e)}
    inner=[local(v,w) for v,w in zip(a[1],z[1])]
    report["proof"].append({"label":label,"idle":idle,"rows":rows,"source":list(z[2].values()),"inside":inner});save()
   c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
   try:
    assert prof(p)["sourceCounters"]["ivyCels"]["uploads"]==1
    click(p,(1279,627));p.wait_for_function("()=>__sakuraWitness.serial===1",timeout=30000)
    dialBefore=p.evaluate("__dialWitness.t")
    click(p,gear);p.wait_for_function("()=>__gearWitness.active",timeout=30000)
    click(p,ivy);p.wait_for_function("()=>__ivyWitness.serial===1&&__gearWitness.active",timeout=30000)
    click(p,upper);p.wait_for_function("()=>__cabinetWitness.active[0]&&__gearWitness.active&&__ivyWitness.serial===1&&__sakuraWitness.serial===1",timeout=30000)
    assert p.evaluate("__dialWitness.t")>dialBefore
    click(p,ivy);p.wait_for_function("()=>__ivyWitness.serial===2",timeout=30000)
    p.wait_for_function("()=>!__gearWitness.active&&!__cabinetWitness.active[0]",timeout=50000)
    p.set_viewport_size({"width":1280,"height":800});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",timeout=90000)
    click(p,ivy);p.wait_for_function("()=>__ivyWitness.serial===3",timeout=30000)
    action(p,(761,595));action(p,(1013,625));p.wait_for_function("()=>!document.querySelector('#printer-status').hidden",timeout=25000)
    click(p,(1013,625));p.wait_for_function("()=>document.querySelector('#printer-status').hidden",timeout=25000)
    action(p,(405.675,278.495),True);p.wait_for_function("()=>window.__passageWitness&&!window.__passageWitness.active&&!window.__passageWitness.flight",timeout=60000)
    action(p,(266,411));action(p,(259,458));assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
    p.mouse.move(*world(p,(520,520)));frames(p,3)
    box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box;p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
    p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=30000)
    p.keyboard.press("Escape");p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=30000)
    old=prof(p)["sourceCounters"]["recoveryCount"];serial=p.evaluate("__ivyWitness.serial")
    p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('Missing real context extension');window.__restore=e;e.loseContext()}")
    p.wait_for_function("()=>__nativeWorldProfile().authority.status!=='ready'",timeout=30000)
    p.wait_for_timeout(350);p.evaluate("window.__restore.restoreContext()")
    p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n",arg=old,timeout=90000)
    assert prof(p)["sourceCounters"]["ivyCels"]["uploads"]==1
    click(p,ivy);p.wait_for_function("n=>__ivyWitness.serial>n",arg=serial,timeout=30000)
    c.grant_permissions(["clipboard-read","clipboard-write"],origin=origin)
    p.get_by_role("button",name="Copy compact native world performance profile JSON").click()
    p.wait_for_function('()=>["Copied short report","Select short report"].some(x=>Array.from(document.querySelectorAll("button")).some(b=>b.textContent===x))',timeout=30000)
    short=p.evaluate('async()=>document.querySelector("#native-short-profile-text")?.value??await navigator.clipboard.readText()');compact=json.loads(short)
    assert compact["schema"]=="realm-native-profile-compact-v1" and compact["sourceSeal"]["buildCommit"]==CAND and compact["entryBoot"]["visibleToFirstSubmissionWallMs"]>=0 and compact["registryBoot"]["fetchBatch"]["maxInFlight"]>0 and len(short.encode())<=12000
    report["behavior"].append({"sakuraTrusted":True,"dialAmbientAdvancing":True,"compactCopied":True,"compactBytes":len(short.encode()),"trustedIvyRetrigger":True,"gearCabinetOverlap":True,"resize":True,"genuineContextRestore":True,"priorActions":True,"sourceCounters":prof(p)["sourceCounters"]["ivyCels"]});save()
   except BaseException:
    report["behaviorFailure"]={"profile":prof(p),"error":p.evaluate("window.__NATIVE_ERROR??null"),"source":p.evaluate("__ivyWitness")};save();raise
   finally:c.close()
   c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=True)
   try:
    click(p,ivy);p.wait_for_timeout(500);assert p.evaluate("__ivyWitness.serial===0&&__ivyWitness.reduced&&__ivyWitness.index===138") and prof(p)["sourceCounters"]["ivyCels"]["samples"]>0 and prof(p)["sourceCounters"]["ivyCels"]["lastIndex"]==138
    assert p.evaluate("__dialWitness.reduced&&__dialWitness.t===0&&__sakuraWitness.reduced")
    report["behavior"].append({"reducedNoMotion":True,"dialFrozen":True,"sakuraReduced":True});save()
   finally:c.close()
   # Same-source paired whole-frame A/B. No readPixels in these real
   # input/profile runs; source proof mode stays disabled.
   import statistics
   report["performance"]=[]
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical",{"width":1536,"height":791},2.5)]:
    arms={"base":[],"patch":[]}
    for arm in ("base","patch","patch","base"):
     c,p=open_arm(b,arm,v,dpr,perf=True)
     try:
      p.wait_for_function("()=>window.__ivyPerfFrames>=30",timeout=90000,polling=100)
      start=prof(p);counter=p.evaluate("()=>({frames:window.__ivyPerfFrames??0,splits:window.__ivyTableSplitFrames??0,rects:window.__ivyTableSplitRects??0})")
      p.wait_for_function("n=>window.__ivyPerfFrames>=n",arg=counter["frames"]+80,timeout=120000,polling=100)
      for i in range(15):
       f=p.evaluate("window.__ivyPerfFrames");p.mouse.move(v["width"]*(.48+.11*((i%5)/4)),v["height"]*(.57+.10*((i*3%7)/6)))
       p.wait_for_function("n=>window.__ivyPerfFrames>=n",arg=f+4,timeout=30000,polling=100)
      finish=prof(p);tail=p.evaluate("()=>({frames:window.__ivyPerfFrames??0,splits:window.__ivyTableSplitFrames??0,rects:window.__ivyTableSplitRects??0})")
      n=finish["sourceCounters"]["frames"]-start["sourceCounters"]["frames"];assert n>=139
      d=finish["profiler"]["renderAttemptCpuMs"];assert d["p50"]>0 and d["p95"]>0
      arms[arm].append({"frames":n,"callsPerFrame":(finish["sourceCounters"]["calls"]-start["sourceCounters"]["calls"])/n,"rootSplitFrames":tail["splits"]-counter["splits"],"rootSplitRects":tail["rects"]-counter["rects"],"renderP50Ms":d["p50"],"renderP95Ms":d["p95"],"bootMs":finish["entryBoot"]["activeVisibleBootMs"],"gpuElapsed":finish["gpuElapsed"]["wholeFrameGpuElapsedMs"] if finish.get("gpuElapsed") else None})
     finally:c.close()
    ratios={k:statistics.median(x[k] for x in arms["patch"])/statistics.median(x[k] for x in arms["base"]) for k in ("callsPerFrame","renderP50Ms","renderP95Ms","bootMs")}
    gate=all(x["rootSplitFrames"]>=139 for x in arms["base"]) and all(x["rootSplitFrames"]==0 for x in arms["patch"]) and ratios["callsPerFrame"]<1 and ratios["renderP50Ms"]<=1.05 and ratios["renderP95Ms"]<=1.05 and ratios["bootMs"]<=1.15
    report["performance"].append({"viewport":label,"arms":arms,"ratios":ratios,"pass":gate});save()
   b.close()
  report["pass"]=len(report["proof"])==3 and len(report["behavior"])==2 and all(all(r["idle"].values()) and all(all(x.values()) for x in r["rows"]) and all(x["pass"] for x in r["source"]) and all(x["mean"]<=1.5 and x["p95"]<=4 and x["max"]<=18 for x in r["inside"]) for r in report["proof"]);report["performanceGate"]=len(report["performance"])==2 and all(x["pass"] for x in report["performance"]);save();print(json.dumps(report));assert report["pass"] and report["performanceGate"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))

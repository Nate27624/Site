"""Private opt-in resting library cache: source parity, actual raw/compositor witness, A/B timing and churn."""
import functools,hashlib,http.server,json,pathlib,shutil,subprocess,threading,time,traceback,math
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
P=pathlib.Path
BASE="7828befd3f7a7a09ef71d52bc876b0c5a534ff2b"
TREE="418bd25e62fb04d57046991e2022e28298cb1d8b"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
GLYPHS="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
RUNTIME_PATCHES=json.loads("[[\" function capture(c,view){\\n  const ctx=context(c,view),rooms=Object.create(null);\",\" function capture(c,view){\\n  const arch=globalThis.__ARCH_ASSEMBLY_AUDIT,archTimed=arch?.timing===true,capAt=archTimed?performance.now():0;\\n  const ctx=context(c,view),rooms=Object.create(null);\"],[\"const snap=room.snapshot(ctx);if(measurement)\",\"const archAt=archTimed?performance.now():0;const snap=room.snapshot(ctx);if(archTimed)arch.phase(\\\"snapshot\\\",id,performance.now()-archAt,c.revision);if(measurement)\"],[\"   rooms[id]=plainFrozen(snap);\",\"   const freezeAt=archTimed?performance.now():0;rooms[id]=plainFrozen(snap);if(archTimed)arch.phase(\\\"freeze\\\",id,performance.now()-freezeAt,c.revision);if(arch?.churn)arch.observe(\\\"room\\\",id,snap,c.revision);if(id===\\\"player-room\\\"&&arch?.active)arch.player(snap.state,c.revision);if(id===\\\"library\\\")arch?.library(snap,c.revision);if(arch?.parity)arch.roomState(id,snap.state,c.revision);\"],[\"if(viewAuthority)capturedView=view;uiDirty=false;\\n }\",\"if(viewAuthority)capturedView=view;uiDirty=false;if(archTimed)arch.phase(\\\"capture-total\\\",\\\"all\\\",performance.now()-capAt,c.revision);\\n }\"],[\"  const ctx=context(c,view);\\n  if(!eventProbe){for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}}else\",\"  const ctx=context(c,view),arch=globalThis.__ARCH_ASSEMBLY_AUDIT,archTimed=arch?.timing===true,advAt=archTimed?performance.now():0;\\n  if(!eventProbe){if(archTimed){for(const [id,room] of Object.entries(roomInstances)){gate();const at=performance.now();room.advance(ctx);arch.phase(\\\"advance\\\",id,performance.now()-at,c.revision);}}else for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}}else\"],[\"  updateCount++;capture(c,view);\\n }\\n function submitCaptured\",\"  if(archTimed)arch.phase(\\\"advance-total\\\",\\\"all\\\",performance.now()-advAt,c.revision);updateCount++;capture(c,view);\\n }\\n function submitCaptured\"],[\"  const eventTokens=eventProbe?.capture(),composeAt=eventTokens?.length?eventProbe.stamp():null,out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});\",\"  const arch=globalThis.__ARCH_ASSEMBLY_AUDIT,archTimed=arch?.timing===true,archComposeAt=archTimed?performance.now():0;const eventTokens=eventProbe?.capture(),composeAt=eventTokens?.length?eventProbe.stamp():null,out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});if(archTimed)arch.phase(\\\"compose-total\\\",\\\"all\\\",performance.now()-archComposeAt,frame.revision);\"],[\"  gate();const drawAt=eventTokens?.length?eventProbe.stamp():null;require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,\\\"Native GPU submission rejected\\\");\",\"  gate();const archDrawAt=archTimed?performance.now():0,drawAt=eventTokens?.length?eventProbe.stamp():null;require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,\\\"Native GPU submission rejected\\\");if(archTimed)arch.phase(\\\"backend-submit\\\",\\\"all\\\",performance.now()-archDrawAt,frame.revision);if(arch)arch.draw(frame.revision,out.commands.length,frame.portalOpening?.pose??null);\"]]")
SCENE_PATCHES=json.loads("[[\"  commands.length=0;if(trace)trace.length=0;let expanded=0,avatarGroups=0;\",\"  const arch=globalThis.__ARCH_ASSEMBLY_AUDIT,slotTimed=arch?.slotTiming===true;commands.length=0;if(trace)trace.length=0;let expanded=0,avatarGroups=0;\"],[\"   const first=commands.length,result=s.emit(state,s,view);\",\"   const slotAt=slotTimed?performance.now():0;const first=commands.length,result=s.emit(state,s,view);if(slotTimed)arch.phase(\\\"slot-emit\\\",s.key,performance.now()-slotAt,state.revision);const validationAt=slotTimed?performance.now():0;\"],[\"   for(const c of emitted)commands.push(c);\\n   expanded+=count;\",\"   for(const c of emitted)commands.push(c);if(slotTimed)arch.phase(\\\"slot-validation-append\\\",s.key,performance.now()-validationAt,state.revision);if(arch?.churn)arch.observe(\\\"slot\\\",s.key,emitted,state.revision);\\n   expanded+=count;\"]]")
AUDIT_JS="const archAudit=(()=>{\n let mode=null,label=null,active=false,phases=[],draws=[],churnRows=[],players=[],previous=new Map(),lastLibrary=null,submittedLibrary=null,sceneState={};\n const add=(a,v)=>{if(a.length<30000)a.push(v);};\n function start(l,m){active=true;label=l;mode=m;phases=[];draws=[];churnRows=[];players=[];previous=new Map();}\n function phase(kind,scope,ms,revision){if(active)add(phases,{kind,scope,ms,revision});}\n function observe(kind,scope,value,revision){\n  if(!active||mode!==\"churn\")return;const key=kind+\":\"+scope,old=previous.get(key),now=new Set();let reused=0,objects=0,arrays=0;\n  function walk(v){if(!v||typeof v!==\"object\"||now.has(v))return;now.add(v);objects++;if(Array.isArray(v))arrays++;if(old?.nodes.has(v))reused++;for(const x of Object.values(v))walk(x);}\n  walk(value);const cmds=kind===\"slot\"&&Array.isArray(value)?value:null;\n  add(churnRows,{kind,scope,revision,objects,arrays,reused:old?reused:null,rootReused:old?old.root===value:null,commands:cmds?.length??null,commandRefsReused:old&&cmds?cmds.filter(c=>old.commands?.has(c)).length:null,topFrozen:cmds?cmds.filter(Object.isFrozen).length:null});\n  previous.set(key,{nodes:now,root:value,commands:cmds?new Set(cmds):null});\n }\n function player(s,r){if(active&&s)add(players,{revision:r,point:s.player?[...s.player]:null,ordinary:s.ordinary,pet:s.petPose?.kind??null,overlay:s.overlay??null,riders:s.riders});}\n function roomState(id,state,revision){if(parityFixed){const clean={...state};if(id==='library')delete clean.restingLibraryCache;sceneState[id]={revision,state:clean};}}\n function library(snap,revision){lastLibrary={revision,state:snap.state,slots:snap.slots};}\n function draw(revision,commands,portal){submittedLibrary=lastLibrary;if(active)add(draws,{revision,commands,t:performance.now(),portalActing:portal?.acting??false});}\n function stop(){active=false;const out={label,mode,phases,draws,churnRows,players};previous.clear();return out;}\n return Object.freeze({start,stop,phase,observe,player,library,roomState,draw,readLibrary:()=>submittedLibrary,currentRevision:()=>lastLibrary?.revision??null,readScene:()=>sceneState,get parity(){return parityFixed},get active(){return active},get timing(){return active&&mode===\"timing\"},get slotTiming(){return active&&mode===\"slots\"},get churn(){return active&&mode===\"churn\"},count:()=>draws.length});\n})();\nglobalThis.__ARCH_ASSEMBLY_AUDIT=archAudit;\nconst parityFixed=new URLSearchParams(location.search).get('fixedWall')==='1';let parityNow=0,parityPaused=false,parityResult=null;const parityTarget=30;\n const parityRequest=fn=>parityPaused?-1:requestAnimationFrame(()=>{parityNow+=1000/60;fn(parityNow);});\nlet cacheRawRequest=null;globalThis.__LIBRARY_CACHE_VERIFY=new URLSearchParams(location.search).get(\"verifyRest\")===\"1\";globalThis.__LIBRARY_CACHE_VERIFIED=0;\nfunction captureCacheRaw(gl){const w=canvas.width,h=canvas.height,a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);let bytes=\"\";for(let i=0;i<a.length;i+=4096)bytes+=String.fromCharCode(...a.subarray(i,i+4096));return {w,h,rgba:btoa(bytes)};}\n"
SOFTWARE="function identity(){\n if(![\"127.0.0.1\",\"localhost\"].includes(location.hostname))throw Error(\"Loopback architecture audit only\");\n const gl=canvas.getContext(\"webgl2\",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});\n if(!gl||gl.isContextLost())throw Error(\"Actual software WebGL2 unavailable\");\n const ext=gl.getExtension(\"WEBGL_debug_renderer_info\"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));\n if(!renderer||!/SwiftShader/i.test(renderer))throw Error(\"Explicit software witness only\");\n witness={physicalCandidate:false,correctnessOnly:true,renderer};return {ok:true,gl,renderer};\n}\n"
def need(v,m):
 if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def call(repo,*args):return subprocess.check_output(args,cwd=repo,text=True).strip()
def git(repo,*args):return call(repo,"git",*args)
def inv(root):return {f.relative_to(root).as_posix():sha(f.read_bytes()) for f in sorted(root.rglob("*")) if f.is_file()}
def exact(s,old,new):
 need(s.count(old)==1,"Expected unique instrumentation anchor "+old[:100]);return s.replace(old,new)
def transform(s,patches):
 t=s
 for a,b in patches:t=exact(t,a,b)
 r=t
 for a,b in reversed(patches):r=exact(r,b,a)
 need(s==r,"Instrumentation must reverse to exact original source");return t
def stage(repo,out):
 need(git(repo,"rev-parse","HEAD^")=="da01afad417773fa1be76c65b20dbf560b6b0f22" and git(repo,"rev-parse","HEAD^^^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Exact frozen successor")
 need(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())=={"tools/world_native_library_rest_cache_actual.py",".github/workflows/native-library-rest-cache-actual.yml","labs/world/gpu-library-provider.js","labs/world/native-library-room.js","labs/world/native-multi-region.js","tests/native-library-rest-cache-source.mjs"},"Test-only architecture lane")
 out.mkdir();world=out/"world";world.mkdir()
 raw=(repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes();a=json.loads(raw);need(sha(raw)==MANIFEST and len(a["files"])==83,"Exact canonical art")
 for row in a["files"]:
  data=(repo/row["source"]).read_bytes();need(sha(data)==row["sha256"] and len(data)==row["bytes"] and blob(data)==row["gitBlob"],"Canonical "+row["destination"]);dest=world/row["destination"];dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
 (world/"frozen-art-manifest.json").write_bytes(raw)
 glyph=repo/"labs/world/art/native-mailbox-glyphs";g=(glyph/"manifest.json").read_bytes();need(sha(g)==GLYPHS,"Exact glyph manifest");target=world/"test/mail-glyphs";target.mkdir();(target/"manifest.json").write_bytes(g)
 for k,row in json.loads(g)["glyphs"].items():
  data=(glyph/(k+".png")).read_bytes();need(sha(data)==row["sha256"] and len(data)==row["bytes"],"Exact glyph "+k);(target/(k+".png")).write_bytes(data)
 planes=decode_planes((world/"assets/layered/sky.webp").read_bytes(),raw);packed=pack_planes(planes);need(len(packed)==4064256 and sha(packed)==PACK_SHA,"RAW plane pin")
 side=rowdelta_sidecar(planes);need(len(side)==595474 and sha(side)==SIDECAR_SHA,"RAW sidecar pin");dest=world/"test/private/packed-yuv-sky-rowdelta.zlib";dest.parent.mkdir(exist_ok=True);dest.write_bytes(side)
 entry=repo/"labs/world/native-packed-sky-regression-normal-entry.js";html=repo/"labs/world/native-packed-sky-regression-normal.html";original=entry.read_text();need(blob(entry.read_bytes())==git(repo,"rev-parse",BASE+":"+entry.relative_to(repo).as_posix()),"Exact fixed normal entry")
 i=original.index("function identity(){");j=original.index("function terminal(",i)
 marker="const canvas=document.querySelector(\"canvas\")"
 end=" window.__NATIVE_READY=true;"
 patches=[(original[i:j],SOFTWARE),(marker,AUDIT_JS+marker),("includeOriginalSeatActions:true}),map),map);","includeOriginalSeatActions:true,cacheRestingLibraryCommands:new URLSearchParams(location.search).get('cacheRest')==='1'}),map),map);"),("runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privatePortalOpening:true,","runtime=createNativeWorldRuntime({...assembly,viewAuthority:authority,privatePortalOpening:true,...(parityFixed?{wallNow:()=>1700000000000,now:()=>parityNow,request:parityRequest,cancel:id=>{if(id>=0)cancelAnimationFrame(id);}}:{}),"),("   return gpu;","   const draw=gpu.draw,gl=canvas.getContext('webgl2');return {...gpu,draw(...args){const ok=draw(...args);if(ok&&parityFixed&&!parityResult&&archAudit.currentRevision()===parityTarget){parityResult={...captureCacheRaw(gl),revision:parityTarget,scene:archAudit.readScene(),commands:JSON.stringify(args[0]),projection:args[1],rects:args[2],portal:args[3]};parityPaused=true;if(cacheRawRequest){const r=cacheRawRequest;cacheRawRequest=null;r.resolve(parityResult);}}else if(ok&&!parityFixed&&cacheRawRequest){const r=cacheRawRequest;cacheRawRequest=null;try{r.resolve(captureCacheRaw(gl));}catch(e){r.reject(e);}}return ok;}};"),(end,' window.__ARCH_PUBLIC=Object.freeze({start:archAudit.start,stop:archAudit.stop,count:archAudit.count,library:archAudit.readLibrary,verified:()=>globalThis.__LIBRARY_CACHE_VERIFIED,raw:()=>parityResult?Promise.resolve(parityResult):new Promise((resolve,reject)=>{if(cacheRawRequest)throw Error("Pending raw capture");cacheRawRequest={resolve,reject};}),snapshot:()=>({runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),host:hostPort.privateHostSnapshot(),witness})});\n'+end)]
 diagnostic=transform(original,patches)
 verifyPatch=[["if(cached){hits++;return {...batch,...cached};}","if(cached){hits++;if(globalThis.__LIBRARY_CACHE_VERIFY===true){const fresh=lowerLibraryBatch(batch,box);require(eq(fresh.commands,cached.commands)&&fresh.authoredDraws===cached.authoredDraws,'Actual cached resting library values changed');globalThis.__LIBRARY_CACHE_VERIFIED++;}return {...batch,...cached};}"]]
 changes={};paths={"labs/world/native-world-runtime.js":RUNTIME_PATCHES,"labs/world/native-scene-order.js":SCENE_PATCHES,"labs/world/gpu-library-provider.js":verifyPatch}
 for name,p in paths.items():
  path=repo/name;b=path.read_bytes();need(blob(b)==git(repo,"rev-parse","HEAD:"+name),"Exact frozen renderer "+name)
  modified=transform(b.decode(),p).encode();changes[name]=(b,modified)
 temp=entry.parent/".arch-assembly-software-fixture.js";need(not temp.exists(),"Fresh test entry");temp.write_text(diagnostic)
 esbuild=repo/"node_modules/.bin/esbuild";need(call(repo,str(esbuild),"--version")=="0.28.2","Pinned esbuild");meta=out/"meta.json"
 try:
  for name,(_,modified) in changes.items():(repo/name).write_bytes(modified)
  subprocess.run([str(esbuild),str(temp),"--bundle","--format=esm","--platform=browser","--target=es2022","--define:__G6_BUILD_COMMIT__="+json.dumps(BASE),"--define:__G6_BUILD_TREE__="+json.dumps(TREE),f"--metafile={meta}",f"--outfile={world/'test/arch.js'}"],cwd=repo,check=True)
 finally:
  for name,(orig,_) in changes.items():(repo/name).write_bytes(orig)
  temp.unlink()
 for name in json.loads(meta.read_bytes())["inputs"]:
  p=repo/name
  if p.resolve()==temp.resolve():continue
  need(p.is_file() and blob(p.read_bytes())==git(repo,"rev-parse","HEAD:"+name),"Unpinned source graph "+name)
 (world/"test/arch.html").write_text(exact(html.read_text(),"./"+entry.name,"./arch.js"))
 (out/"provenance.json").write_text(json.dumps({"source":BASE,"tree":TREE,"testCommit":git(repo,"rev-parse","HEAD"),"sourceChanges":{k:{"original":sha(a),"instrumented":sha(b)} for k,(a,b) in changes.items()},"entryOriginal":sha(entry.read_bytes()),"entryDiagnostic":sha(diagnostic.encode()),"files":inv(world),"physicalVerified":False,"performanceProxyOnly":True},indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def actual(root,out):
 from playwright.sync_api import sync_playwright
 import base64,io,statistics
 from PIL import Image,ImageChops
 out.mkdir();prov=json.loads((root/"provenance.json").read_text());need(inv(root/"world")==prov["files"],"Exact staged bytes")
 report={"base":BASE,"testCommit":prov["testCommit"],"physicalVerified":False,"performanceProxyOnly":True,"performance":{},"parity":{}}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
 def phase_stats(arm):
  n=len(arm["draws"]);out={}
  for kind in ("advance","snapshot","freeze"):
   a=[x["ms"] for x in arm["phases"] if x["scope"]=="library" and x["kind"]==kind]
   out[kind]={"events":len(a),"meanPerStepMs":sum(a)/len(a),"p50StepMs":statistics.median(a),"meanPerDrawMs":sum(a)/n}
  return out
 def churn_stats(arm):
  a=[x for x in arm["churnRows"] if x["kind"]=="room" and x["scope"]=="library" and x["reused"] is not None];need(a,"Missing actual library identity samples")
  return {"steps":len(a),"objectsPerStep":sum(x["objects"] for x in a)/len(a),"newObjectsPerStep":sum(x["objects"]-x["reused"] for x in a)/len(a),"reusedPerStep":sum(x["reused"] for x in a)/len(a)}
 def diff(x,y):
  need(x.size==y.size and x.mode==y.mode,"Pixel geometry changed")
  d=ImageChops.difference(x,y);ext=d.getextrema();return {"peak":max(a[1] for a in ext),"differentPixels":sum(1 for v in d.getdata() if max(v)>0),"size":x.size}
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   def boot(enabled,reduced=False,fixed=False,verify=False):
    ctx=b.new_context(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference");p=ctx.new_page();p.bring_to_front()
    p.goto(origin+"/world/test/arch.html?cacheRest="+str(int(enabled))+"&fixedWall="+str(int(fixed))+"&verifyRest="+str(int(verify)),wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Exact A/B native boot")
    q=p.evaluate("__ARCH_PUBLIC.snapshot()");need(q["witness"]["correctnessOnly"] and q["backend"]["uploads"]==55 and q["backend"]["allocatedPixels"]==17777160,"Exact scope")
    p.wait_for_function("!!__ARCH_PUBLIC.library()",timeout=30000)
    if enabled:p.wait_for_function("__ARCH_PUBLIC.library().state.restingLibraryCache?.hits>=4",timeout=30000)
    else:need(not p.evaluate("!!__ARCH_PUBLIC.library().state.restingLibraryCache"),"Default cache must stay off")
    return ctx,p
   # Deterministic reduced-motion static parity uses fixed wall source for both
   # arms only. It is not a timing claim and does not alter product clock.
   imgs=[];slots=[];sceneReceipts=[]
   for enabled in (False,True):
    ctx,p=boot(enabled,True,True,False);q=p.evaluate("__ARCH_PUBLIC.raw()");need(q["revision"]==30,"Exact deterministic target revision");sceneReceipts.append({k:q[k] for k in ("revision","scene","commands","projection","rects","portal")});pixels=base64.b64decode(q["rgba"]);rawImg=Image.frombytes("RGBA",(q["w"],q["h"]),pixels).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    comp=Image.open(io.BytesIO(p.locator("canvas").screenshot())).convert("RGBA");name="cache" if enabled else "baseline";rawImg.save(out/(name+"-raw.png"));comp.save(out/(name+"-compositor.png"));imgs.append((rawImg,comp));slots.append(p.evaluate("__ARCH_PUBLIC.library().slots"))
    report["parity"][name]={"rawSHA":sha(pixels),"libraryState":p.evaluate("__ARCH_PUBLIC.library().state")};ctx.close();save()
   report["parity"]["raw"]=diff(imgs[0][0],imgs[1][0]);report["parity"]["compositor"]=diff(imgs[0][1],imgs[1][1]);report["parity"]["equalLibraryCommands"]=slots[0]==slots[1];report["parity"]["equalSceneState"]=sceneReceipts[0]["scene"]==sceneReceipts[1]["scene"];report["parity"]["equalFullCommands"]=sceneReceipts[0]["commands"]==sceneReceipts[1]["commands"];report["parity"]["equalProjectionAndPortal"]=all(sceneReceipts[0][k]==sceneReceipts[1][k] for k in ("revision","projection","rects","portal"));report["parity"]["sceneReceiptSHA"]=[sha(json.dumps(x,sort_keys=True).encode()) for x in sceneReceipts];(out/"matched-scene-receipts.json").write_text(json.dumps(sceneReceipts))
   save();need(report["parity"]["raw"]["peak"]==0 and report["parity"]["compositor"]["peak"]==0 and report["parity"]["equalLibraryCommands"] and report["parity"]["equalSceneState"] and report["parity"]["equalFullCommands"] and report["parity"]["equalProjectionAndPortal"],"Exact same-revision reduced raw/compositor/commands/state mismatch")
   # Same actual source/viewport, normal clock; no shadow verification in timing arms.
   # Alternate arm order once to avoid a single warmup/run-order artifact.
   for i,enabled in enumerate((False,True,True,False)):
    ctx,p=boot(enabled);name=("cache" if enabled else "baseline")+str(i)
    p.evaluate("name=>__ARCH_PUBLIC.start(name,'timing')",name);p.wait_for_function("__ARCH_PUBLIC.count()>=30",timeout=90000);timing=p.evaluate("__ARCH_PUBLIC.stop()")
    p.evaluate("name=>__ARCH_PUBLIC.start(name,'churn')",name);p.wait_for_function("__ARCH_PUBLIC.count()>=10",timeout=90000);churn=p.evaluate("__ARCH_PUBLIC.stop()")
    state=p.evaluate("__ARCH_PUBLIC.library().state");report["performance"][name]={"timing":phase_stats(timing),"churn":churn_stats(churn),"cache":state.get("restingLibraryCache"),"draws":len(timing["draws"])}
    ctx.close();save()
   # Real normal-clock trusted shelf and journal interactions with actual
   # recomputed shadow comparison on cache hits, never timed as speed gains.
   ctx,p=boot(True,False,False,True);events=[]
   p.add_init_script("window.__LIBRARY_TRUSTED=[]");p.evaluate("window.__LIBRARY_TRUSTED=[];document.addEventListener('click',e=>window.__LIBRARY_TRUSTED.push(e.isTrusted),true)")
   def snap():return p.evaluate("__ARCH_PUBLIC.snapshot()")
   def click(point):
    v=snap()["view"];p.mouse.move(v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]);p.mouse.down();p.mouse.up()
   def wait(expr,arg=None,timeout=60000):
    p.wait_for_function("arg=>{const q=__ARCH_PUBLIC.snapshot(),l=__ARCH_PUBLIC.library()?.state;return q.runtime.status==='failed'||q.runtime.status==='renderer-held'||("+expr+");}",arg=arg,timeout=timeout,polling=120)
    q=snap();need(q["runtime"]["status"]=="ready" and not q["runtime"]["failure"],"Actual library runtime held");return p.evaluate("__ARCH_PUBLIC.library().state")
   st=p.evaluate("__ARCH_PUBLIC.library().state");n=st["events"];prior=st["restingLibraryCache"]["bypasses"]
   click([565,230]);st=wait("l?.events===arg+1&&l.liveShelves.length>0",n);need(st["target"] in ("observatory-library","library-east"),"Exact trusted shelf route");events.append({"name":"live shelf","state":st})
   st=wait("l?.restingLibraryCache?.bypasses>arg",prior);events.append({"name":"live bypass","state":st});st=wait("l?.liveShelves.length===0",timeout=90000);events.append({"name":"shelf returned rest","state":st})
   n=st["events"];prior=st["restingLibraryCache"]["bypasses"];click([590.5,292.5]);st=wait("l?.events===arg+1&&l.journalActive",n);need(st["target"]=="open-journal","Exact journal route");events.append({"name":"journal active","state":st})
   st=wait("l?.restingLibraryCache?.bypasses>arg",prior);events.append({"name":"journal bypass","state":st});st=wait("!l?.journalActive",timeout=90000);events.append({"name":"journal returned rest","state":st})
   verified=p.evaluate("__ARCH_PUBLIC.verified()");need(verified>0 and st["restingLibraryCache"]["entries"]<=4 and all(p.evaluate("window.__LIBRARY_TRUSTED")) and len(p.evaluate("window.__LIBRARY_TRUSTED"))>=2,"Actual cached value verification/trusted interaction missing")
   report["interaction"]={"passed":True,"events":events,"actualVerifiedCacheHits":verified,"finalCache":st["restingLibraryCache"]};ctx.close();b.close()
  report["passed"]=True;save()
 except BaseException as e:report["passed"]=False;report["error"]=str(e);report["traceback"]=traceback.format_exc();save();raise
 finally:server.shutdown()
 print(json.dumps(report,indent=2))
if __name__=="__main__":
 import sys
 repo=P(__file__).resolve().parents[1]
 if sys.argv[1]=="stage":stage(repo,P(sys.argv[2]).resolve())
 elif sys.argv[1]=="actual":actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())
 else:raise ValueError(sys.argv[1])

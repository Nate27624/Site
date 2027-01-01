"""Private measurement only: exact frozen successor renderer with timing and object-identity observation, no product edits."""
import functools,hashlib,http.server,json,pathlib,shutil,subprocess,threading,time,traceback,math
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
P=pathlib.Path
BASE="7828befd3f7a7a09ef71d52bc876b0c5a534ff2b"
TREE="418bd25e62fb04d57046991e2022e28298cb1d8b"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
GLYPHS="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
RUNTIME_PATCHES=json.loads("[[\" function capture(c,view){\\n  const ctx=context(c,view),rooms=Object.create(null);\",\" function capture(c,view){\\n  const arch=globalThis.__ARCH_ASSEMBLY_AUDIT,archTimed=arch?.timing===true,capAt=archTimed?performance.now():0;\\n  const ctx=context(c,view),rooms=Object.create(null);\"],[\"const snap=room.snapshot(ctx);if(measurement)\",\"const archAt=archTimed?performance.now():0;const snap=room.snapshot(ctx);if(archTimed)arch.phase(\\\"snapshot\\\",id,performance.now()-archAt,c.revision);if(measurement)\"],[\"   rooms[id]=plainFrozen(snap);\",\"   const freezeAt=archTimed?performance.now():0;rooms[id]=plainFrozen(snap);if(archTimed)arch.phase(\\\"freeze\\\",id,performance.now()-freezeAt,c.revision);if(arch?.churn)arch.observe(\\\"room\\\",id,snap,c.revision);if(id===\\\"player-room\\\"&&arch?.active)arch.player(snap.state,c.revision);\"],[\"if(viewAuthority)capturedView=view;uiDirty=false;\\n }\",\"if(viewAuthority)capturedView=view;uiDirty=false;if(archTimed)arch.phase(\\\"capture-total\\\",\\\"all\\\",performance.now()-capAt,c.revision);\\n }\"],[\"  const ctx=context(c,view);\\n  if(!eventProbe){for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}}else\",\"  const ctx=context(c,view),arch=globalThis.__ARCH_ASSEMBLY_AUDIT,archTimed=arch?.timing===true,advAt=archTimed?performance.now():0;\\n  if(!eventProbe){if(archTimed){for(const [id,room] of Object.entries(roomInstances)){gate();const at=performance.now();room.advance(ctx);arch.phase(\\\"advance\\\",id,performance.now()-at,c.revision);}}else for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}}else\"],[\"  updateCount++;capture(c,view);\\n }\\n function submitCaptured\",\"  if(archTimed)arch.phase(\\\"advance-total\\\",\\\"all\\\",performance.now()-advAt,c.revision);updateCount++;capture(c,view);\\n }\\n function submitCaptured\"],[\"  const eventTokens=eventProbe?.capture(),composeAt=eventTokens?.length?eventProbe.stamp():null,out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});\",\"  const arch=globalThis.__ARCH_ASSEMBLY_AUDIT,archTimed=arch?.timing===true,archComposeAt=archTimed?performance.now():0;const eventTokens=eventProbe?.capture(),composeAt=eventTokens?.length?eventProbe.stamp():null,out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});if(archTimed)arch.phase(\\\"compose-total\\\",\\\"all\\\",performance.now()-archComposeAt,frame.revision);\"],[\"  gate();const drawAt=eventTokens?.length?eventProbe.stamp():null;require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,\\\"Native GPU submission rejected\\\");\",\"  gate();const archDrawAt=archTimed?performance.now():0,drawAt=eventTokens?.length?eventProbe.stamp():null;require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,\\\"Native GPU submission rejected\\\");if(archTimed)arch.phase(\\\"backend-submit\\\",\\\"all\\\",performance.now()-archDrawAt,frame.revision);if(arch?.active)arch.draw(frame.revision,out.commands.length,frame.portalOpening?.pose??null);\"]]")
SCENE_PATCHES=json.loads("[[\"  commands.length=0;if(trace)trace.length=0;let expanded=0,avatarGroups=0;\",\"  const arch=globalThis.__ARCH_ASSEMBLY_AUDIT,slotTimed=arch?.slotTiming===true;commands.length=0;if(trace)trace.length=0;let expanded=0,avatarGroups=0;\"],[\"   const first=commands.length,result=s.emit(state,s,view);\",\"   const slotAt=slotTimed?performance.now():0;const first=commands.length,result=s.emit(state,s,view);if(slotTimed)arch.phase(\\\"slot-emit\\\",s.key,performance.now()-slotAt,state.revision);const validationAt=slotTimed?performance.now():0;\"],[\"   for(const c of emitted)commands.push(c);\\n   expanded+=count;\",\"   for(const c of emitted)commands.push(c);if(slotTimed)arch.phase(\\\"slot-validation-append\\\",s.key,performance.now()-validationAt,state.revision);if(arch?.churn)arch.observe(\\\"slot\\\",s.key,emitted,state.revision);\\n   expanded+=count;\"]]")
AUDIT_JS="const archAudit=(()=>{\n let mode=null,label=null,active=false,phases=[],draws=[],churnRows=[],players=[],previous=new Map();\n const add=(a,v)=>{if(a.length<30000)a.push(v);};\n function start(l,m){active=true;label=l;mode=m;phases=[];draws=[];churnRows=[];players=[];previous=new Map();}\n function phase(kind,scope,ms,revision){if(active)add(phases,{kind,scope,ms,revision});}\n function observe(kind,scope,value,revision){\n  if(!active||mode!==\"churn\")return;const key=kind+\":\"+scope,old=previous.get(key),now=new Set();let reused=0,objects=0,arrays=0;\n  function walk(v){if(!v||typeof v!==\"object\"||now.has(v))return;now.add(v);objects++;if(Array.isArray(v))arrays++;if(old?.nodes.has(v))reused++;for(const x of Object.values(v))walk(x);}\n  walk(value);const cmds=kind===\"slot\"&&Array.isArray(value)?value:null;\n  add(churnRows,{kind,scope,revision,objects,arrays,reused:old?reused:null,rootReused:old?old.root===value:null,commands:cmds?.length??null,commandRefsReused:old&&cmds?cmds.filter(c=>old.commands?.has(c)).length:null,topFrozen:cmds?cmds.filter(Object.isFrozen).length:null});\n  previous.set(key,{nodes:now,root:value,commands:cmds?new Set(cmds):null});\n }\n function player(s,r){if(active&&s)add(players,{revision:r,point:s.player?[...s.player]:null,ordinary:s.ordinary,pet:s.petPose?.kind??null,overlay:s.overlay??null,riders:s.riders});}\n function draw(revision,commands,portal){if(active)add(draws,{revision,commands,t:performance.now(),portalActing:portal?.acting??false});}\n function stop(){active=false;const out={label,mode,phases,draws,churnRows,players};previous.clear();return out;}\n return Object.freeze({start,stop,phase,observe,player,draw,get active(){return active},get timing(){return active&&mode===\"timing\"},get slotTiming(){return active&&mode===\"slots\"},get churn(){return active&&mode===\"churn\"},count:()=>draws.length});\n})();\nglobalThis.__ARCH_ASSEMBLY_AUDIT=archAudit;\n"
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
 need(git(repo,"rev-parse","HEAD^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Exact frozen successor")
 need(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())=={"tools/world_native_arch_assembly_actual.py",".github/workflows/native-arch-assembly-actual.yml"},"Test-only architecture lane")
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
 patches=[(original[i:j],SOFTWARE),(marker,AUDIT_JS+marker),(end,' window.__ARCH_PUBLIC=Object.freeze({start:archAudit.start,stop:archAudit.stop,count:archAudit.count,snapshot:()=>({runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),host:hostPort.privateHostSnapshot(),witness})});\n'+end)]
 diagnostic=transform(original,patches)
 changes={};paths={"labs/world/native-world-runtime.js":RUNTIME_PATCHES,"labs/world/native-scene-order.js":SCENE_PATCHES}
 for name,p in paths.items():
  path=repo/name;b=path.read_bytes();need(blob(b)==git(repo,"rev-parse",BASE+":"+name),"Exact frozen renderer "+name)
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
  need(p.is_file() and blob(p.read_bytes())==git(repo,"rev-parse",BASE+":"+name),"Unpinned source graph "+name)
 (world/"test/arch.html").write_text(exact(html.read_text(),"./"+entry.name,"./arch.js"))
 (out/"provenance.json").write_text(json.dumps({"source":BASE,"tree":TREE,"testCommit":git(repo,"rev-parse","HEAD"),"sourceChanges":{k:{"original":sha(a),"instrumented":sha(b)} for k,(a,b) in changes.items()},"entryOriginal":sha(entry.read_bytes()),"entryDiagnostic":sha(diagnostic.encode()),"files":inv(world),"physicalVerified":False,"performanceProxyOnly":True},indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def actual(root,out):
 from playwright.sync_api import sync_playwright
 out.mkdir();prov=json.loads((root/"provenance.json").read_bytes());need(inv(root/"world")==prov["files"],"Exact staged bytes")
 report={"source":BASE,"tree":TREE,"physicalVerified":False,"performanceProxyOnly":True,"scenarios":{}}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label in ("idle","movement","portal","pond","menu"):
    ctx=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=.75);p=ctx.new_page();p.bring_to_front();row={"passed":False,"arms":{}};report["scenarios"][label]=row
    errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.add_init_script("""window.__ARCH_EVENTS=[];for(const type of ['pointermove','click'])document.addEventListener(type,e=>{if(window.__ARCH_EVENTS.length<1000)window.__ARCH_EVENTS.push({type,trust:e.isTrusted,x:e.clientX,y:e.clientY});},true)""")
    def snap():return p.evaluate("__ARCH_PUBLIC.snapshot()")
    def check():
     q=snap();need(q["runtime"]["status"]=="ready" and not q["runtime"]["failure"] and q["witness"]["correctnessOnly"] and q["backend"]["uploads"]==55 and q["backend"]["allocatedPixels"]==17777160,"Exact normal scope/runtime");return q
    def pos(point):
     v=snap()["view"];return v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]
    def move(point):p.mouse.move(*pos(point))
    def click(point):move(point);p.mouse.down();p.mouse.up()
    def wait(expr,arg=None,timeout=60000):
     p.wait_for_function("arg=>{const q=__ARCH_PUBLIC.snapshot();return q.runtime.status==='renderer-held'||q.runtime.status==='failed'||("+expr+");}",arg=arg,timeout=timeout,polling=100);return check()
    try:
     p.goto(origin+"/world/test/arch.html",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),"Actual audit boot");check();move([560,340]);p.wait_for_timeout(250)
     if label=="pond":
      n=check()["runtime"]["hitActions"];click([239.5,583.5]);wait("q.runtime.hitActions===arg+1",n);row["trustedPondHit"]=True
     if label=="menu":
      p.locator("#daily-deep-dive .trigger").click(timeout=20000);wait("q.host.arbiter.owner==='dailyDive'");row["menuOwner"]=True
     for mode,count in [("timing",24),("slots",12),("churn",8)]:
      p.evaluate("a=>__ARCH_PUBLIC.start(a.label,a.mode)",{"label":label,"mode":mode})
      if label=="portal":
       n=check()["runtime"]["portalOpeningActions"];click([405.675,278.495]);wait("q.runtime.portalOpeningActions===arg+1&&q.runtime.portalOpening.pose.acting",n)
      if label=="movement":
       for i in range(count*3):
        move([[560,340],[680,340],[540,340]][i%3]);p.wait_for_timeout(45)
        if p.evaluate("__ARCH_PUBLIC.count()")>=count:break
      p.wait_for_function("n=>__ARCH_PUBLIC.count()>=n",arg=count,timeout=90000,polling=100)
      arm=p.evaluate("__ARCH_PUBLIC.stop()");row["arms"][mode]=arm;save();need(len(arm["draws"])>=count,"Missing actual submitted samples")
      if label=="portal":need(any(d["portalActing"] for d in arm["draws"]),"No actual portal acting witness")
      if label=="movement":need(len({tuple(x["point"]) for x in arm["players"] if x.get("point")})>1,"No actual pointer movement witness")
     row["passed"]=True;row["trusted"]=p.evaluate("window.__ARCH_EVENTS");need(not errors,"Page errors")
    except BaseException as e:
     row["error"]=str(e);row["traceback"]=traceback.format_exc()
    finally:row["errors"]=errors;save();ctx.close()
   b.close()
  report["passed"]=all(v["passed"] for v in report["scenarios"].values()) and len(report["scenarios"])==5;save()
  print(json.dumps({k:{"passed":v["passed"],"error":v.get("error"),"arms":{m:len(a["draws"]) for m,a in v["arms"].items()}} for k,v in report["scenarios"].items()}))
  if not report["passed"]:raise SystemExit(1)
 finally:server.shutdown()
if __name__=="__main__":
 import sys
 repo=P(__file__).resolve().parents[1]
 if sys.argv[1]=="stage":stage(repo,P(sys.argv[2]).resolve())
 elif sys.argv[1]=="actual":actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())
 else:raise ValueError(sys.argv[1])

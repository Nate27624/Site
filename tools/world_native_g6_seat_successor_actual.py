"""Exact normal package profile cohort: generated loopback identity only, actual source options otherwise byte-identical."""
import functools, hashlib, http.server, json, pathlib, shutil, struct, subprocess, threading, time, traceback
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
P=pathlib.Path
G5="7fa43a2ebb6924b3ff357df92d234a3cacb09049"
BASE="7828befd3f7a7a09ef71d52bc876b0c5a534ff2b"
SEAT_SOURCE="98c9ec90f6bf28e844e3f964dfa006e5f1da17c2"
BASE_TREE="418bd25e62fb04d57046991e2022e28298cb1d8b"
PRODUCT="4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
GLYPHS="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
CHANGES={"labs/world/native-typed-gesture-gpu-owner.js","tests/native-shared-actor-transaction-fault-source.mjs","labs/world/native-multi-region.js","labs/world/native-shared-player-room.js","labs/world/native-ui-runtime-port.js","labs/world/native-ui-bridge.js","labs/world/native-daily-dive.js","labs/world/native-packed-sky-regression-normal-entry.js","labs/world/native-packed-sky-regression-normal.html","tools/world_native_cursor_continuity_actual.py",".github/workflows/native-cursor-continuity-actual.yml"}
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def call(repo,*args):return subprocess.check_output(args,cwd=repo,text=True).strip()
def git(repo,*args):return call(repo,"git",*args)
def inv(root):return {f.relative_to(root).as_posix():sha(f.read_bytes()) for f in sorted(root.rglob("*")) if f.is_file()}
def exact_replace(s,old,new):
    need(s.count(old)==1,"Expected unique test port "+old[:80]);return s.replace(old,new)
SOFTWARE="""function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname))throw Error("Loopback software correctness only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
 if(!renderer||!/SwiftShader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer};
 return {ok:true,gl,renderer};
}
"""
def stage_arm(repo,out,esbuild,latest):
    out.mkdir();a=json.loads((repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes())
    b=(repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes();need(sha(b)==MANIFEST and len(a["files"])==83,"Exact canonical art")
    for row in a["files"]:
        data=(repo/row["source"]).read_bytes();need(sha(data)==row["sha256"] and len(data)==row["bytes"] and blob(data)==row["gitBlob"],"Canonical asset "+row["destination"])
        dest=out/row["destination"];dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    (out/"frozen-art-manifest.json").write_bytes(b)
    glyph=repo/"labs/world/art/native-mailbox-glyphs";raw=(glyph/"manifest.json").read_bytes();need(sha(raw)==GLYPHS,"Exact glyph manifest")
    target=out/"test/mail-glyphs";target.mkdir();(target/"manifest.json").write_bytes(raw)
    for k,row in json.loads(raw)["glyphs"].items():
        data=(glyph/(k+".png")).read_bytes();need(sha(data)==row["sha256"] and len(data)==row["bytes"],"Exact glyph "+k);(target/(k+".png")).write_bytes(data)
    entry=repo/("labs/world/native-packed-sky-regression-normal-entry.js" if latest else "labs/world/native-stroke-batch-physical-entry.js")
    html=repo/("labs/world/native-packed-sky-regression-normal.html" if latest else "labs/world/native-stroke-batch-physical.html")
    original=entry.read_text();need(blob(entry.read_bytes())==git(repo,"rev-parse","HEAD:"+entry.relative_to(repo).as_posix()),"Pinned normal entry")
    if latest:
        need(original.count('qp.get(')==1 and 'failIfMajorPerformanceCaveat:true' in original and "continuousPointerPresentation:true" in original and "includeOriginalSeatActions:true" in original and "seats-cursor-ui-tab-cohort" in original and "BUILD_COMMIT=__G6_BUILD_COMMIT__" in original,"Exact corrected source guard and build seal")
        planes=decode_planes((out/"assets/layered/sky.webp").read_bytes(),b);rawSky=pack_planes(planes);need(len(rawSky)==4064256 and sha(rawSky)==PACK_SHA,"Pinned RAW")
        sidecar=rowdelta_sidecar(planes);need(len(sidecar)==595474 and sha(sidecar)==SIDECAR_SHA,"Exact sidecar");q=out/"test/private/packed-yuv-sky-rowdelta.zlib";q.parent.mkdir(exist_ok=True);q.write_bytes(sidecar)
        # Untouched normal route also built to verify rejection on software.
        subprocess.run([str(esbuild),str(entry),"--bundle","--format=esm","--platform=browser","--target=es2022","--define:__G6_BUILD_COMMIT__="+json.dumps(BASE),"--define:__G6_BUILD_TREE__="+json.dumps(BASE_TREE),f"--outfile={out/'test/native-packed-sky-regression-normal-entry.js'}"],cwd=repo,check=True)
        (out/"test/native-packed-sky-regression-normal.html").write_bytes(html.read_bytes())
    patches=json.loads("[[\"import {MONITOR_TARGET} from \\\"./native-monitor-provider.js\\\";\",\"import {MONITOR_TARGET} from \\\"./native-monitor-provider.js\\\";\\nimport {createSharedSeatResolver,SHARED_PLAYER_MASKS} from \\\"./native-shared-player-room.js\\\";\\nimport {spriteHit} from \\\"./sprite-hit.js\\\";\\nimport {createKitchenActors} from \\\"./kitchen-actors.js\\\";\\nimport {createPondNativeProvider} from \\\"./pond-native-provider.js\\\";\"],[\"const canvas=document.querySelector(\\\"canvas\\\")\",\"if(![\\\"localhost\\\",\\\"127.0.0.1\\\",\\\"[::1]\\\"].includes(location.hostname)||qp.get(\\\"softwareCorrectness\\\")!==\\\"1\\\")throw Error(\\\"Private loopback actual correctness diagnostic only\\\");\\nlet observed={},submittedRooms={},targetSet=null,recording=false,history=[],sampleRequest=null,lastSample=null,puppyState=null,fireSubmitted=0,fireLast=0,fireCels=new Set();\\nconst observeExtra=(id,s,c)=>{const state=s.state;\\n if(qp.get('fastOnly')==='1'){if(id==='player-room')observed[id]={revision:state.revision,t:state.t,player:state.player,visiblePlayer:state.visiblePlayer,petPose:state.petPose,ordinary:state.ordinary,riders:state.riders,exhaust:state.exhaust};return;}\\n if(id===\\\"player-room\\\"){observed[id]={revision:state.revision,t:state.t,player:state.player,visiblePlayer:state.visiblePlayer,deskPose:state.deskPose,deskAngle:state.deskAngle,deskCoasting:state.deskCoasting,petPose:state.petPose,bagScale:state.bagScale,wii:state.wii,wiiWake:state.wiiWake,stools:state.stools,riders:state.riders,ordinary:state.ordinary,avatarPresented:s.avatarPresented,depthIds:state.depthIds,depthActive:state.depthActive,drive:state.drive,exhaust:state.exhaust,sipPose:state.sipPose,slots:signature(s.slots,[\\\"effect:desk-chair-model\\\",\\\"hook:occluded-desk-front\\\",\\\"effect:beanbag\\\",\\\"effect:stool-0\\\",\\\"effect:stool-1\\\",\\\"effect:stool-2\\\"])};}\\n else if(id===\\\"pond\\\")observed[id]={...state,slotCounts:Object.fromEntries(Object.entries(s.slots).map(([k,v])=>[k,v.commands.length]))};\\n else if(id===\\\"kitchen\\\"||id===\\\"decorative-ambient\\\")observed[id]={...state,slots:signature(s.slots,Object.keys(s.slots))};\\n};\\nfunction signature(slots,keys){return Object.fromEntries(keys.filter(k=>slots[k]).map(k=>[k,JSON.stringify(slots[k].commands)]));}\\nfunction pickExtra(map,assets){\\n const masks=Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,assets.bytes(k+\\\"Hit\\\")]));const seat=createSharedSeatResolver(map,masks,{includeOriginalSeatActions:true}),kitchen=createKitchenActors(map.kitchenActors),pond=createPondNativeProvider(map,assets.bytes(\\\"pondWaterHit\\\"),assets.json(\\\"pondMap\\\").mask.bankBox);\\n const find=(box,center,ok)=>{let p=null,dist=Infinity;for(let x=Math.floor(box[0])+.5;x<box[0]+box[2];x++)for(let y=Math.floor(box[1])+.5;y<box[1]+box[3];y++){const q=[x,y],z=(x-center[0])**2+(y-center[1])**2;if(z<dist&&ok(q)){p=q;dist=z;}}if(!p)throw Error(\\\"No exact extra interaction point \\\"+center);return p;};\\n const seatP=(box,center,id)=>find(box,center,p=>[.3,.6,1].every(u=>seat.seat(p,u)?.id===id));\\n const deskBox=map.boxes[\\\"desk-chair-model\\\"],desk=find(deskBox,[987,429],p=>[.3,.6,1].every(u=>spriteHit(assets.bytes(\\\"deskHit\\\"),[159,161],deskBox,p,u)));\\n const pan=map.boxes[\\\"kitchen-pan-0\\\"],fridge=map.boxes[\\\"kitchen-fridge\\\"];\\n const b=map.mediaMasks[\\\"lounge-beanbag\\\"].box,g=map.mediaMasks[\\\"reading-chair\\\"].box,st=map.boxes[\\\"stool-0\\\"],water=map.boxes[\\\"pond-surface\\\"];\\n return {desk,deskBox,stool:seatP(st,[276.86834,332.87138],\\\"stool-0\\\"),stoolBox:st,beanbag:[327.5,465.5],beanbagBox:b,greenhouse:[1136.5,223.5],greenhouseBox:g,pan:find(pan,[251,215],p=>kitchen.hit(...p,0,false)===\\\"kitchen-pan-0\\\"),panBox:pan,fridge:find(fridge,[363,247],p=>kitchen.hit(...p,0,false)===\\\"kitchen-fridge\\\"),fridgeBox:fridge,pond:find(water,[240,584],p=>pond.ownerAt(p)===\\\"pond\\\"),pondBox:water,rocketBox:map.boxes[\\\"rocket-thruster\\\"],leave:[560,340]};\\n}\\nfunction recordRow(){const a=submittedRooms[\\\"player-room\\\"],k=submittedRooms.kitchen,p=submittedRooms.pond,r=submittedRooms[\\\"decorative-ambient\\\"];return {revision:a?.revision,t:a?.t,player:a?.player,deskPose:a?.deskPose,deskAngle:a?.deskAngle,deskCoasting:a?.deskCoasting,petPose:a?.petPose,bagScale:a?.bagScale,wiiWake:a?.wiiWake,wii:a?.wii,stools:a?.stools,riders:a?.riders,ordinary:a?.ordinary,kitchen:k?.kitchen,kitchenEvents:k?.events,kitchenTarget:k?.lastTarget,pond:p?.pond,pondEvents:p?.events,fish:p?.sourcePoses,rocket:r?.slots?.[\\\"effect:rocket-thruster\\\"]};}\\nfunction captureRegion(gl,projection,box){const [sx,sy,ox,oy]=projection,[x,y,w,h]=box,l=Math.max(0,Math.floor(x*sx+ox)),t=Math.max(0,Math.floor(y*sy+oy)),rr=Math.min(canvas.width,Math.ceil((x+w)*sx+ox)),bb=Math.min(canvas.height,Math.ceil((y+h)*sy+oy)),W=rr-l,H=bb-t;need(W>0&&H>0,\\\"Visible target crop\\\");const bytes=new Uint8Array(W*H*4);gl.readPixels(l,canvas.height-bb,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);need(gl.getError()===gl.NO_ERROR,\\\"Actual visible crop read\\\");const tmp=document.createElement(\\\"canvas\\\");tmp.width=W;tmp.height=H;const img=new ImageData(W,H);for(let j=0;j<H;j++)img.data.set(bytes.subarray((H-j-1)*W*4,(H-j)*W*4),j*W*4);tmp.getContext(\\\"2d\\\").putImageData(img,0,0);return {png:tmp.toDataURL(\\\"image/png\\\"),state:recordRow(),w:W,h:H};}\\nfunction combinedPick(map,assets){\\n const hit=(id,p)=>{const m=id===\\\"cat\\\"?{size:map.catSprite.size,box:map.boxes.cat}:map.mediaMasks[id];return spriteHit(assets.bytes(id+\\\"Hit\\\"),m.size,m.box,p,.5);};\\n const [x,y,w,h]=map.boxes.cat;\\n function find(side,cat){let best=null,score=Infinity;\\n  for(let v=cat?y+.5:379.5;v<(cat?y+h:409);v++)for(let u=cat?x+.5:406.5;u<(cat?x+w:507);u++){\\n   if((u<(cat?x+w/2:455))!==(side===\\\"left\\\"))continue;\\n   const p=[u,v];if(cat?!hit(\\\"cat\\\",p):(!hit(\\\"sofa\\\",p)||hit(\\\"cat\\\",p)||hit(\\\"coffee-table\\\",p)||hit(\\\"lounge-books\\\",p)))continue;\\n   const q=(u-(cat?x+w*(side===\\\"left\\\"?.30:.70):side===\\\"left\\\"?412:494))**2+(v-(cat?y+h*.55:side===\\\"left\\\"?402:385))**2;\\n   if(q<score){score=q;best=p;}\\n  }if(!best)throw Error(\\\"P0 exact target not found \\\"+side+\\\" \\\"+cat);return best;\\n }\\n return {catLeft:find(\\\"left\\\",true),catRight:find(\\\"right\\\",true),sofaLeft:find(\\\"left\\\",false),sofaRight:find(\\\"right\\\",false),catLeave:[355,304],far:[660,570]};\\n}\\nconst canvas=document.querySelector(\\\"canvas\\\")\"],[\"createMultiRegionAssembly(map,{includeUi:true\",\"createMultiRegionAssembly(map,{observe:observeExtra,includeUi:true\"],[\"includeOriginalSeatActions:true}),map),map);\",\"includeOriginalSeatActions:true}),map,{observe:observeExtra}),map);\"],[\"const assembly=extendHeldPuppyRoomAssembly(base,map);\",\"const assembly=extendHeldPuppyRoomAssembly(base,map,{observe(s,e){puppyState=e;}});\"],[\"backend=gpu;if(!gpu.ok)return gpu;\",\"backend=gpu;if(!gpu.ok)return gpu;targetSet??={...pickExtra(map,assets),...combinedPick(map,assets)};\"],[\"   return gpu;\",\"   const draw=gpu.draw,gl=canvas.getContext(\\\"webgl2\\\");return {...gpu,draw(...args){const ok=draw(...args);if(ok){submittedRooms={...observed};const flames=args[0].filter(c=>c.kind===\\\"shape\\\"&&c.shape===\\\"exhaust-cel\\\"&&c.cel<4);fireLast=flames.length;fireSubmitted+=flames.length;for(const c of flames)fireCels.add(c.cel);if(recording&&history.length<600)history.push(recordRow());if(sampleRequest){const r=sampleRequest;sampleRequest=null;try{lastSample=captureRegion(gl,args[1],r.box);r.resolve(lastSample);}catch(e){r.reject(e);}}}return ok;}};\"],[\" window.__NATIVE_READY=true;\",\" window.__EXTRA=Object.freeze({snapshot:()=>({runtime:runtime.snapshot(),backend:backend.snapshot(),view:currentView(),host:hostPort.privateHostSnapshot(),witness,targets:targetSet,rooms:submittedRooms,puppyState,fire:{submitted:fireSubmitted,last:fireLast,cels:[...fireCels]},scope:assembly.fixture.slotKeys,held:assembly.fixture.excludedSlotKeys}),start:()=>{history=[];recording=true;},finish:()=>{recording=false;return history;},capture:box=>{if(sampleRequest)throw Error(\\\"Pending crop\\\");return new Promise((resolve,reject)=>{sampleRequest={box,resolve,reject};});}});\\n window.__NATIVE_READY=true;\"],[\"function identity(){\\n const gl=canvas.getContext(\\\"webgl2\\\",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});\\n let why=null,renderer=null,vendor=null;\\n if(!gl||gl.isContextLost())why=\\\"no live WebGL2 context\\\";\\n else{const ext=gl.getExtension(\\\"WEBGL_debug_renderer_info\\\");if(!ext)why=\\\"GPU identity unavailable\\\";else{\\n  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+\\\" \\\"+vendor;\\n  if(/(^|\\\\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\\\\W|$)/i.test(s))why=\\\"software or virtual renderer: \\\"+renderer;\\n  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why=\\\"unrecognized GPU: \\\"+renderer;\\n }}\\n if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why=\\\"exact ordered packed sky hardware capability unavailable\\\";}\\n if(why)throw Error(\\\"HOLD: \\\"+why);\\n witness={physicalCandidate:true,correctnessOnly:false,renderer,vendor,reason:why};return {ok:true,gl,renderer};\\n}\\n\",\"function identity(){\\n const gl=canvas.getContext(\\\"webgl2\\\",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});\\n let why=null,renderer=null,vendor=null;\\n if(!gl||gl.isContextLost())why=\\\"no live WebGL2 context\\\";\\n else{const ext=gl.getExtension(\\\"WEBGL_debug_renderer_info\\\");if(!ext)why=\\\"GPU identity unavailable\\\";else{\\n  renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));const s=renderer+\\\" \\\"+vendor;\\n  if(!/swiftshader/i.test(s))why=\\\"not the exact private software correctness renderer: \\\"+renderer;\\n }}\\n if(!why){const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision;if(gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<13||gl.getParameter(gl.MAX_VARYING_VECTORS)<12||gl.getParameter(gl.MAX_TEXTURE_SIZE)<3695||!Number.isFinite(precision)||precision<23||!gl.getContextAttributes()?.stencil)why=\\\"exact ordered packed sky hardware capability unavailable\\\";}\\n if(why)throw Error(\\\"HOLD: \\\"+why);\\n witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:why};return {ok:true,gl,renderer};\\n}\\n\"]]")
    diagnostic=original
    for old,new in patches:diagnostic=exact_replace(diagnostic,old,new)
    restored=diagnostic
    for old,new in reversed(patches):restored=exact_replace(restored,new,old)
    need(restored==original,"Observation and explicit loopback identity changes only")
    need(git(repo,"rev-parse",BASE+":"+entry.relative_to(repo).as_posix())==blob(entry.read_bytes()),"Exact successor normal package entry")
    # Generated only in CI checkout, never committed to normal source.
    temp=entry.parent/".cursor-software-fixture.js";need(not temp.exists(),"Fresh generated fixture");temp.write_text(diagnostic)
    meta=out.parent/(out.name+"-meta.json")
    try:
        subprocess.run([str(esbuild),str(temp),"--bundle","--format=esm","--platform=browser","--target=es2022","--define:__G6_BUILD_COMMIT__="+json.dumps(BASE),"--define:__G6_BUILD_TREE__="+json.dumps(BASE_TREE),f"--metafile={meta}",f"--outfile={out/'test/cursor.js'}"],cwd=repo,check=True)
        graph=json.loads(meta.read_bytes())["inputs"]
        for path in graph:
            q=repo/path
            if q.resolve()==temp.resolve():continue
            need(q.is_file() and not q.is_symlink() and blob(q.read_bytes())==git(repo,"rev-parse","HEAD:"+path),"Unpinned source graph "+path)
    finally:temp.unlink()
    original_html=html.read_text()
    (out/"test/cursor.html").write_text(exact_replace(original_html,"./"+entry.name,"./cursor.js"))
    return {"source":git(repo,"rev-parse","HEAD"),"tree":git(repo,"rev-parse","HEAD^{tree}"),"normalEntrySHA":sha(entry.read_bytes()),"normalHtmlSHA":sha(html.read_bytes()),"onlyTestEntryChanges":["explicit software identity","read-only successful-draw/source observers and explicit bounded crop"],"files":inv(out)}

def stage(root,out):
    need(git(root,"rev-parse","HEAD^")=="d8073315f7fe4d0250125d76098578c3aa042ea2" and git(root,"rev-parse","HEAD^^")==BASE and git(root,"rev-parse",BASE+"^{tree}")==BASE_TREE,"Exact package parent")
    need(set(git(root,"diff","--name-only",BASE,"HEAD").splitlines())=={"tools/world_native_g6_seat_successor_actual.py",".github/workflows/native-g6-seat-successor-actual.yml"},"Exact diagnostic-only patch")
    esbuild=root/"node_modules/.bin/esbuild";need(call(root,str(esbuild),"--version")=="0.28.2","Pinned esbuild")
    out.mkdir();meta=stage_arm(root,out/"world",esbuild,True)
    (out/"provenance.json").write_text(json.dumps({"world":meta,"normalBuildCommit":BASE,"normalBuildTree":BASE_TREE,"physicalVerified":False},indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def actual(root,out,mode):
    from playwright.sync_api import sync_playwright
    import asyncio,math,base64,io,os
    from PIL import Image,ImageChops
    out.mkdir();prov=json.loads((root/"provenance.json").read_text());need(inv(root/"world")==prov["world"]["files"],"Exact staged source")
    result={"normalBuildCommit":BASE,"tree":BASE_TREE,"seatSource":SEAT_SOURCE,"physicalVerified":False,"releaseQualified":False,"mode":mode,"cases":{}}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=mode!="fast",args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size="+("4000,2300" if mode=="fast" else "1930,1100")]); 
        cases={"desktop":["beanbag","greenhouse","cat","dog","portal","cursor"],"profile":["profile"],"compact":["beanbag","greenhouse"],"reduced":["beanbag","greenhouse"],"cat-stress":["cat"],"fast":["normal-fire","reduced-fire"]}[mode]
        vp={"width":3840,"height":2160} if mode=="fast" else ({"width":1920,"height":989} if mode=="cat-stress" else ({"width":420,"height":720} if mode=="compact" else ({"width":960,"height":640} if mode=="reduced" else {"width":1280,"height":800})))
        dpr=.25 if mode=="fast" else (2 if mode=="cat-stress" else 1)
        for case in cases:
          reduced=mode=="reduced" or case=="reduced-fire"
          ctx=browser.new_context(viewport=vp,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference",accept_downloads=True)
          p=ctx.new_page();p.bring_to_front();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
          row={"passed":False,"steps":[],"viewport":vp,"dpr":dpr};result["cases"][case]=row
          p.add_init_script("""window.__trusted=[];for(const type of ['pointermove','pointerdown','pointerup','click'])document.addEventListener(type,e=>{if(window.__trusted.length<2000)window.__trusted.push({type,trust:e.isTrusted,x:e.clientX,y:e.clientY,t:performance.now()});},true)""")
          def snap():return p.evaluate("__EXTRA.snapshot()")
          def check():
            q=snap();r=q["runtime"];b=q["backend"];need(r["status"]=="ready" and not r["failure"] and not p.evaluate("window.__NATIVE_ERROR??null"),"Runtime held "+str(r["failure"]));need(q["witness"]["correctnessOnly"] and b["uploads"]==55 and b["pages"]==2 and b["allocatedPixels"]==17777160 and len(q["scope"])==54 and len(q["held"])==6,"Exact resource/scope");return q
          def wait(expr,arg=None,timeout=90000):
            p.wait_for_function("arg=>{const q=__EXTRA.snapshot(),ps=q.rooms['player-room'];return q.runtime.status==='failed'||q.runtime.status==='renderer-held'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=timeout,polling=120);return check()
          def pos(point):
            v=snap()["view"];return v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]
          def move(point):
            p.mouse.move(*pos(point));return wait("ps?.player&&Math.hypot(ps.player[0]-arg[0],ps.player[1]-arg[1])<4",point)
          def click(point):
            move(point);p.mouse.down();p.mouse.up()
          def step(name,detail=None):
            row["steps"].append({"name":name,"detail":detail});save()
          def capture(name,box):
            s=p.evaluate("box=>__EXTRA.capture(box)",box);data=base64.b64decode(s.pop("png").split(",",1)[1]);(out/(case+"-"+name+".png")).write_bytes(data);return data
          def pixel_diff(a,b):
            x=Image.open(io.BytesIO(a)).convert("RGB");y=Image.open(io.BytesIO(b)).convert("RGB");need(x.size==y.size,"Crop geometry changed");return sum(1 for p in ImageChops.difference(x,y).getdata() if max(p)>1)
          def boot(page):
            page.goto(origin+"/world/test/cursor.html?softwareCorrectness=1&profile=1"+("&fastOnly=1" if mode=="fast" else ""),wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);need(page.evaluate("window.__NATIVE_READY===true"),"Exact successor boot")
            s=page.evaluate("window.__nativeWorldProfile().sourceSeal");need(s["rendererCommit"]==PRODUCT and s["seatSourceCommit"]==SEAT_SOURCE and s["buildCommit"]==BASE and s["buildTree"]==BASE_TREE,"Exact successor profile seal");return s
          try:
            seal=boot(p);q=check();t=q["targets"];row["seal"]=seal;step("guarded ready")
            if case in ("beanbag","greenhouse"):
              box=t[case+"Box"];move(t["leave"]);move(t[case]);q=check();hits=q["runtime"]["hitActions"];wake=q["rooms"]["player-room"]["wiiWake"];before=capture("ordinary",box)
              p.evaluate("__EXTRA.start()");p.mouse.down();p.mouse.up();wait("ps?.petPose?.seatKind===arg&&ps.petPose.kind==='seated'",case)
              active=capture("seated",box);q=check();ps=q["rooms"]["player-room"];expected=[328,467.6] if case=="beanbag" else [1137,224]
              need(ps["riders"]==1 and ps["wii"] is None and ps["wiiWake"]==wake and q["runtime"]["hitActions"]==hits+1 and math.dist(ps["petPose"]["point"],expected)<.2,"Exact seat anchor and no Wii")
              move(t["leave"]);wait("!ps?.petPose&&ps?.ordinary===true&&ps.bagScale.every(x=>Math.abs(x-1)<1e-5)");capture("departed",box)
              tr=p.evaluate("__EXTRA.finish()");states={z["petPose"]["kind"] for z in tr if z.get("petPose") and z["petPose"].get("seatKind")==case};scales=sorted({tuple(z["bagScale"]) for z in tr if z.get("bagScale")})
              need(all(z.get("riders")==1 for z in tr if z.get("petPose")) and all(z.get("wiiWake")==wake and z.get("wii") is None for z in tr),"No extra rider or Wii during seat")
              if reduced:need(states=={"seated"},"Reduced seat direct/still")
              else:
                need({"landing","seated","departing"}<=states,"Original landing and departure")
                if case=="beanbag":need(len(scales)>=3 and any(abs(a-1)>.01 or abs(b-1)>.01 for a,b in scales),"Original beanbag pressure")
              diff=pixel_diff(before,active);need(diff>0,"No actual visible seat crop change");step("seat/depart exact",{"phases":sorted(states),"scales":scales,"anchor":ps["petPose"]["point"],"hitDelta":1,"wiiWakeDelta":0,"cropDiff":diff})
            elif case=="cat":
              if mode=="cat-stress":cdp=ctx.new_cdp_session(p);cdp.send("Emulation.setCPUThrottlingRate",{"rate":8})
              for name in ("sofaLeft","catRight","catLeft"):
                click(t[name]);q=wait("ps?.petPose?.kind==='petting'&&q.backend.typedGestures.committedLanes===2")
                n=q["runtime"]["submitted"];q=wait("q.runtime.submitted>=arg+12&&ps?.petPose?.kind==='petting'&&q.backend.typedGestures.committedLanes===2",n);need(q["backend"]["typedGestures"]["failures"]==0 and q["backend"]["typedGestures"]["residentPixels"]<=20000,"Cat paint failure or cap");step(name+" pet",q["backend"]["typedGestures"]["performanceBudget"])
                move(t["catLeave"]);wait("!ps?.petPose&&ps?.ordinary===true");step(name+" depart")
              if mode=="cat-stress":
                budget=check()["backend"]["typedGestures"]["performanceBudget"];row["overrun"]=budget;need(budget["observationalOnly"] and budget["overrunFrames"]>0,"Actual CPU overrun not witnessed; stress held")
            elif case=="dog":
              q=check();n=q["runtime"]["hitActions"];before=q["puppyState"]["source"]["serial"];click([896,631]);q=wait("q.runtime.hitActions===arg.n+1&&q.puppyState?.source?.serial>arg.before&&q.puppyState.source.pose.hop>.04",{"n":n,"before":before})
              need(q["backend"]["nativePuppy"],"Dynamic actual dog owner absent");capture("hop",[854,596,90,80]);step("trusted hop",q["puppyState"]);wait("q.puppyState?.source?.pose?.age>=.92")
            elif case=="portal":
              q=check();before=q["runtime"]["portalOpening"]["paintSerial"];wait("q.runtime.portalOpening.paintSerial>=arg+3",before);step("ambient actual upload",check()["backend"]["privatePortalOpening"])
              click([405.675,278.495]);q=wait("q.runtime.portalOpeningActions===1&&q.runtime.portalOpening.pose.acting&&q.runtime.portalOpening.pose.pull>.1");capture("opening",[396,173,108,175]);step("trusted pull",q["runtime"]["portalOpening"]);wait("!q.runtime.portalOpening.pose.acting&&q.runtime.portalOpening.pose.pull===0");step("expired")
            elif case=="cursor":
              for point in [[335,394],[335,419],[375,419],[615,419],[896,631]]:
                q=check();old=q["rooms"]["player-room"]["revision"];n=q["runtime"]["submitted"];x,y=pos(point);p.mouse.move(x,y)
                q=wait("q.runtime.submitted>arg.n&&ps?.revision>arg.old&&ps.ordinary===true&&ps.riders===1&&ps.avatarPresented&&ps.player&&ps.visiblePlayer&&Math.hypot(ps.player[0]-arg.p[0],ps.player[1]-arg.p[1])<4&&Math.hypot(ps.visiblePlayer[0]-arg.p[0],ps.visiblePlayer[1]-arg.p[1])<4",{"n":n,"old":old,"p":point})
                css=p.evaluate("p=>getComputedStyle(document.elementFromPoint(p[0],p[1])).cursor",[x,y]);need(css=="none","Native system cursor appeared");step("exact current ordinary cursor",{"point":point,"player":q["rooms"]["player-room"]["player"],"cursor":css,"revision":q["rooms"]["player-room"]["revision"]})
              trigger=p.locator("#daily-deep-dive .trigger");trigger.click();wait("q.host.arbiter.owner==='dailyDive'");p.keyboard.press("Escape");wait("q.host.arbiter.owner===null&&!q.host.arbiter.blocksScene");move([660,570]);q=check();need(q["rooms"]["player-room"]["ordinary"] and q["rooms"]["player-room"]["avatarPresented"],"Fresh Daily return")
            elif case=="profile":
              b=ctx.new_page();other=boot(b);need(other==seal,"Same exact profile build");p.bring_to_front()
              with p.expect_download(timeout=30000) as dl:p.get_by_role("button",name="Download native world performance profile JSON").click()
              exported=json.loads(P(dl.value.path()).read_bytes());r=exported["tabCohort"]["lastCensus"];need(r and r["responsiveTabs"]==2 and not r["tenTabParkEvidence"] and exported["sourceSeal"]==seal,"Real two native responses / no false ten-tab proof");step("trusted profile export",{"census":r,"seal":seal});b.close()
            else:
              move([560,340]);wait("ps?.exhaust?.length===0");p.wait_for_timeout(130);unit=check()["view"]["unit"];prior=check()["fire"]["submitted"];move([min(670,560+36/unit),340]);p.wait_for_timeout(120);need(check()["fire"]["submitted"]==prior,"Slow flame")
              wait("ps?.exhaust?.length===0");move([560,340]);wait("ps?.exhaust?.length===0");prior=check()["fire"]["submitted"];p.evaluate("window.__trusted=[]");endpoints=[pos([735,340]),pos([560,340])];cdp=ctx.new_cdp_session(p)
              async def burst():
                for start in range(8):
                  await asyncio.gather(*(cdp._impl_obj.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":endpoints[(start+j)%2][0],"y":endpoints[(start+j)%2][1],"button":"none","buttons":0,"pointerType":"mouse"}) for j in range(3)))
              cdp._sync(burst());cdp.detach();p.wait_for_timeout(100);q=check();ev=[v for v in p.evaluate("window.__trusted") if v["type"]=="pointermove"];speeds=[math.hypot(b["x"]-a["x"],b["y"]-a["y"])/max(8,b["t"]-a["t"]) for a,b in zip(ev,ev[1:]) if a["trust"] and b["trust"]];speed=max(speeds,default=0);row["maxCssPxMs"]=speed;need(speed>=1.2 and len(ev)>=2 and all(v["trust"] for v in ev),"Actual original speed threshold not reached; hold")
              if reduced:need(q["fire"]["submitted"]==prior and not q["rooms"]["player-room"]["exhaust"],"Reduced emitted exhaust")
              else:
                need(q["fire"]["submitted"]>prior and q["fire"]["last"]>0 and len(q["rooms"]["player-room"]["exhaust"])<=120,"Trusted fast actual flame absent");p.screenshot(path=str(out/"actual-fire.png"));wait("q.fire.cels.length>=2");wait("ps?.exhaust?.length===0");step("all flame expired")
              step("actual threshold and exhaust",q["fire"])
            need(not errors,"Page errors "+str(errors));row["passed"]=True
          except Exception as e:
            row["error"]=str(e);row["traceback"]=traceback.format_exc()
            if p.evaluate("!!window.__EXTRA"):row["last"]=snap()
          finally:
            row["errors"]=errors;save();ctx.close()
        browser.close()
      result["passed"]=all(v["passed"] for v in result["cases"].values()) and len(result["cases"])==len(cases);save();print(json.dumps({k:{x:v.get(x) for x in ("passed","error","maxCssPxMs")} for k,v in result["cases"].items()}))
      if not result["passed"]:raise SystemExit(1)
    finally:server.shutdown()
if __name__=="__main__":
 import sys
 root=P(__file__).resolve().parents[1]
 if sys.argv[1]=="stage":stage(root,P(sys.argv[2]).resolve())
 elif sys.argv[1]=="actual":actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve(),sys.argv[4])
 else:raise ValueError(sys.argv[1])

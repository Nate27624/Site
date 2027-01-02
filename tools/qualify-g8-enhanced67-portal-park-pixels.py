"""Actual WebGL2 same-pose original/candidate portal pixels across park & recovery."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
SCRIPT="""async()=>{const exact=await (await fetch('/patch/test/study-workshop-variant/world.json')).json(),a=await import('/pixel-base.js'),b=await import('/pixel-patch.js');
 const eq=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]),need=(v,m)=>{if(!v)throw Error(m)};
 const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),v=>v.toString(16).padStart(2,'0')).join('');
 const image=async(path,hash,size)=>{const raw=await(await fetch(path)).arrayBuffer();need(raw.byteLength===size&&await digest(raw)===hash,"exact threshold image pin "+path);return createImageBitmap(new Blob([raw],{type:"image/webp"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});};
 const sheets=await Promise.all(a.THRESHOLD_CEL_ASSETS.map(x=>image("/patch/test/threshold-cels/"+x.name,x.sha256,x.bytes))),original=await image("/patch/test/beam-variant/house-3.webp","e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed",164296);
 const W=900,H=500,projection=[.67,.67,50,30],results=[];let renderer=null;window.__portalPixelProof={rows:results,phase:"start"};
 const clock=(revision,portalWall,reduced=false)=>({visible:true,revision,portalWall,t:portalWall,reduced});
 for(const [i,pose] of [{t:0,pull:false},{t:1.2,pull:false},{t:2.8,pull:true},{t:4.1,pull:true},{t:6.4,pull:false,reduced:true}].entries()){
  const arms=[];
  for(const [name,m] of [['base',a],['patch',b]]){
   window.__portalPixelProof.phase=name+' pose '+i+' initial';const c=document.createElement('canvas');c.width=W;c.height=H;document.body.append(c);
   const g=c.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:true});
   need(g,'Actual WebGL2 missing');const ext=g.getExtension('WEBGL_debug_renderer_info');renderer=g.getParameter(ext.UNMASKED_RENDERER_WEBGL);need(/swiftshader/i.test(renderer),'Software witness only');
   let src=m.createPrivatePortalOpeningSource(exact,{passage:true,threshold:true}),gpu=m.createPrivatePortalOpeningGpu(g,src.port,{resident:true}),threshold=m.createThresholdCelOwner(g,sheets,original),thresholdReceipt=null,revision=0;
   const prepare=()=>{const f=src.capture(clock(++revision,pose.t,!!pose.reduced));thresholdReceipt=threshold.prepare(f.threshold.age,projection,W,H,'projected');need(gpu.prepare(f),'Prepare rejected');need(!!f.passage===!!pose.pull&&!!thresholdReceipt===!!pose.pull,'Exact authored passage and threshold phase');return f;};
   if(pose.pull){const t=pose.t-.55;src.capture(clock(++revision,t));need(src.activate([405.675,278.495],clock(revision,t),[650,430]),'Original portal click source rejected');}
   function read(f){g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H);g.disable(g.SCISSOR_TEST);g.disable(g.STENCIL_TEST);g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.clearColor(.065,.09,.14,1);g.clear(g.COLOR_BUFFER_BIT);gpu.sample(projection,W,H);if(thresholdReceipt)threshold.sample(thresholdReceipt);if(f.passage)gpu.samplePassage(projection,W,H);const rgba=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,rgba);need(g.getError()===g.NO_ERROR&&!g.isContextLost(),'Actual sample/readback error');return rgba;}
   let f=prepare();const first=read(f),cycle=[];need(first.some((v,j)=>j%4!==3&&v!==first[j%4]),'Nontrivial portal pixels');
   for(let n=0;n<3;n++){
    window.__portalPixelProof.phase=name+" pose "+i+" park "+n;src.park();gpu.park();threshold.park();const parked=gpu.snapshot(),parkedThreshold=threshold.snapshot();need(!parkedThreshold.active&&parkedThreshold.residentProjected===0&&parkedThreshold.uploads===2,"Threshold immutable sheets/transient park contract");if(pose.pull)need(parked.passage.residentPixels===0,"Passage transient target park");
    let rejected=false;try{gpu.sample(projection,W,H);}catch(e){rejected=true;}need(rejected,'Parked stale sample accepted');if(pose.pull){let stalePass=false,staleThreshold=false;try{gpu.samplePassage(projection,W,H);}catch{stalePass=true;}try{threshold.sample(thresholdReceipt);}catch{staleThreshold=true;}need(stalePass&&staleThreshold,'Parked passage/threshold stale sample accepted');}
    if(name==='patch')need(parked.residentPrograms===5&&parked.residentImmutableMaskBytes===106116&&parked.residentTransientBytes===0&&parked.allocatedBytes===106116&&parked.residentMaskUploads===1,'Parked resource contract');
    else need(parked.allocatedBytes===0,'Original park retained transient');
    f=prepare();const next=read(f),returned=gpu.snapshot();need(eq(next,first),'Park/return changed exact portal pixels '+name);
    if(name==='patch')need(returned.residentMaskUploads===1&&returned.residentTargetAllocations===n+2&&returned.residentTargetParks===n+1&&returned.residentTransientBytes===212232&&returned.allocatedBytes===318348,'Warm recreation contract');
    if(pose.pull)need(returned.passage.residentPixels>0&&threshold.snapshot().active&&threshold.snapshot().residentProjected===1&&threshold.snapshot().uploads===2,"Active passage/threshold transient return");cycle.push({parked,parkedThreshold,returned,threshold:threshold.snapshot(),hash:await digest(next)});
   }
   // True context loss/restore of one active pose per actual original/candidate
   // arm. Allow the browser visibility/event dispatch to unwind before restore.
   let recovery=null;
   if(i===2){
    const lose=g.getExtension('WEBGL_lose_context');need(lose,'Actual context loss extension missing');
    const timeLimit=(p,phase)=>Promise.race([p,new Promise((_,reject)=>setTimeout(()=>reject(Error('Actual context event timeout '+name+' '+phase)),20000))]);
    window.__portalPixelProof.phase=name+' actual lost';
    const lost=new Promise(resolve=>c.addEventListener('webglcontextlost',e=>{e.preventDefault();resolve();},{once:true}));lose.loseContext();await timeLimit(lost,'lost');need(g.isContextLost(),'Context did not become lost');
    gpu.dispose();threshold.dispose();src.dispose();need(gpu.snapshot().closed&&gpu.snapshot().allocatedBytes===0&&threshold.snapshot().closed&&threshold.snapshot().sheetPixels===0,'Full dispose on context loss');
    await new Promise(resolve=>setTimeout(resolve,300));window.__portalPixelProof.phase=name+' actual restore';
    const restored=new Promise(resolve=>c.addEventListener('webglcontextrestored',resolve,{once:true}));lose.restoreContext();await timeLimit(restored,'restored');need(!g.isContextLost(),'Context restore failed');
    src=m.createPrivatePortalOpeningSource(exact,{passage:true,threshold:true});gpu=m.createPrivatePortalOpeningGpu(g,src.port,{resident:true});threshold=m.createThresholdCelOwner(g,sheets,original);revision=0;
    if(pose.pull){const t=pose.t-.55;src.capture(clock(++revision,t));need(src.activate([405.675,278.495],clock(revision,t),[650,430]),'Recreated source activation rejected');}
    f=prepare();const after=read(f);need(eq(first,after),'Context recovery changed exact pixels');recovery=gpu.snapshot();need(recovery.residentMaskUploads===1&&threshold.snapshot().uploads===2&&recovery.passage.residentPixels>0,'Fresh context mask and threshold/passage resources not allocated');
   }
   src.dispose();gpu.dispose();threshold.dispose();need(gpu.snapshot().allocatedBytes===0&&gpu.snapshot().closed&&threshold.snapshot().sheetPixels===0,'Final dispose did not release all portal resources');c.remove();arms.push({name,hash:await digest(first),cycle,recovery,raw:first});
  }
  need(eq(arms[0].raw,arms[1].raw),'Candidate original pixel mismatch');for(const arm of arms)delete arm.raw;results.push({pose,arms});
 }
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('webgl2',{alpha:false,antialias:false});const src=b.createPrivatePortalOpeningSource(exact),gpu=b.createPrivatePortalOpeningGpu(g,src.port,{resident:true});
 need(gpu.prepare(src.capture(clock(1,1))),'Fault fixture boot');src.park();gpu.park();g.enable(0xFFFF);let failed=false;try{gpu.prepare(src.capture(clock(2,1)));}catch(e){failed=true;}need(failed&&gpu.snapshot().preparedRevision===null&&gpu.snapshot().allocatedBytes===0,'Allocation GL fault must fail closed and retire all resident resources');gpu.dispose();src.dispose();
 for(const im of sheets)im.close();original.close();return {renderer,rows:results,allocationFaultRejected:true,pass:true};
}"""
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"pass":False}
 (root/"pixel.html").write_text("<!doctype html><title>Exact portal proof</title>")
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]);p=b.new_page()
   try:
    p.goto(f"http://127.0.0.1:{srv.server_port}/pixel.html")
    try:report=p.evaluate(SCRIPT)
    except Exception:
     report["partial"]=p.evaluate("window.__portalPixelProof??null");raise
    # Separately click actual original portal against the fully integrated
    # exact candidate stage (normal input, no JavaScript click dispatch).
    p.goto(f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1")
    p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
    assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
    q=p.evaluate("__nativeWorldProfile()");assert q["sourceSeal"]["buildCommit"]=="466dbca5fa75712e19d58f926530d4d497404332"
    v=q["viewport"];sx,sy,ox,oy=v["projection"];before=q["actions"]["portalOpeningActions"]
    p.mouse.click((ox+sx*405.675)*v["cssWidth"]/v["backingWidth"],(oy+sy*278.495)*v["cssHeight"]/v["backingHeight"])
    p.wait_for_function("n=>__nativeWorldProfile().actions.portalOpeningActions>n",arg=before,timeout=30000)
    z=p.evaluate("__nativeWorldProfile()");assert z["authority"]["status"]=="ready" and z["sourceCounters"]["privatePortalOpening"]["residentMaskUploads"]==1
    p.wait_for_function("()=>{const q=__nativeWorldProfile().sourceCounters;return q.privatePortalThreshold?.samples>0&&q.privatePortalOpening?.passage?.samples>0}",timeout=45000)
    z=p.evaluate("__nativeWorldProfile()")
    report["trustedIntegratedPortal"]={"before":before,"after":z["actions"]["portalOpeningActions"],"source":z["sourceSeal"],"ready":True,"threshold":z["sourceCounters"]["privatePortalThreshold"],"passage":z["sourceCounters"]["privatePortalOpening"]["passage"]}
    # Actual complete native world real context loss and fresh source allocations.
    recovery=z["sourceCounters"]["recoveryCount"]
    p.evaluate("()=>{window.__portalLoss=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');if(!window.__portalLoss)throw Error('real context loss extension');window.__portalLoss.loseContext();}")
    p.wait_for_function("()=>{try{return __nativeWorldProfile().authority.status==='context-lost';}catch{return false;}}",timeout=20000)
    p.evaluate("()=>window.__portalLoss.restoreContext()")
    p.wait_for_function("n=>{try{const q=__nativeWorldProfile();return q.authority.status==='ready'&&q.sourceCounters.recoveryCount>n&&!q.authority.inputLocked;}catch{return false;}}",arg=recovery,timeout=90000)
    recovered=p.evaluate("__nativeWorldProfile()");assert recovered["sourceCounters"]["privatePortalOpening"]["residentMaskUploads"]==1 and recovered["sourceCounters"]["privatePortalThreshold"]["uploads"]==2
    report["integratedRecovery"]={"before":recovery,"after":recovered["sourceCounters"]["recoveryCount"],"portal":recovered["sourceCounters"]["privatePortalOpening"],"threshold":recovered["sourceCounters"]["privatePortalThreshold"]}
    # Explicit reduced-motion browser case is not a tab visibility simulation.
    rc=b.new_context(reduced_motion="reduce",viewport={"width":900,"height":500});rp=rc.new_page();rp.goto(f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1")
    rp.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);assert rp.evaluate("window.__NATIVE_READY===true")
    rq=rp.evaluate("__nativeWorldProfile()");v=rq["viewport"];sx,sy,ox,oy=v["projection"];before=rq["actions"]["portalOpeningActions"]
    rp.mouse.click((ox+sx*405.675)*v["cssWidth"]/v["backingWidth"],(oy+sy*278.495)*v["cssHeight"]/v["backingHeight"]);rp.wait_for_timeout(300)
    rq=rp.evaluate("__nativeWorldProfile()");assert rq["actions"]["portalOpeningActions"]==before and not rq["sourceCounters"]["privatePortalThreshold"]["active"] and not rq["sourceCounters"]["privatePortalOpening"].get("passage")
    report["reducedIntegrated"]={"before":before,"after":rq["actions"]["portalOpeningActions"],"threshold":rq["sourceCounters"]["privatePortalThreshold"]}
    rc.close()
   finally:b.close()
 except Exception as e:
  report["pass"]=False;report["failure"]=str(e);report["trace"]=traceback.format_exc()
  try:report["partial"]=p.evaluate("window.__portalPixelProof??null")
  except Exception:pass
 finally:
  (out/"report.json").write_text(json.dumps(report,indent=2));srv.shutdown();srv.server_close()
 print(json.dumps({k:v for k,v in report.items() if k!="rows"}));assert report["pass"] and len(report["rows"])==5 and report["trustedIntegratedPortal"]["ready"] and report["integratedRecovery"]["after"]>report["integratedRecovery"]["before"] and report["reducedIntegrated"]["before"]==report["reducedIntegrated"]["after"]
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))

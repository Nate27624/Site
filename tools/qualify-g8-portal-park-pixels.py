"""Actual WebGL2 same-pose original/candidate portal pixels across park & recovery."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
SCRIPT="""async()=>{const exact=await (await fetch('/patch/test/rack-variant/world.json')).json(),a=await import('/pixel-base.js'),b=await import('/pixel-patch.js');
 const eq=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]),need=(v,m)=>{if(!v)throw Error(m)};
 const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),v=>v.toString(16).padStart(2,'0')).join('');
 const W=900,H=500,projection=[.67,.67,50,30],results=[];let renderer=null;window.__portalPixelProof={rows:results,phase:"start"};
 const clock=(revision,portalWall,reduced=false)=>({visible:true,revision,portalWall,reduced});
 for(const [i,pose] of [{t:0,pull:false},{t:1.2,pull:false},{t:2.8,pull:true},{t:4.1,pull:true},{t:6.4,pull:false,reduced:true}].entries()){
  const arms=[];
  for(const [name,m] of [['base',a],['patch',b]]){
   window.__portalPixelProof.phase=name+' pose '+i+' initial';const c=document.createElement('canvas');c.width=W;c.height=H;document.body.append(c);
   const g=c.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:true});
   need(g,'Actual WebGL2 missing');const ext=g.getExtension('WEBGL_debug_renderer_info');renderer=g.getParameter(ext.UNMASKED_RENDERER_WEBGL);need(/swiftshader/i.test(renderer),'Software witness only');
   let src=m.createPrivatePortalOpeningSource(exact),gpu=m.createPrivatePortalOpeningGpu(g,src.port,{resident:true}),revision=0;
   const prepare=()=>{const f=src.capture(clock(++revision,pose.t,!!pose.reduced));need(gpu.prepare(f),'Prepare rejected');return f;};
   if(pose.pull){const t=pose.t-.55;src.capture(clock(++revision,t));need(src.activate([405.675,278.495],clock(revision,t)),'Original portal click source rejected');}
   function read(f){g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H);g.disable(g.SCISSOR_TEST);g.disable(g.STENCIL_TEST);g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.clearColor(.065,.09,.14,1);g.clear(g.COLOR_BUFFER_BIT);gpu.sample(projection,W,H);const rgba=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,rgba);need(g.getError()===g.NO_ERROR&&!g.isContextLost(),'Actual sample/readback error');return rgba;}
   let f=prepare();const first=read(f),cycle=[];need(first.some((v,j)=>j%4!==3&&v!==first[j%4]),'Nontrivial portal pixels');
   for(let n=0;n<3;n++){
    window.__portalPixelProof.phase=name+" pose "+i+" park "+n;src.park();gpu.park();const parked=gpu.snapshot();
    let rejected=false;try{gpu.sample(projection,W,H);}catch(e){rejected=true;}need(rejected,'Parked stale sample accepted');
    if(name==='patch')need(parked.residentPrograms===5&&parked.residentImmutableMaskBytes===106116&&parked.residentTransientBytes===0&&parked.allocatedBytes===106116&&parked.residentMaskUploads===1,'Parked resource contract');
    else need(parked.allocatedBytes===0,'Original park retained transient');
    f=prepare();const next=read(f),returned=gpu.snapshot();need(eq(next,first),'Park/return changed exact portal pixels '+name);
    if(name==='patch')need(returned.residentMaskUploads===1&&returned.residentTargetAllocations===n+2&&returned.residentTargetParks===n+1&&returned.residentTransientBytes===212232&&returned.allocatedBytes===318348,'Warm recreation contract');
    cycle.push({parked,returned,hash:await digest(next)});
   }
   // True context loss/restore of one active pose per actual original/candidate
   // arm. Allow the browser visibility/event dispatch to unwind before restore.
   let recovery=null;
   if(i===2){
    const lose=g.getExtension('WEBGL_lose_context');need(lose,'Actual context loss extension missing');
    const timeLimit=(p,phase)=>Promise.race([p,new Promise((_,reject)=>setTimeout(()=>reject(Error('Actual context event timeout '+name+' '+phase)),20000))]);
    window.__portalPixelProof.phase=name+' actual lost';
    const lost=new Promise(resolve=>c.addEventListener('webglcontextlost',e=>{e.preventDefault();resolve();},{once:true}));lose.loseContext();await timeLimit(lost,'lost');need(g.isContextLost(),'Context did not become lost');
    gpu.dispose();src.dispose();need(gpu.snapshot().closed&&gpu.snapshot().allocatedBytes===0,'Full dispose on context loss');
    await new Promise(resolve=>setTimeout(resolve,300));window.__portalPixelProof.phase=name+' actual restore';
    const restored=new Promise(resolve=>c.addEventListener('webglcontextrestored',resolve,{once:true}));lose.restoreContext();await timeLimit(restored,'restored');need(!g.isContextLost(),'Context restore failed');
    src=m.createPrivatePortalOpeningSource(exact);gpu=m.createPrivatePortalOpeningGpu(g,src.port,{resident:true});revision=0;
    if(pose.pull){const t=pose.t-.55;src.capture(clock(++revision,t));need(src.activate([405.675,278.495],clock(revision,t)),'Recreated source activation rejected');}
    f=prepare();const after=read(f);need(eq(first,after),'Context recovery changed exact pixels');recovery=gpu.snapshot();need(recovery.residentMaskUploads===1,'Fresh context mask not allocated');
   }
   src.dispose();gpu.dispose();need(gpu.snapshot().allocatedBytes===0&&gpu.snapshot().closed,'Final dispose did not release all portal resources');c.remove();arms.push({name,hash:await digest(first),cycle,recovery,raw:first});
  }
  need(eq(arms[0].raw,arms[1].raw),'Candidate original pixel mismatch');for(const arm of arms)delete arm.raw;results.push({pose,arms});
 }
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('webgl2',{alpha:false,antialias:false});const src=b.createPrivatePortalOpeningSource(exact),gpu=b.createPrivatePortalOpeningGpu(g,src.port,{resident:true});
 need(gpu.prepare(src.capture(clock(1,1))),'Fault fixture boot');src.park();gpu.park();g.enable(0xFFFF);let failed=false;try{gpu.prepare(src.capture(clock(2,1)));}catch(e){failed=true;}need(failed&&gpu.snapshot().preparedRevision===null&&gpu.snapshot().allocatedBytes===0,'Allocation GL fault must fail closed and retire all resident resources');gpu.dispose();src.dispose();
 return {renderer,rows:results,allocationFaultRejected:true,pass:true};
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
    q=p.evaluate("__nativeWorldProfile()");assert q["sourceSeal"]["buildCommit"]=="01492b04abaa6236efd5c74591a0dabfab771d34"
    v=q["viewport"];sx,sy,ox,oy=v["projection"];before=q["actions"]["portalOpeningActions"]
    p.mouse.click((ox+sx*405.675)*v["cssWidth"]/v["backingWidth"],(oy+sy*278.495)*v["cssHeight"]/v["backingHeight"])
    p.wait_for_function("n=>__nativeWorldProfile().actions.portalOpeningActions>n",arg=before,timeout=30000)
    z=p.evaluate("__nativeWorldProfile()");assert z["authority"]["status"]=="ready" and z["sourceCounters"]["privatePortalOpening"]["residentMaskUploads"]==1
    report["trustedIntegratedPortal"]={"before":before,"after":z["actions"]["portalOpeningActions"],"source":z["sourceSeal"],"ready":True}
   finally:b.close()
 except Exception as e:
  report["pass"]=False;report["failure"]=str(e);report["trace"]=traceback.format_exc()
  try:report["partial"]=p.evaluate("window.__portalPixelProof??null")
  except Exception:pass
 finally:
  (out/"report.json").write_text(json.dumps(report,indent=2));srv.shutdown();srv.server_close()
 print(json.dumps({k:v for k,v in report.items() if k!="rows"}));assert report["pass"] and len(report["rows"])==5 and report["trustedIntegratedPortal"]["ready"]
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))

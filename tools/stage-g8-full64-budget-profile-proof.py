"""Build a loopback-only proof fixture from the exact G7 baseline or candidate.
Controlled clock is enabled only for same-final-revision raw pixel/command
comparison. The normal actual interaction/CPU run uses the real browser clock.
"""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,'''
  if(globalThis.__pixelBudgetMeasure===true){
   require(typeof window.__nativeWorldProfile==="undefined","External A/B timer must never overlap native profiler");
   const g=document.querySelector("canvas").getContext("webgl2"),p=window.__pixelGpuProbe??={ext:g.getExtension("EXT_disjoint_timer_query_webgl2"),pending:[],complete:[],disjoint:0};
   if(p.ext){
    if(g.getParameter(p.ext.GPU_DISJOINT_EXT)){for(const q of p.pending)g.deleteQuery(q);p.pending=[];p.disjoint++;}
    while(p.pending.length&&g.getQueryParameter(p.pending[0],g.QUERY_RESULT_AVAILABLE)){const q=p.pending.shift();if(!g.getParameter(p.ext.GPU_DISJOINT_EXT))p.complete.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);g.deleteQuery(q);}
   }
   const q=p.ext&&p.pending.length<4?g.createQuery():null;if(q)g.beginQuery(p.ext.TIME_ELAPSED_EXT,q);
   let drawn;try{drawn=backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]));}finally{if(q){g.endQuery(p.ext.TIME_ELAPSED_EXT);p.pending.push(q);}}
   require(drawn===true,"Native GPU submission rejected");
  }else{
   require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");
  }
  window.__full64Frame={submission:(window.__full64Frame?.submission??0)+1,revision:frame.revision,viewport:[document.querySelector("canvas").width,document.querySelector("canvas").height],projection:view.projection,css:[innerWidth,innerHeight],time:performance.now()};
  if(frame.rooms["study-books"])window.__studyWitness=frame.rooms["study-books"].state;
  if(frame.rooms["workshop-display-scope"])window.__workshopWitness=frame.rooms["workshop-display-scope"].state;
  if(globalThis.__coalesceProofMode===true&&frame.revision>=30&&!window.__pixelReceipt){
   const state={revision:frame.revision,t:frame.t,reduced:frame.reduced,rooms:Object.fromEntries(Object.entries(frame.rooms).map(([k,r])=>[k,r.state]))};
   const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);require(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Controlled raw visual witness");
   const bytes=new TextEncoder().encode(JSON.stringify(state));window.__pixelReceipt={pending:true,revision:frame.revision,viewport:[document.querySelector("canvas").width,document.querySelector("canvas").height],stateJSON:JSON.stringify(state),projection:view.projection,css:[innerWidth,innerHeight]};
   window.__pixelStop=true;
   const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
   Promise.all([crypto.subtle.digest("SHA-256",bytes),crypto.subtle.digest("SHA-256",rgba)]).then(([state,pixels])=>{window.__pixelReceipt={...window.__pixelReceipt,pending:false,stateSHA:hex(state),rawSHA:hex(pixels)};});
  }
''')
p.write_text(s)
e=P("labs/world/native-packed-sky-regression-normal-entry.js").read_text()
a=e.index("function identity(){");b=e.index("function terminal(e)",a)
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback correctness only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
old=' runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1;e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__coalesceProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{if(!window.__pixelStop){fixedTs+=50;cb(fixedTs);}}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 window.__full64ProofSeal={buildCommit:BUILD_COMMIT,buildTree:BUILD_TREE};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g7-coalesce-actual.js").write_text(e)

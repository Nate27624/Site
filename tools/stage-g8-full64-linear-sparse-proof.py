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
  if(globalThis.__coalesceProofMode===true&&frame.revision>=30&&!window.__pixelReceipt){
   const state={revision:frame.revision,t:frame.t,reduced:frame.reduced,rooms:Object.fromEntries(Object.entries(frame.rooms).map(([k,r])=>[k,r.state]))};
   const canv=document.querySelector("canvas"),g=canv.getContext("webgl2"),raw=new Uint8Array(canv.width*canv.height*4);g.readPixels(0,0,canv.width,canv.height,g.RGBA,g.UNSIGNED_BYTE,raw);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"actual controlled raw proof");const bytes=new TextEncoder().encode(JSON.stringify(state)),frameBytes=new TextEncoder().encode(JSON.stringify(frame)),commandBytes=new TextEncoder().encode(JSON.stringify(out.commands));window.__pixelReceipt={pending:true,revision:frame.revision,viewport:[document.querySelector("canvas").width,document.querySelector("canvas").height],stateJSON:JSON.stringify(state)};
   window.__pixelStop=true;
   const sha=a=>crypto.subtle.digest("SHA-256",a).then(b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join(""));Promise.all([sha(bytes),sha(frameBytes),sha(commandBytes),sha(raw)]).then(([stateSHA,frameSHA,commandSHA,pixelSHA])=>{window.__pixelReceipt={...window.__pixelReceipt,pending:false,stateSHA,frameSHA,commandSHA,pixelSHA};});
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
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g7-coalesce-actual.js").write_text(e)

"""Build a loopback-only proof fixture from the exact G7 baseline or candidate.
Controlled clock is enabled only for same-final-revision raw pixel/command
comparison. The normal actual interaction/CPU run uses the real browser clock.
"""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled visual proof readback");
   const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
   const [sx,sy,ox,oy]=view.projection,box=[396.578125+36*107.5/185,172.5+44*174.234375/300,111*107.5/185,239*174.234375/300];
   const l=Math.max(0,Math.floor(ox+sx*box[0])-3),r=Math.min(canvas.width,Math.ceil(ox+sx*(box[0]+box[2]))+3),t=Math.max(0,Math.floor(oy+sy*box[1])-3),b=Math.min(canvas.height,Math.ceil(oy+sy*(box[1]+box[3]))+3),crop=new Uint8Array((r-l)*(b-t)*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+(r-l)*4),(y-t)*(r-l)*4);rgba.fill(0,i,i+(r-l)*4);}
   let binary="";for(let i=0;i<crop.length;i+=8192)binary+=String.fromCharCode(...crop.subarray(i,i+8192));const cropBase64=btoa(binary);
   const frozen=new TextEncoder().encode(JSON.stringify(frame)),commandBytes=new TextEncoder().encode(JSON.stringify(out.commands));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],frameChars:frozen.length,commandChars:commandBytes.length,cropBase64,cropRect:[l,t,r,b],frameJSON:new TextDecoder().decode(frozen),commandJSON:new TextDecoder().decode(commandBytes)};
   Promise.all([sha(frozen),sha(commandBytes),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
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
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g7-coalesce-actual.js").write_text(e)

"""Test-only loopback qualification preserving actual selected source and runtime."""
from pathlib import Path as P
runtime=P("labs/world/native-world-runtime.js");s=runtime.read_text()
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  window.__dialWitness=frame.rooms["star-dial"]?.state??null;
  if(globalThis.__dialControlled===true&&frame.revision===30&&!window.__dialIdleReceipt){
   const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);require(gl.getError()===gl.NO_ERROR,"Dial actual idle source read");
   const [sx,sy,ox,oy]=view.projection,W=canvas.width,H=canvas.height,l=Math.max(0,Math.floor(632*sx+ox)-4),t=Math.max(0,Math.floor(253*sy+oy)-4),r=Math.min(W,Math.ceil(873*sx+ox)+4),b=Math.min(H,Math.ceil(369*sy+oy)+4);
   const crop=new Uint8Array((r-l)*(b-t)*4);for(let y=t;y<b;y++){const i=((H-1-y)*W+l)*4;crop.set(raw.subarray(i,i+(r-l)*4),(y-t)*(r-l)*4);raw.fill(0,i,i+(r-l)*4);}
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
   const rooms={...frame.rooms};delete rooms["star-dial"];const f=new TextEncoder().encode(JSON.stringify({...frame,rooms})),c=new TextEncoder().encode(JSON.stringify(out.commands.filter(x=>x.kind!=="native-original-star-dial")));
   window.__dialIdleReceipt={pending:true,revision:frame.revision,view:[W,H],projection:view.projection,rect:[l,t,r,b]};
   Promise.all([sha(f),sha(c),sha(raw),sha(crop)]).then(([frameSHA,commandSHA,outsideSHA,cropSHA])=>window.__dialIdleReceipt={...window.__dialIdleReceipt,pending:false,frameSHA,commandSHA,outsideSHA,cropSHA});
  }
''')
runtime.write_text(s)
p=P("labs/world/gpu-packed-backend.js");s=p.read_text()
if "dialOwner.sample(c,canvas.width,canvas.height)" in s:
 P("labs/world/native-star-dial-context-proof.js").write_text((P(__file__).resolve().parent.parent/"labs/world/native-star-dial-context-proof.js").read_text())
 s='import {proveActualDial} from "./native-star-dial-context-proof.js";\n'+s
 old='else if(c.kind===DIAL_CAP)dialOwner.sample(c,canvas.width,canvas.height);'
 assert s.count(old)==1
 s=s.replace(old,'''else if(c.kind===DIAL_CAP){
    const request=window.__dialProbeRequest,doProbe=request&&request!==window.__dialProbeResult?.nonce;
    let before=null;if(doProbe){before=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,before);}
    dialOwner.sample(c,canvas.width,canvas.height);
    if(before){const after=new Uint8Array(before.length);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,after);window.__dialProbeResult={nonce:request,...proveActualDial(gl,canvas.width,canvas.height,projection,c.state.t,before,after,window.__dialProofArt),state:c.state};restoreMain();}
   }''')
 p.write_text(s)
e=P("labs/world/native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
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
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__dialControlled===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 if("starDialMotion" in map){const art=new Image();art.src=by("test/dial-proof-accent.webp");await art.decode();need(art.naturalWidth===1670&&art.naturalHeight===942,"Exact original literal reference art");window.__dialProofArt=art;}
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g8-dial-actual.js").write_text(e)

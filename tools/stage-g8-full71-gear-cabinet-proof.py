"""Loopback source correctness proof only; no normal route changes."""
import pathlib
P=pathlib.Path
runtime=P("labs/world/native-world-runtime.js");s=runtime.read_text()
for before,after in [
 ("eventClock:now,", "eventClock:()=>globalThis.__cabinetProofMode===true?performance.now():now(),"),
 ("const stamp=event.timeStamp,received=now();", "const stamp=event.timeStamp,received=globalThis.__cabinetProofMode===true?performance.now():now();"),
 ("const receivedAt=now(),inputTime=", "const receivedAt=globalThis.__cabinetProofMode===true?performance.now():now(),inputTime=")
]:
 assert s.count(before)==1;s=s.replace(before,after)
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  const cabinet=frame.rooms["cabinet-drawers"]?.state??null;window.__cabinetWitness=cabinet;window.__gearWitness=frame.rooms['lab-gear']?.state??null;window.__passageWitness={active:!!frame.portalOpening?.passage,flight:frame.portalOpening?.flight??null};
  if(globalThis.__cabinetProofMode===true&&frame.revision>=30){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Cabinet actual proof readback");
   const [sx,sy,ox,oy]=view.projection,X=1155.3333333333333*sx+ox,Y=437*sy+oy,W=37.333333333333336*sx,H=40*sy,rect=[Math.max(0,Math.ceil(X-.5)),Math.max(0,Math.ceil(Y-.5)),Math.min(canvas.width,Math.ceil(X+W-.5)),Math.min(canvas.height,Math.ceil(Y+H-.5))];
   const [l,t,r,b]=rect,w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
   const rooms={...frame.rooms};delete rooms["cabinet-drawers"];
   const f=new TextEncoder().encode(JSON.stringify({...frame,rooms})),cmd=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-cabinet-drawers")));
   const receipt={revision:frame.revision,t:frame.t,rect,view:[canvas.width,canvas.height],cabinet,pending:true,crop:encode(crop),layer:globalThis.__cabinetLayerProof??null};
   window.__cabinetReceipt=receipt;window.__cabinetPause=true;
   Promise.all([sha(f),sha(cmd),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{if(window.__cabinetReceipt===receipt)window.__cabinetReceipt={...receipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
runtime.write_text(s)
backend=P("labs/world/gpu-packed-backend.js");s=backend.read_text()
if 'cabinetActive&&c.key==="table-consolidated-2"' in s:
 old='flush();const cuts=rects.flatMap(r=>splitCabinetScissors(r,cabinetBox).outside);'
 assert s.count(old)==1
 s=s.replace(old,'''flush();if(globalThis.__cabinetProofMode===true&&!window.__cabinetLayerProof){
     const inside=splitCabinetScissors(rects[0],cabinetBox).inside;if(inside){const [l,t,r,b]=inside,w=r-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};window.__cabinetLayerProof={inside,box:cabinetBox,before:encode(data)};}
    }const cuts=rects.flatMap(r=>splitCabinetScissors(r,cabinetBox).outside);''')
 old='cabinetOwner.sample(c,cabinetBox,canvas.width,canvas.height);calls+=4;runs+=4;'
 assert s.count(old)==1
 s=s.replace(old,old+'''if(globalThis.__cabinetProofMode===true&&window.__cabinetLayerProof){
     const w=rp-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);let raw="";for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));window.__cabinetLayerProof.after=btoa(raw);window.__cabinetLayerProof.indices=[116,c.state.indices[0],58+c.state.indices[1],117];
    }''')
 old='cabinetActive=cabinetGroups[0]??null;'
 assert s.count(old)==1;s=s.replace(old,old+'if(globalThis.__cabinetProofMode===true)window.__cabinetLayerProof=null;')
 backend.write_text(s)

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
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__cabinetProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{if(window.__cabinetPause){window.__cabinetPending=cb;return;}fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 if(controlled)window.__cabinetStep=(elapsed=50)=>{if(!Number.isFinite(elapsed)||elapsed<16||elapsed>550)throw Error("Invalid proof wall cadence");const cb=window.__cabinetPending;if(!cb)throw Error("Missing controlled source callback");window.__cabinetPending=null;window.__cabinetPause=false;fixedTs+=elapsed;cb(fixedTs);};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g8-cabinet-actual.js").write_text(e)

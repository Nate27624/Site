"""Loopback-only original dish source/visual proof; no normal route changes."""
import pathlib
P=pathlib.Path
runtime=P("labs/world/native-world-runtime.js")
s=runtime.read_text()
# Controlled visual clock is deliberately separate from genuine DOM input
# chronology: keep the original ingress freshness/receipt checks, but feed
# them the actual browser monotonic clock used by trusted Event.timeStamp.
# Otherwise a fixed synthetic 10s floor rejects every real test action.
for before,after in [
 ("eventClock:now,", "eventClock:()=>globalThis.__dishProofMode===true?performance.now():now(),"),
 ("const stamp=event.timeStamp,received=now();", "const stamp=event.timeStamp,received=globalThis.__dishProofMode===true?performance.now():now();"),
 ("const receivedAt=now(),inputTime=", "const receivedAt=globalThis.__dishProofMode===true?performance.now():now(),inputTime=")
]:
 assert s.count(before)==1
 s=s.replace(before,after)
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  const dish=frame.rooms["satellite-dish"]?.state??null;window.__dishWitness=dish;window.__passageWitness={active:!!frame.portalOpening?.passage,flight:frame.portalOpening?.flight??null};window.__vaultWitness=frame.rooms['wall-vault']?.state??null;
  if(globalThis.__dishProofMode===true&&frame.revision>=30){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Dish actual proof readback");
   const [sx,sy,ox,oy]=view.projection,X=428*sx+ox,Y=-2.3333333333333357*sy+oy,W=74*sx,H=70*sy,rect=[Math.max(0,Math.ceil(X-.5)),Math.max(0,Math.ceil(Y-.5)),Math.min(canvas.width,Math.ceil(X+W-.5)),Math.min(canvas.height,Math.ceil(Y+H-.5))];
   const [l,t,r,b]=rect,w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
   const vr=[Math.max(0,Math.floor(1205*sx+ox)-4),Math.max(0,Math.floor(310*sy+oy)-4),Math.min(canvas.width,Math.ceil(1299*sx+ox)+4),Math.min(canvas.height,Math.ceil(454.984375*sy+oy)+4)],vw=vr[2]-vr[0],vh=vr[3]-vr[1],vaultCrop=new Uint8Array(vw*vh*4);for(let y=vr[1];y<vr[3];y++){const i=((canvas.height-1-y)*canvas.width+vr[0])*4;vaultCrop.set(rgba.subarray(i,i+vw*4),(y-vr[1])*vw*4);rgba.fill(0,i,i+vw*4);}
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
   const rooms={...frame.rooms};delete rooms["satellite-dish"];delete rooms["wall-vault"];
   const f=new TextEncoder().encode(JSON.stringify({...frame,rooms})),cmd=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-dish-cels"&&c.kind!=="native-original-study-vault")));
   const receipt={revision:frame.revision,t:frame.t,rect,view:[canvas.width,canvas.height],dish,pending:true,crop:encode(crop),vaultCrop:encode(vaultCrop),vaultRect:vr,vault:window.__vaultWitness??null,vaultLayer:globalThis.__vaultLayerProof??null,layer:globalThis.__dishLayerProof??null,frameChars:f.length,commandChars:cmd.length};
   window.__dishReceipt=receipt;window.__dishPause=true;
   Promise.all([sha(f),sha(cmd),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{if(window.__dishReceipt===receipt)window.__dishReceipt={...receipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
runtime.write_text(s)
backend=P("labs/world/gpu-packed-backend.js");s=backend.read_text()
if 'if((dishActive||vaultActive)&&c.key==="base-consolidated-0")' in s:
 old='flush();let cuts=rects;'
 assert s.count(old)==1
 s=s.replace(old,'''flush();if(globalThis.__dishProofMode===true&&dishActive&&!window.__dishLayerProof){
     const inside=splitDishScissors(rects[0],dishBox).inside;if(inside){const [l,t,r,b]=inside,w=r-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};window.__dishLayerProof={inside,box:dishBox,before:encode(data)};}
    }let cuts=rects;''')
 old='dishOwner.sample(c,dishBox,canvas.width,canvas.height);calls++;runs++;'
 assert s.count(old)==1
 s=s.replace(old,old+'''if(globalThis.__dishProofMode===true&&window.__dishLayerProof){
     const w=rp-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);let raw="";for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));window.__dishLayerProof.after=btoa(raw);window.__dishLayerProof.index=c.state.index;
    }''')
 old='dishActive=dishGroups[0]??null;'
 assert s.count(old)==1;s=s.replace(old,old+'if(globalThis.__dishProofMode===true)window.__dishLayerProof=null;')
 old='vaultPatchOwner.sample(vaultActive,vaultBox,canvas.width,canvas.height);calls++;runs++;'
 assert s.count(old)==1
 s=s.replace(old,'''if(globalThis.__dishProofMode===true){const w=rp-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);const enc=a=>{let raw="";for(let i=0;i<a.length;i+=8192)raw+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(raw);};window.__vaultLayerProof={inside,box:vaultBox,before:enc(data),index:0};}
    '''+old+'''if(globalThis.__dishProofMode===true&&window.__vaultLayerProof){const w=rp-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);let raw="";for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));window.__vaultLayerProof.after=btoa(raw);}''')
 old='vaultSamples=0;'
 # declaration has a comma, assignment occurs exactly once for frame.
 assert s.count(old)==1;s=s.replace(old,old+'if(globalThis.__dishProofMode===true)window.__vaultLayerProof=null;')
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
 const controlled=globalThis.__dishProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{if(window.__dishPause){window.__dishPending=cb;return;}fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 if(controlled)window.__dishStep=(elapsed=50)=>{if(!Number.isFinite(elapsed)||elapsed<16||elapsed>550)throw Error("Invalid proof wall cadence");const cb=window.__dishPending;if(!cb)throw Error("Missing controlled source callback");window.__dishPending=null;window.__dishPause=false;fixedTs+=elapsed;cb(fixedTs);};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g8-dish-actual.js").write_text(e)

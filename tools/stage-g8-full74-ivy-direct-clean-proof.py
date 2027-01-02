"""Loopback source correctness proof only; no normal route changes."""
import pathlib
P=pathlib.Path
runtime=P("labs/world/native-world-runtime.js");s=runtime.read_text()
for before,after in [
 ("eventClock:now,", "eventClock:()=>globalThis.__ivyProofMode===true?performance.now():now(),"),
 ("const stamp=event.timeStamp,received=now();", "const stamp=event.timeStamp,received=globalThis.__ivyProofMode===true?performance.now():now();"),
 ("const receivedAt=now(),inputTime=", "const receivedAt=globalThis.__ivyProofMode===true?performance.now():now(),inputTime=")
]:
 assert s.count(before)==1;s=s.replace(before,after)
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  const ivy=frame.rooms["lab-ivy"]?.state??null;window.__ivyWitness=ivy;if(globalThis.__ivyPerfMode===true)window.__ivyPerfFrames=(window.__ivyPerfFrames??0)+1;window.__sakuraWitness=frame.rooms["sakura-isle"]?.state??null;window.__dialWitness=frame.rooms["star-dial"]?.state??null;window.__cabinetWitness=frame.rooms["cabinet-drawers"]?.state??null;window.__gearWitness=frame.rooms['lab-gear']?.state??null;window.__passageWitness={active:!!frame.portalOpening?.passage,flight:frame.portalOpening?.flight??null};
  if(globalThis.__ivyProofMode===true&&frame.revision>=30){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Ivy actual proof readback");
   const [sx,sy,ox,oy]=view.projection,X=1075.3333333333333*sx+ox,Y=579*sy+oy,W=28.666666666666668*sx,H=54.666666666666664*sy,rect=[Math.max(0,Math.ceil(X-.5)),Math.max(0,Math.ceil(Y-.5)),Math.min(canvas.width,Math.ceil(X+W-.5)),Math.min(canvas.height,Math.ceil(Y+H-.5))];
   const [l,t,r,b]=rect,w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
   const rooms={...frame.rooms};delete rooms["lab-ivy"];
   const f=new TextEncoder().encode(JSON.stringify({...frame,rooms})),cmd=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-workshop-ivy")));
   const receipt={revision:frame.revision,t:frame.t,rect,view:[canvas.width,canvas.height],ivy,pending:true,crop:encode(crop),layer:globalThis.__ivyLayerProof??null};
   window.__ivyReceipt=receipt;window.__ivyPause=true;
   Promise.all([sha(f),sha(cmd),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{if(window.__ivyReceipt===receipt)window.__ivyReceipt={...receipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
runtime.write_text(s)
backend=P("labs/world/gpu-packed-backend.js");s=backend.read_text()
# Test-only counters: distinguish actual root-table partitions from other
# source draws and verify the direct candidate eliminates continuous splits.
lines=s.splitlines()
table=[k for k,l in enumerate(lines) if 'c.key==="table-consolidated-2"' in l and 'if(cuts.length)runs+=drawFlat([c]' in l]
assert len(table)==1
k=table[0];lines[k]=lines[k].replace('if(cuts.length)runs+=drawFlat([c]', 'if(globalThis.__ivyPerfMode===true){window.__ivyTableSplitFrames=(window.__ivyTableSplitFrames??0)+1;window.__ivyTableSplitRects=(window.__ivyTableSplitRects??0)+cuts.length;}if(cuts.length)runs+=drawFlat([c]')
s="\n".join(lines)+"\n"
if "Original ivy direct painter boundary" in s:
 old='if(c.kind===IVY_CAP){if(!ivyOwner||ivyActive!==c||ivySamples!==0)throw Error("Original ivy direct painter boundary");flush();'
 assert s.count(old)==1
 s=s.replace(old,old+'''if(globalThis.__ivyProofMode===true&&!window.__ivyLayerProof){
   const inside=splitCabinetScissors(rects[0],ivyBox).inside;if(inside){const [l,t,r,b]=inside,w=r-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};window.__ivyLayerProof={inside,box:ivyBox,before:encode(data)};}
  }''')
 old='ivyOwner.sample(c,ivyBox,canvas.width,canvas.height);calls++;runs++;'
 assert s.count(old)==1
 s=s.replace(old,old+'''if(globalThis.__ivyProofMode===true&&window.__ivyLayerProof){
    const w=rp-l,h=b-t,data=new Uint8Array(w*h*4);gl.readPixels(l,canvas.height-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);let raw="";for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));window.__ivyLayerProof.after=btoa(raw);window.__ivyLayerProof.indices=[c.state.index];
  }''')
 old='ivyActive=ivyGroups[0]??null;'
 assert s.count(old)==1;s=s.replace(old,old+'if(globalThis.__ivyProofMode===true)window.__ivyLayerProof=null;')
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
old=' entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__ivyProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{if(window.__ivyPause){window.__ivyPending=cb;return;}fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 if(controlled)window.__ivyStep=(elapsed=50)=>{if(!Number.isFinite(elapsed)||elapsed<16||elapsed>550)throw Error("Invalid proof wall cadence");const cb=window.__ivyPending;if(!cb)throw Error("Missing controlled source callback");window.__ivyPending=null;window.__ivyPause=false;fixedTs+=elapsed;cb(fixedTs);};
 entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
e=e.replace("entryBoot.submitted(first.profiler.firstSubmissionAtMs)","entryBoot.submitted(globalThis.__ivyProofMode===true?performance.now():first.profiler.firstSubmissionAtMs)")
P("labs/world/.g8-ivy-actual.js").write_text(e)

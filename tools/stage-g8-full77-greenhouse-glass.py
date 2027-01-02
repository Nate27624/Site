"""Test-only actual full75 glass witness. Instrument equal underlying draw without changing owner or timing."""
from pathlib import Path
p=Path("labs/world/native-world-runtime.js");s=p.read_text()
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,'const __glassDrawAt=performance.now();'+needle+'''
  if(window.__glassPerfMode&&(frame.rooms["garden-glass"]?.state?.active||window.__glassPerfBaseline===true&&frame.t>=window.__glassPerfStart&&frame.t<=window.__glassPerfStart+1.2))(window.__glassPerfRows??=[]).push({age:frame.rooms["garden-glass"]?.state?.age??frame.t-window.__glassPerfStart,ms:performance.now()-__glassDrawAt,revision:frame.revision});
  const canvas=document.querySelector("canvas"),gp=frame.rooms["garden-glass"]?.state??null;
  window.__glassFrame={revision:frame.revision,t:frame.t,reduced:frame.reduced,glass:gp,projection:view.projection,viewport:[canvas.width,canvas.height],css:[innerWidth,innerHeight],glassCommands:out.commands.filter(c=>c.kind==="native-original-greenhouse-glass").length};
  if(globalThis.__fixedGlassIdle===true&&frame.revision===30&&!window.__glassIdle){
   const g=canvas.getContext("webgl2"),a=new Uint8Array(canvas.width*canvas.height*4);g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,a);
   if(g.getError()!==g.NO_ERROR||g.isContextLost())throw Error("Idle raw source witness");
   const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",x)),v=>v.toString(16).padStart(2,"0")).join("");
   const normalized={...frame,rooms:Object.fromEntries(Object.entries(frame.rooms).filter(([k])=>k!=="garden-glass"))},enc=new TextEncoder();
   window.__pixelStop=true;window.__glassIdle={pending:true,revision:frame.revision,view:[canvas.width,canvas.height],projection:view.projection};
   Promise.all([sha(a),sha(enc.encode(JSON.stringify(out.commands))),sha(enc.encode(JSON.stringify(normalized)))]).then(([pixels,commands,frame])=>{window.__glassIdle={...window.__glassIdle,pending:false,pixels,commands,frame};});
  }
''')
old='if(acted&&arm.hit.owner==="portal-opening")portalOpeningActions++;'
assert s.count(old)==1
s=s.replace(old,'''(window.__glassDispatch??=[]).push({id:arm.hit.id,owner:arm.hit.owner,target:arm.hit.target,acted,point:p.point});'''+old)
p.write_text(s)
p=Path("labs/world/gpu-packed-backend.js");s=p.read_text()
if 'if(c.kind===GLASS_CAP){' in s:
 s='import {literalGlass} from "./native-greenhouse-glass.js";\n'+s
 s=s.replace('if(glassOwner&&!glassOwner.prepare(glassGroups[0]??null))return false;','if(glassOwner){const __gp=performance.now();if(!glassOwner.prepare(glassGroups[0]??null))return false;if(glassGroups.length)(window.__glassCosts??=[]).push({age:glassGroups[0].state.age,ms:performance.now()-__gp});}')
 s=s.replace('if(!glassOwner.prepare(glassGroups[0]))return false;','const __gp=performance.now();if(!glassOwner.prepare(glassGroups[0]))return false;(window.__glassCosts??=[]).push({age:glassGroups[0].state.age,ms:performance.now()-__gp});')
 old='if(c.kind===GLASS_CAP){if(!glassOwner)throw Error("Original greenhouse painter boundary");flush();for(const r of rects){const [l,t,rp,b]=r;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,rp-l,b-t);glassOwner.sample(c,projection,canvas.width,canvas.height);calls++;runs++;}gl.disable(gl.SCISSOR_TEST);continue;}'
 assert s.count(old)==1
 s=s.replace(old,'''if(c.kind===GLASS_CAP){if(!glassOwner)throw Error("Original greenhouse painter boundary");flush();
   const W=canvas.width,H=canvas.height,req=window.__glassProofReq,witness=req&&window.__glassReference&&c.state.age>=req.min&&c.state.age<=req.max&&window.__glassProof?.token!==req.token;
   const old=witness?new Uint8Array(W*H*4):null;if(witness)gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,old);
   for(const r of rects){const [l,t,rp,b]=r;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,rp-l,b-t);glassOwner.sample(c,projection,W,H);calls++;runs++;}gl.disable(gl.SCISSOR_TEST);
   if(witness){
    const after=new Uint8Array(old.length);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,after);
    const src=document.createElement("canvas");src.width=281;src.height=196;const sg=src.getContext("2d",{willReadFrequently:true});sg.scale(281/340,196/238);sg.translate(-1215,-110);literalGlass(sg,c.state.age);
    const [sx,sy,ox,oy]=projection,rect=[ox+969*sx,oy+88*sy,281*sx,196*sy],l=Math.max(0,Math.floor(rect[0])-2),t=Math.max(0,Math.floor(rect[1])-2),r=Math.min(W,Math.ceil(rect[0]+rect[2])+2),b=Math.min(H,Math.ceil(rect[1]+rect[3])+2),rw=r-l,rh=b-t;
    const alpha=new OffscreenCanvas(rw,rh),ag=alpha.getContext("2d",{willReadFrequently:true}),color=new OffscreenCanvas(rw,rh),cg=color.getContext("2d",{willReadFrequently:true});
    ag.drawImage(src,rect[0]-l,rect[1]-t,rect[2],rect[3]);cg.drawImage(window.__glassReference,rect[0]-l-2.5*sx/1.5,rect[1]-t-2.5*sy/1.5,426*sx/1.5,299*sy/1.5);
    const a=ag.getImageData(0,0,rw,rh).data,f=cg.getImageData(0,0,rw,rh).data,d=[];let outside=0,changed=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4,delta=Math.max(Math.abs(after[i]-old[i]),Math.abs(after[i+1]-old[i+1]),Math.abs(after[i+2]-old[i+2]));
     if(x<l||x>=r||y<t||y>=b){outside+=delta>0;continue;}
     const j=((y-t)*rw+x-l)*4,A=a[j+3]/255,inside=rects.some(z=>x>=z[0]&&x<z[2]&&y>=z[1]&&y<z[3]);if(!inside){outside+=delta>0;continue;}
     if(!A&&!delta)continue;changed+=delta>0;
     let err=0;for(let k=0;k<3;k++)err=Math.max(err,Math.abs(after[i+k]-Math.round(f[j+k]*A+old[i+k]*(1-A))));d.push(err);
    }d.sort((a,b)=>a-b);
    window.__glassProof={token:req.token,age:c.state.age,n:d.length,changed,outside,mean:d.reduce((a,b)=>a+b,0)/Math.max(1,d.length),p95:d[Math.floor(.95*(d.length-1))]??0,peak:d.at(-1)??0,rects,glError:gl.getError(),lost:gl.isContextLost()};
   }continue;}''')
 p.write_text(s)
e=Path("labs/world/native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback correctness only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
old='runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;const fixedOptions=globalThis.__fixedGlassIdle===true?{request:cb=>requestAnimationFrame(()=>{if(!window.__pixelStop){fixedTs+=50;cb(fixedTs);}}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 window.__glassBuild={commit:BUILD_COMMIT,tree:BUILD_TREE};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
e=e.replace("await runtime.start();","await runtime.start();window.__glassRuntime=()=>runtime.snapshot();window.__glassBackend=()=>backend?.snapshot?.()??null;")
Path("labs/world/.g8-glass-actual.js").write_text(e)

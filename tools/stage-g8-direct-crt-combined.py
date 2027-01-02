"""Test-only actual source equality outside monitor support, no product path edits."""
from pathlib import Path
p=Path("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''
  const __player=frame.rooms["player-room"].state,__media=frame.rooms["lounge-media"].state;
  const __monitor=out.commands.filter(c=>c.kind==="native-target-group"&&c.key==="desk-monitors-target");
  window.__monitorWitness={submission:(window.__monitorWitness?.submission??0)+1,t:frame.t,revision:frame.revision,monitor:__monitor.map(c=>({revision:c.revision,pose:c.rasterPose,quad:c.quad})),wiiWake:__player.wiiWake,wii:__player.wii,pose:__player.petPose?.wii??null,screen:__media.revision,power:__media.power};
  if(globalThis.__proofAt===frame.revision&&!window.__monitorReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),W=canvas.width,H=canvas.height,raw=new Uint8Array(W*H*4);
   g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,raw);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"actual contextual proof readback");
   const full=raw.slice();const [sx,sy,ox,oy]=view.projection;
   const rects=__monitor.map(c=>{const q=c.quad;return [Math.max(0,Math.floor(ox+sx*q[0])-2),Math.max(0,Math.floor(oy+sy*q[1])-2),Math.min(W,Math.ceil(ox+sx*q[6])+2),Math.min(H,Math.ceil(oy+sy*q[7])+2)]});
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
   const crops=rects.map(([l,t,r,b])=>{const w=r-l,h=b-t,crop=new Uint8Array(w*h*4);for(let y=t;y<b;y++){const i=((H-1-y)*W+l)*4;crop.set(raw.subarray(i,i+w*4),(y-t)*w*4);raw.fill(0,i,i+w*4);}return encode(crop);});
   const monitorOutside=raw.slice();const l=Math.max(0,Math.floor(ox+sx*239)-3),top=Math.max(0,Math.floor(oy+sy*386)-3),r=Math.min(W,Math.ceil(ox+sx*294)+3),bottom=Math.min(H,Math.ceil(oy+sy*436)+3),rw=r-l,rh=bottom-top,crtCrop=new Uint8Array(rw*rh*4);for(let y=top;y<bottom;y++){const i=((H-1-y)*W+l)*4;crtCrop.set(raw.subarray(i,i+rw*4),(y-top)*rw*4);raw.fill(0,i,i+rw*4);}
   const f=new TextEncoder().encode(JSON.stringify(frame)),c=new TextEncoder().encode(JSON.stringify(out.commands));
   window.__monitorReceipt={pending:true,revision:frame.revision,projection:view.projection,viewport:[W,H],css:[innerWidth,innerHeight],rects,crops,crtRect:[l,top,r,bottom],crtCrop:encode(crtCrop),pose:__monitor[0]?.rasterPose??null};window.__pixelStop=true;
   Promise.all([sha(f),sha(c),sha(raw),sha(full),sha(monitorOutside)]).then(([frameSHA,commandSHA,outsideSHA,fullSHA,monitorOutsideSHA])=>window.__monitorReceipt={...window.__monitorReceipt,pending:false,frameSHA,commandSHA,outsideSHA,fullSHA,monitorOutsideSHA});
  }
''')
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
old=' runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;
 const controlled=Number.isSafeInteger(globalThis.__proofAt);
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{if(!window.__pixelStop){fixedTs+=50;cb(fixedTs);}}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 window.__monitorBuild={commit:BUILD_COMMIT,tree:BUILD_TREE};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
Path("labs/world/.g8-resident-monitor-actual.js").write_text(e)

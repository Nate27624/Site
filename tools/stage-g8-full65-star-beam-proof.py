"""Create software-only exact-product loopback qualification. No production route changes."""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  if(frame.rooms["star-beam"])window.__studyWitness=frame.rooms["star-beam"].state;
  window.__beamRelatedWitness={study:frame.rooms["study-books"]?.state,display:frame.rooms["workshop-display-scope"]?.state?.["lab-displays"],scope:frame.rooms["workshop-display-scope"]?.state?.["lab-scope"],rack:frame.rooms["server-rack"]?.state};
  if(globalThis.__studyProofMode===true&&frame.revision===30&&!window.__studyReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled study visual proof readback");
   const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
   const [sx,sy,ox,oy]=view.projection,l=Math.max(0,Math.floor(ox+sx*712)-4),t=Math.max(0,Math.floor(oy+sy*192)-4),r=Math.min(canvas.width,Math.ceil(ox+sx*796)+4),b=Math.min(canvas.height,Math.ceil(oy+sy*329)+4),w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
   const rooms={...frame.rooms};delete rooms["star-beam"];const frameBytes=new TextEncoder().encode(JSON.stringify({...frame,rooms})),commandBytes=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-star-beam")));
   const enc=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   window.__studyReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],crop:enc(crop),rect:[l,t,r,b],study:window.__studyWitness??null};
   Promise.all([sha(frameBytes),sha(commandBytes),sha(rgba)]).then(([frameSHA,commandSHA,outsideSHA])=>window.__studyReceipt={...window.__studyReceipt,pending:false,frameSHA,commandSHA,outsideSHA});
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
needle=' runtime=createNativeWorldRuntime({...assembly,'
assert e.count(needle)==1;e=e.replace(needle,''' let fixedTs=0;
 const controlled=globalThis.__studyProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g8-study-proof-entry.js").write_text(e)

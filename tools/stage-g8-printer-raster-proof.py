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
  if(frame.rooms['printer-room'])window.__printerWitness=frame.rooms['printer-room'].state;
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled visual proof readback");
   const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
   const [sx,sy,ox,oy]=view.projection,box=[974.984375,577,81,105],l=Math.floor(ox+sx*box[0])-2,r=Math.ceil(ox+sx*(box[0]+box[2]))+2,t=Math.floor(oy+sy*box[1])-2,b=Math.ceil(oy+sy*(box[1]+box[3]))+2,w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
   const ref=new OffscreenCanvas(w,h),ctx=ref.getContext("2d",{alpha:true,colorSpace:"srgb"});ctx.setTransform(sx,0,0,sy,ox-l,oy-t);
   const ctrl=document.createElement("button");let effect;const q=registerWorkshopPrinter({heldOwner:true,heldDetachedStatus:true,jobClock:()=>frame.wallMs,labPart(id,label,b,r,o,a){effect=a.effect;},getContext:()=>ctx,lookup:()=>ctrl,motion:{checked:true},reduce:{matches:frame.reduced},requestRepaint:()=>{},halo:(...a)=>paintRadialHalo(ctx,...a),...worldPaintHelpers(ctx)});
   const elapsed=Math.max(0,frame.wallMs-1798849990000),job={index:0,progress:Math.min(1,elapsed/(34*60000)),remaining:Math.max(0,34*60000-elapsed)};
   if(frame.rooms["printer-room"]&&JSON.stringify(frame.rooms["printer-room"].state.job)!==JSON.stringify(job))throw Error("Controlled original printer job drift");
   paintInBox(ctx,box,81,105,()=>{ctx.lineJoin=ctx.lineCap="round";ctx.scale(81/106,105/148);ctx.translate(-340,-69);effect(frame.t,Infinity,()=>{},{frame:job,updateUI:false});});q.dispose();const source=ctx.getImageData(0,0,w,h).data;
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const rooms={...frame.rooms};delete rooms["printer-room"];const frozen=new TextEncoder().encode(JSON.stringify({...frame,rooms})),commandBytes=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-printer-raster")));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],frameChars:frozen.length,commandChars:commandBytes.length,cropBase64:encode(crop),sourceBase64:encode(source),cropRect:[l,t,r,b],frameJSON:new TextDecoder().decode(frozen),commandJSON:new TextDecoder().decode(commandBytes)};
   Promise.all([sha(frozen),sha(commandBytes),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
p.write_text('import {registerWorkshopPrinter} from "../../src/rooms/workshop/workshop-printer-view.js";\nimport {paintInBox} from "./painter-slots.js";\nimport {worldPaintHelpers} from "./paint-helpers.js";\nimport {paintRadialHalo} from "../../src/engine/render/radial-light.js";\n'+s)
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

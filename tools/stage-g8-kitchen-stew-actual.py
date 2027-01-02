"""Loopback correctness only, exact accepted native stew source & local actual framebuffer."""
import pathlib,sys
P=pathlib.Path;lab=P(sys.argv[1])/"labs/world";e=(lab/"native-packed-sky-regression-normal-entry.js").read_text()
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
(lab/".g8-stew-entry.js").write_text(e)
r=lab/"native-world-runtime.js";s=r.read_text()
mark='gate();const drawAt=eventTokens?.length?eventProbe.stamp():null,ownerDrawAt=ownerCpu?.start(sampleSubmit);require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");ownerCpu?.record("submit","scene",ownerDrawAt);'
assert s.count(mark)==1
s=s.replace(mark,mark+'''
 window.__STEW_LATEST={state:frame.rooms.kitchen?.state,player:frame.rooms["player-room"]?.state,projection:view.projection,view:{w:view.w,h:view.h,width:view.width,height:view.height},revision:frame.revision,submitted:submitted+1,commands:frame.rooms.kitchen?.slots?.["effect:kitchen-stew"]?.commands};
''');r.write_text(s)
r=lab/"gpu-packed-backend.js";s=r.read_text();mark="else if(c.kind===STEW_CAP)stewOwner.sample(c,projection,canvas.width,canvas.height);";assert s.count(mark)==1
s=s.replace(mark,r'''else if(c.kind===STEW_CAP){
 const req=window.__STEW_CAPTURE;if(!req)stewOwner.sample(c,projection,canvas.width,canvas.height);
 else{const [sx,sy,ox,oy]=projection,box=[277+1/3,193+2/3,63+1/3,76+2/3],l0=Math.max(0,Math.floor(box[0]*sx+ox)),t0=Math.max(0,Math.floor(box[1]*sy+oy)),r0=Math.min(canvas.width,Math.ceil((box[0]+box[2])*sx+ox)),b0=Math.min(canvas.height,Math.ceil((box[1]+box[3])*sy+oy)),w=r0-l0,h=b0-t0;
 const read=()=>{const d=new Uint8Array(w*h*4);gl.readPixels(l0,canvas.height-b0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,d);let v="";for(let y=h-1;y>=0;y--)v+=String.fromCharCode(...d.subarray(y*w*4,(y+1)*w*4));return btoa(v);};
 if(l>l0||t>t0||r<r0||b<b0)throw Error("Stew test requires complete actual scissor");
 const before=read();stewOwner.sample(c,projection,canvas.width,canvas.height);const after=read();window.__STEW_CAPTURE=null;window.__STEW_CAPTURE_RESULT={id:req.id,before,after,w,h,l:l0,t:t0,projection:[...projection],state:c.state};}
}''');r.write_text(s)

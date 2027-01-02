"""Read-only loopback trusted native Wii route witness; no product source commit."""
from pathlib import Path
p=Path("labs/world/native-world-runtime.js");s=p.read_text()
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  const __p=frame.rooms["player-room"].state,__m=frame.rooms["lounge-media"].state;
  const __w={t:frame.t,revision:frame.revision,wiiWake:__p.wiiWake,wii:__p.wii,pose:__p.petPose?.wii??null,power:__m.power,screenRevision:__m.revision,screenSerial:__m.serial,avatar:__p.avatarPresented,riders:__p.riders,props:out.commands.filter(c=>c.gesture==="wii").map(c=>({part:c.part,band:c.painterBand,state:c.state?.pose?.wii??null})),point:__p.visiblePlayer};
  window.__wiiWitness=__w;
  if(__w.wiiWake>0){const rows=window.__wiiTimeline??=[];if(rows.length<1200)rows.push(__w);}
''')
old='if(acted&&arm.hit.owner==="portal-opening")portalOpeningActions++;'
assert s.count(old)==1
s=s.replace(old,'''(window.__wiiDispatch??=[]).push({id:arm.hit.id,owner:arm.hit.owner,target:arm.hit.target,acted,point:p.point,down:arm.downPoint.point,revision:c.revision});'''+old)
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
Path("labs/world/.g8-wii-route-actual.js").write_text(e)

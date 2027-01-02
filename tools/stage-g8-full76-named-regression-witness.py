"""Exact enhanced67 regular entry plus loopback explicit software identity only.
No timing/scene/input changes or diagnostic readbacks in measured native cohort.
"""
import pathlib,sys
P=pathlib.Path
lab=P(sys.argv[1])/"labs/world";e=(lab/"native-packed-sky-regression-normal-entry.js").read_text()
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
(lab/".g8-enhanced67-warm-entry.js").write_text(e)

runtime=lab/"native-world-runtime.js"
s=runtime.read_text()
mark='gate();const drawAt=eventTokens?.length?eventProbe.stamp():null,ownerDrawAt=ownerCpu?.start(sampleSubmit);require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");ownerCpu?.record("submit","scene",ownerDrawAt);'
assert s.count(mark)==1
hook=r'''
window.__REG_DEPTH=null;
'''+mark+r'''
// Test-only witness: accepted actual draw graph; do not invoke source update or select a different renderer.
{const rows=frame.rooms,all=[],walk=c=>{if(!c||typeof c!=="object")return;if(c.kind)all.push(c);for(const q of c.commands??[])walk(q);for(const q of c.children??[])walk(q);};for(const c of out.commands)walk(c);
 const flame=all.filter(c=>c.kind==="shape"&&c.shape==="exhaust-cel"&&c.cel<4),ps=rows["player-room"]?.state,puppy=rows["lab-puppy-room"]?.slots?.["effect:lab-puppy"]?.commands?.[0]?.state?.pose;
 window.__REG_LATEST={frame,commands:out.commands,all,view,map,submitted:submitted+1,depth:window.__REG_DEPTH,flame:flame.length,puppy,player:ps,backend:Array.isArray(window.__REG_SPEEDS)?{}:backend.snapshot()};
 if(Array.isArray(window.__REG_FLAME_TRACK)&&window.__REG_FLAME_TRACK.length<200)window.__REG_FLAME_TRACK.push({t:frame.t,point:ps?.player,exhaust:ps?.exhaust?.map(p=>({kind:p.kind,cel:p.cel,x:p.x,y:p.y})),flame:flame.length,celFrames:[...new Set(flame.map(c=>c.cel))]});
 const req=window.__REG_REQUEST;
 if(req&&(!req.flame||flame.length)&&(!req.hop||puppy?.hop>.15)){
   window.__REG_REQUEST=null;try{
   const gl=document.querySelector("canvas").getContext("webgl2"),[sx,sy,ox,oy]=view.projection,W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
   const pack=b=>{let r="";for(let i=0;i<b.length;i+=8192)r+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(r)};
   const regions=req.regions.map(box=>{const [x,y,w,h]=box,l=Math.max(0,Math.floor(x*sx+ox)),top=Math.max(0,Math.floor(y*sy+oy)),right=Math.min(W,Math.ceil((x+w)*sx+ox)),bottom=Math.min(H,Math.ceil((y+h)*sy+oy));if(right<=l||bottom<=top)throw Error("Empty diagnostic authored ROI "+box);const b=new Uint8Array((right-l)*(bottom-top)*4);gl.readPixels(l,H-bottom,right-l,bottom-top,gl.RGBA,gl.UNSIGNED_BYTE,b);return {box,width:right-l,height:bottom-top,pixels:pack(b)}});
   window.__REG_RESULT={id:req.id,regions,revision:frame.revision,submitted:submitted+1,flame:flame.length,celFrames:[...new Set(flame.map(c=>c.cel))],puppy,depth:window.__REG_DEPTH,rocket:rows["decorative-ambient"]?.state,monitor:rows["desk-monitor"]?{revision:rows["desk-monitor"].revision,activation:rows["desk-monitor"].activation,still:rows["desk-monitor"].still}:null,sourceSlots:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,Object.keys(v.slots??{})]))};
   }catch(e){window.__REG_RESULT={id:req.id,error:String(e)}}}
}
'''
s=s.replace(mark,hook)
runtime.write_text(s)
depth=lab/"gpu-depth-groups.js"
s=depth.read_text()
mark='groups++;if(plan.active.some(a=>a.dynamicPuppy))puppyDepthGroups++;'
assert s.count(mark)==1
s=s.replace(mark,mark+r'''
 if(window.__REG_REQUEST&&!Array.isArray(window.__REG_SPEEDS)){let partial=0,opaque=0,clear=0;for(let yy=0;yy<plan.rect[3];yy++)for(let xx=0;xx<plan.rect[2];xx++){const a=depthPlanAlpha(plan,xx,yy);if(a>0&&a<255)partial++;else if(a===255)opaque++;else clear++;}
 window.__REG_DEPTH={groups:plan.active.map(a=>({id:a.id,rail:!!a.rail,dynamicPuppy:!!a.dynamicPuppy})),masked:plan.masked,overlap:plan.overlap,partial,opaque,clear,rect:plan.rect};}
''')
depth.write_text(s)
exhaust=lab/"native-player-exhaust.js"
s=exhaust.read_text()
mark='const fire=exhaustProfile(speed),smoke=smokeProfile(speed),kind=fire.fire?"flame":smoke.active?"smoke":null;'
assert s.count(mark)==1
s=s.replace(mark,mark+'const diagnosticSerial=serial;')
mark='   }else{carry=0;lastKind=null;}\n   prior=next;'
assert s.count(mark)==1
s=s.replace(mark,r'''
    if(Array.isArray(window.__REG_SPEEDS)&&window.__REG_SPEEDS.length<400)window.__REG_SPEEDS.push({prior:{...prior},next:{...next},distance:Math.hypot(next.x-prior.x,next.y-prior.y),dtMs:input.ms-prior.ms,speed,kind,eligible:prior.id===id&&Math.hypot(next.x-prior.x,next.y-prior.y)<=180,generated:serial-diagnosticSerial,particles:particles.filter(p=>p.kind==="flame").length});
'''+mark)
exhaust.write_text(s)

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
# Only visual-qualification sessions freeze wall clock; actual interaction
# sessions use unchanged production clock, accepted input and renderer.
if "privateKeyboardMediaFocus:true" not in e: raise AssertionError("Missing exact source keyboard")
markWall='reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,'
assert e.count(markWall)==1
e=e.replace(markWall,markWall+'...(qp.get("visualWitness")==="1"?{wallNow:()=>1700000000000}:{}),')
(lab/".g8-enhanced67-warm-entry.js").write_text(e)

runtime=lab/"native-world-runtime.js"
s=runtime.read_text()
mark='gate();const drawAt=eventTokens?.length?eventProbe.stamp():null,ownerDrawAt=ownerCpu?.start(sampleSubmit);require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");ownerCpu?.record("submit","scene",ownerDrawAt);'
assert s.count(mark)==1
s=s.replace(mark,mark+r'''
window.__KBD_FRAME={player:frame.rooms["player-room"]?.state,media:frame.rooms["lounge-media"]?.state,glass:frame.rooms["garden-glass"]?.state??null,glassCommands:out.commands.filter(c=>c.kind==="native-original-greenhouse-glass").length,view,revision:frame.revision,submitted:submitted+1};
if(location.search.includes("visualWitness=1")&&!window.__KBD_PIXEL_REQUESTED){
 window.__KBD_PIXEL_REQUESTED=true;
 const cv=document.querySelector("canvas"),gl=cv.getContext("webgl2"),pixels=new Uint8Array(cv.width*cv.height*4);
 gl.readPixels(0,0,cv.width,cv.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("Visual witness readback unavailable");
 const metadata={width:cv.width,height:cv.height,revision:frame.revision,player:frame.rooms["player-room"]?.state?.t};
 const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
 const commandBytes=new TextEncoder().encode(JSON.stringify(out.commands));
 Promise.all([crypto.subtle.digest("SHA-256",pixels),crypto.subtle.digest("SHA-256",commandBytes)]).then(([b,c])=>window.__KBD_PIXEL={...metadata,sha:hex(b),commands:hex(c),commandCount:out.commands.length});
}
''')
runtime.write_text(s)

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
s=s.replace(mark,mark+r'''
window.__KBD_FRAME={player:frame.rooms["player-room"]?.state,media:frame.rooms["lounge-media"]?.state,view,revision:frame.revision,submitted:submitted+1};
''')
runtime.write_text(s)

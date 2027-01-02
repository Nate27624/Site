from pathlib import Path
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
Path("labs/world/.g8-memory-actual.js").write_text(e)

p=Path("labs/world/gpu-packed-backend.js");s=p.read_text()
a='  if(privateResponsiveProjection){';assert s.count(a)==1
s=s.replace(a,a+'globalThis.__stageHideAt?.("pre");')
a='   if(privateThresholdCelImages)thresholdOwner=createThresholdCelOwner'
assert s.count(a)==1
s=s.replace(a,'   globalThis.__stageHideAt?.("post");\n'+a)
p.write_text(s)

"""Same loopback SwiftShader identity and passive timing ring in both exact arms."""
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
(lab/".g8-stew-benchmark-entry.js").write_text(e)
f=lab/"native-frame-lifecycle.js";s=f.read_text()
mark='      samples++;simulatedSteps+=steps;'
assert s.count(mark)==1
s=s.replace(mark,'''      // Same bounded passive record of already measured phase timings in both arms. No callbacks/readbacks added.
      const a=window.__STEW_BENCH;if(Array.isArray(a)&&a.length<2000)a.push({gap,work:duration,steps,drew,attempted,simulationWork,uiServiceWork,renderAttemptWork});
'''+mark);f.write_text(s)

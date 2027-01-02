"""Private loopback attribution of G7 fixed-step simulation and room capture.
The published product remains byte-identical. Diagnostic source replacements
are exact, and only permitted for a localhost software witness.
"""
import pathlib,sys
P=pathlib.Path
src=P("labs/world/native-world-runtime.js")
s=src.read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,a[:100]
 s=s.replace(a,b)
marker='const freeze=Object.freeze,own=(o,k)=>Object.hasOwn(o,k);'
replace(marker,marker+'''
const __ownerAttribution=(()=>{
 const sample=new Map();
 function time(name,run){const a=performance.now();try{return run();}finally{const d=performance.now()-a;let row=sample.get(name);if(!row){row={count:0,total:0,max:0,values:[]};sample.set(name,row);}row.count++;row.total+=d;row.max=Math.max(row.max,d);if(row.values.length<1024)row.values.push(d);}}
 function snapshot(){return Object.fromEntries([...sample].map(([key,row])=>{const v=row.values.slice().sort((a,b)=>a-b),q=p=>v[Math.max(0,Math.ceil(v.length*p)-1)]??null;return [key,{count:row.count,totalMs:row.total,maxMs:row.max,p50:q(.5),p95:q(.95)}];}));}
 Object.defineProperty(window,"__ownerAttribution",{value:Object.freeze({reset:()=>sample.clear(),snapshot})});
 return time;
})();
''')
replace('const snap=room.snapshot(ctx);if(measurement)eventProbe.phase(measurement,"library-snapshot",at);','const snap=__ownerAttribution("snapshot:"+id,()=>room.snapshot(ctx));if(measurement)eventProbe.phase(measurement,"library-snapshot",at);')
replace('rooms[id]=plainFrozen(snap);','rooms[id]=__ownerAttribution("freeze:"+id,()=>plainFrozen(snap));')
replace('portalOpening:portalOpeningSource.capture(c)','portalOpening:__ownerAttribution("capture:portal",()=>portalOpeningSource.capture(c))')
replace('const ctx=context(c,view);\n  if(!eventProbe){for(const room of Object.values(roomInstances)){gate();room.advance(ctx);}}else for(const [id,room] of Object.entries(roomInstances)){gate();const measurement=id==="library"?eventProbe.current("journal"):null,at=measurement?eventProbe.stamp(measurement):null;room.advance(ctx);if(measurement)eventProbe.phase(measurement,"library-advance",at);}','const ctx=__ownerAttribution("advance:context",()=>context(c,view));\n  if(!eventProbe){for(const [id,room] of Object.entries(roomInstances)){gate();__ownerAttribution("advance:"+id,()=>room.advance(ctx));}}else for(const [id,room] of Object.entries(roomInstances)){gate();const measurement=id==="library"?eventProbe.current("journal"):null,at=measurement?eventProbe.stamp(measurement):null;__ownerAttribution("advance:"+id,()=>room.advance(ctx));if(measurement)eventProbe.phase(measurement,"library-advance",at);}')
replace('updateCount++;capture(c,view);\n }\n function submitCaptured','updateCount++;__ownerAttribution("capture:total",()=>capture(c,view));\n }\n function submitCaptured')
replace('out=compiled.compose(frame,view,{commands,trace:debugTrace?trace:null});','out=__ownerAttribution("render:compose",()=>compiled.compose(frame,view,{commands,trace:debugTrace?trace:null}));')
replace('require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");','require(__ownerAttribution("render:backend",()=>backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[])))===true,"Native GPU submission rejected");')
src.write_text(s)
entry=P("labs/world/native-packed-sky-regression-normal-entry.js")
e=entry.read_text()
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
P("labs/world/.g7-owner-attribution.js").write_text(e)

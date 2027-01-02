import pathlib,sys
P=pathlib.Path
if sys.argv[1]=="diagnostic":
 for file,name,probe in [
 ("src/ui/daily-dive-view-suspension.js","daily",'''{epoch,locked,failed,prepared:!!prepared,openAtLock,actualOpen:menu.open,focus:shadow.activeElement?.outerHTML.slice(0,120),saved:focusSaved?.outerHTML.slice(0,120),preparedFocus:preparedFocus?.outerHTML.slice(0,120),stable:ports.stable(),animations:[menu,trigger,tail].flatMap(e=>e.getAnimations({subtree:true}).map(a=>({class:a.constructor.name,name:a.animationName??a.transitionProperty,state:a.playState,pending:a.pending,target:a.effect?.target?.outerHTML?.slice(0,120)})))}'''),
 ("src/ui/mailbox-view-suspension.js","mail",'''{epoch,locked,failed,prepared:!!prepared,rootFocus:root.activeElement?.outerHTML.slice(0,120),acceptedFocus:acceptedFocus?.outerHTML.slice(0,120),preparedFocus:preparedState?.focus?.outerHTML.slice(0,120)}''')]:
  p=P(file);s=p.read_text();old="function retainLocked(){";assert s.count(old)==1
  s=s.replace(old,old+'(window.__hostHolds??=[]).push({owner:"'+name+'",stack:new Error().stack,detail:'+probe+'});')
  p.write_text(s)
p=P("labs/world/native-packed-sky-regression-normal-entry.js");e=p.read_text()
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
# expose existing live host snapshot only; no intervention
old=' runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1;e=e.replace(old,' window.__hostDiagnostic=()=>hostPort.privateHostSnapshot();\n'+old)
P("labs/world/.g8-focus-recovery.js").write_text(e)

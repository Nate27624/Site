"""Instrument pinned full61 native return only in disposable browser test source.
No product changes, no relabeling timings as physical FPS. No GL calls added.
"""
import pathlib,sys
P=pathlib.Path
root=P(sys.argv[1]);lab=root/"labs/world"
MARK='''function g8ReturnMark(name){const r=globalThis.__g8ReturnTiming;if(r?.active)r.marks.push([name,performance.now()-r.start]);}
'''
def change(file,rows):
 p=lab/file;s=p.read_text()
 for old,new in rows:
  assert s.count(old)==1,(file,old,s.count(old));s=s.replace(old,new)
 p.write_text(MARK+s)
change("native-world-runtime.js",[
 ('function visibility(){\n  profiler?.visibility(hidden());','function visibility(){\n  if(!hidden()&&targetsParked&&status==="ready"){globalThis.__g8ReturnTiming={active:true,start:performance.now(),marks:[]};g8ReturnMark("visibility");}\n  profiler?.visibility(hidden());'),
 ('if(tabObserver){tabDrawNeeded=true;tabEvent("visible");}','if(tabObserver){tabDrawNeeded=true;g8ReturnMark("visibleObserverStart");tabEvent("visible");g8ReturnMark("visibleObserverEnd");}'),
 ('try{puppyRoom()?.refresh();}catch(error)','try{g8ReturnMark("puppyRefreshStart");puppyRoom()?.refresh();g8ReturnMark("puppyRefreshEnd");}catch(error)'),
 ('if(viewAuthority)requestDesiredView();else try{refreshPersistentScreens();scheduler.dirty();}','if(viewAuthority){g8ReturnMark("requestViewStart");requestDesiredView();g8ReturnMark("requestViewEnd");}else try{refreshPersistentScreens();scheduler.dirty();}'),
 ('viewCommitInProgress=true;\n  try{','viewCommitInProgress=true;g8ReturnMark("presentViewStart");\n  try{'),
 ('if(sameView){require(equalView(v,initialPendingView??committedView)&&equalView(v,capturedView),"Warm view has stale source state");if(ui?.privateGuardedHost===true)resizeLockedUi(v);const reconcile=reconcileLockedUi(v);if(mediaViewInvalidated||reconcile)captureViewRevision(v);}','if(sameView){g8ReturnMark("sameView");require(equalView(v,initialPendingView??committedView)&&equalView(v,capturedView),"Warm view has stale source state");if(ui?.privateGuardedHost===true)resizeLockedUi(v);g8ReturnMark("resizeLockedEnd");const reconcile=reconcileLockedUi(v);g8ReturnMark("reconcileEnd");if(mediaViewInvalidated||reconcile){g8ReturnMark("captureStart");captureViewRevision(v);g8ReturnMark("captureEnd");}}'),
 ('else {require(viewAuthority.applyBacking(v)===true,"New backing layout rejected");','else {g8ReturnMark("changedView");require(viewAuthority.applyBacking(v)===true,"New backing layout rejected");'),
 ('submitCaptured(v,{pendingView:true});completeAuthoritativeView(v);viewCommittedDirect=true;','g8ReturnMark("submitStart");submitCaptured(v,{pendingView:true});g8ReturnMark("submitEnd");completeAuthoritativeView(v);viewCommittedDirect=true;g8ReturnMark("viewCommitEnd");'),
 ('const eventTokens=eventProbe?.capture(),composeAt=','g8ReturnMark("composeStart");const eventTokens=eventProbe?.capture(),composeAt='),
 ('if(eventTokens)for(const token of eventTokens)eventProbe.phase(token,"compose",composeAt);','g8ReturnMark("composeEnd");if(eventTokens)for(const token of eventTokens)eventProbe.phase(token,"compose",composeAt);'),
 ('gate();const drawAt=eventTokens?.length?eventProbe.stamp():null;require(backend.draw','gate();g8ReturnMark("backendDrawStart");const drawAt=eventTokens?.length?eventProbe.stamp():null;require(backend.draw'),
 ('===true,"Native GPU submission rejected");\n  if(eventTokens)','===true,"Native GPU submission rejected");g8ReturnMark("backendDrawEnd");\n  if(eventTokens)'),
 ('submitted++;ui?.afterSubmit(frame,','g8ReturnMark("guardEnd");submitted++;ui?.afterSubmit(frame,'),
 ('profiler?.submitted();if(eventTokens','g8ReturnMark("cpuSubmission");profiler?.submitted();if(eventTokens'),
 ('"View resume without accepted full presentation");resumeUiView();','"View resume without accepted full presentation");g8ReturnMark("resumeUiStart");resumeUiView();g8ReturnMark("resumeUiEnd");'),
 ('tabDrawNeeded=false;tabEvent("draw");','tabDrawNeeded=false;g8ReturnMark("readyObserverStart");tabEvent("draw");g8ReturnMark("readyObserverEnd");if(globalThis.__g8ReturnTiming?.active)globalThis.__g8ReturnTiming.active=false;')
])
change("native-private-responsive-view-adapter.js",[
 ('let plan;try{plan=planFor(view);}','let plan;g8ReturnMark("planStart");try{plan=planFor(view);g8ReturnMark("planEnd");}'),
 ('gate();await port.drain();gate();','g8ReturnMark("drainStart");gate();await port.drain();gate();g8ReturnMark("drainEnd");'),
 ('prepared=await port.prepare(plan.backendPlan,{signal:token.controller.signal});gate();','g8ReturnMark("writePrepareStart");prepared=await port.prepare(plan.backendPlan,{signal:token.controller.signal});gate();g8ReturnMark("writePrepareEnd");'),
 ('gate();\n    if(!bootSeed){need(port.begin','gate();g8ReturnMark("generationBeginStart");\n    if(!bootSeed){need(port.begin'),
 ('prepared=null;}\n    begun=true;need(commitLayoutAndPresent','prepared=null;}g8ReturnMark("generationBeginEnd");\n    begun=true;need(commitLayoutAndPresent')
])
change("gpu-packed-backend.js",[
 ('if(responsiveAtlasOwner){genDraw=responsiveAtlasOwner.beginDraw','g8ReturnMark("gpuGenerationStart");if(responsiveAtlasOwner){genDraw=responsiveAtlasOwner.beginDraw'),
 ('const puppyGroups=commands.filter(c=>c.kind==="native-owned-puppy-raster"),','g8ReturnMark("gpuGenerationEnd");const puppyGroups=commands.filter(c=>c.kind==="native-owned-puppy-raster"),'),
 ('if(targetOwner&&!targetOwner.prepare(targetGroups','g8ReturnMark("actorsStart");if(targetOwner&&!targetOwner.prepare(targetGroups'),
 ('if(projectedOwner&&!projectedOwner.prepare(projectedGroups','g8ReturnMark("actorsEnd");if(projectedOwner&&!projectedOwner.prepare(projectedGroups'),
 ('if(portalOwner){try{if(!portalOwner.prepare(portalOpeningFrame))','g8ReturnMark("portalStart");if(portalOwner){try{if(!portalOwner.prepare(portalOpeningFrame))'),
 ('if(printerOwner){try{if(!printerOwner.prepare(printerGroups[0],projection))','g8ReturnMark("portalEnd");if(printerOwner){try{if(!printerOwner.prepare(printerGroups[0],projection))'),
 ('if(catDreamOwner){try{if(!catDreamOwner.prepare(catDreamGroups[0],projection))','g8ReturnMark("printerEnd");if(catDreamOwner){try{if(!catDreamOwner.prepare(catDreamGroups[0],projection))'),
 ('if(shoreOwner){try{if(!shoreOwner.prepare(shoreGroups,projection))','g8ReturnMark("catDreamEnd");if(shoreOwner){try{if(!shoreOwner.prepare(shoreGroups,projection))'),
 ('if(shadowOwner&&!shadowOwner.prepare(shadowGroups,projection','g8ReturnMark("shoreEnd");if(shadowOwner&&!shadowOwner.prepare(shadowGroups,projection'),
 ('calls+=shadowGroups.length; //','g8ReturnMark("shadowEnd");calls+=shadowGroups.length; //'),
 ('const result=renderCommands.some(c=>c.kind==="avatar-depth")','g8ReturnMark("sceneDrawStart");const result=renderCommands.some(c=>c.kind==="avatar-depth")'),
 ('if(portalOwner&&portalSamples!==1)','g8ReturnMark("sceneDrawEnd");if(portalOwner&&portalSamples!==1)'),
 ('frames++;lastCommands=result.count','g8ReturnMark("gpuFinishEnd");frames++;lastCommands=result.count')
])
e=(lab/"native-packed-sky-regression-normal-entry.js").read_text()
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
(lab/".g8-return-phases-entry.js").write_text(e)
print("instrumented exact source in isolated scratch stage")

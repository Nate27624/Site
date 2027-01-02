"""Loopback actual baseline CPU/driver attribution only, never production."""
import pathlib,runpy
P=pathlib.Path
# Existing frozen G8 proof fixture creates explicit software-only entry, with
# exact same source, trusted input, no modified GPU availability guard in product.
runpy.run_path("../harness/tools/stage-g8-portal-tangent-proof.py")
p=P("labs/world/gpu-packed-backend.js");s=p.read_text()
old='const gl=candidate.gl,tex=[];';assert s.count(old)==1
s=s.replace(old,old+'''
 let traceRow=null,tracePhase="outside",traceStarted=0;
 const timer=()=>performance.now();
 function mark(name){if(!traceRow)return;const t=timer();traceRow.phases[tracePhase]=(traceRow.phases[tracePhase]??0)+(t-traceStarted);tracePhase=name;traceStarted=t;}
 for(const key of ["getError","isContextLost","texSubImage2D","drawArrays","drawArraysInstanced","bufferData","bufferSubData","bindFramebuffer"]){
  const method=gl[key].bind(gl);gl[key]=(...args)=>{if(!traceRow)return method(...args);const began=timer();try{return method(...args);}finally{
   const row=traceRow.calls[tracePhase]??={};const stat=row[key]??={n:0,ms:0};stat.n++;stat.ms+=timer()-began;
  }};
 }
''')
def replace(old,new):
 global s
 assert s.count(old)==1,(old,s.count(old))
 s=s.replace(old,new)
replace('let genDraw=null,genAccepted=false;try{','let genDraw=null,genAccepted=false;traceRow={phases:{},calls:{}};tracePhase="plan";traceStarted=timer();const traceFrameStart=traceStarted;try{')
replace('   if(targetOwner&&!targetOwner.prepare(targetGroups','   mark("targets");if(targetOwner&&!targetOwner.prepare(targetGroups')
replace('   if(actorTransaction){try{if(!actorTransaction.prepare(targetGroups','   mark("actors");if(actorTransaction){try{if(!actorTransaction.prepare(targetGroups')
replace('   if(projectedOwner&&!projectedOwner.prepare(projectedGroups','   mark("projected");if(projectedOwner&&!projectedOwner.prepare(projectedGroups')
replace('    if(portalOwner){try{if(!portalOwner.prepare(portalOpeningFrame))','    mark("portal");if(portalOwner){try{if(!portalOwner.prepare(portalOpeningFrame))')
replace('   if(printerOwner){try{if(!printerOwner.prepare(printerGroups[0],projection))','   mark("printer");if(printerOwner){try{if(!printerOwner.prepare(printerGroups[0],projection))')
replace('   if(catDreamOwner){try{if(!catDreamOwner.prepare(catDreamGroups[0],projection))','   mark("catDream");if(catDreamOwner){try{if(!catDreamOwner.prepare(catDreamGroups[0],projection))')
replace('   if(shadowOwner&&!shadowOwner.prepare(shadowGroups','   mark("shadows");if(shadowOwner&&!shadowOwner.prepare(shadowGroups')
replace('   const renderCommands=puppyOwner?commands.map','   mark("main");const renderCommands=puppyOwner?commands.map')
replace('    if(packedSkyEnabled)packedSkyOwner.finish();','    mark("finalize");if(packedSkyEnabled)packedSkyOwner.finish();')
replace('frames++;lastCommands=result.count+','traceRow.accepted=true;frames++;lastCommands=result.count+')
replace('}finally{portalBoundary=null;packedSkyOwner?.abort();if(responsiveAtlasOwner&&!genAccepted)responsiveAtlasOwner.failedDraw();}','}finally{portalBoundary=null;packedSkyOwner?.abort();if(responsiveAtlasOwner&&!genAccepted)responsiveAtlasOwner.failedDraw();mark("end");traceRow.total=timer()-traceFrameStart;const a=window.__g8RenderTrace??=[];if(a.length===512)a.shift();a.push(traceRow);traceRow=null;tracePhase="outside";}')
p.write_text(s)

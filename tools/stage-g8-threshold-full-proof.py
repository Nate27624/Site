"""Test-only context readback; exact source and runtime input paths remain intact."""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''
  window.__thresholdWitness={portal:frame.portalOpening,revision:frame.revision,t:frame.t,player:frame.rooms["player-room"].state.avatarPresented??null,beam:frame.rooms["star-beam"]?.state??null,dish:frame.rooms["satellite-dish"]?.state??null,vault:frame.rooms["wall-vault"]?.state??null};
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Idle actual threshold reference");
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
   const portal={...frame.portalOpening};delete portal.threshold;const f=new TextEncoder().encode(JSON.stringify({...frame,portalOpening:portal})),c=new TextEncoder().encode(JSON.stringify(out.commands));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection};
   Promise.all([sha(f),sha(c),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
old='if(acted&&arm.hit.owner==="portal-opening")portalOpeningActions++;'
assert s.count(old)==1
s=s.replace(old,'if(acted&&arm.hit.owner==="portal-opening"){portalOpeningActions++;(window.__thresholdAccepts??=[]).push({t:c.t,wall:c.portalWall,revision:c.revision});}')
p.write_text(s)
p=P("labs/world/gpu-packed-backend.js");s=p.read_text()
if "thresholdPrepared&&thresholdBoundary.includes(c)" in s:
 P("labs/world/native-portal-threshold-full-proof.js").write_text((P(__file__).resolve().parent.parent/"labs/world/native-portal-threshold-full-proof.js").read_text())
 s='import {proveThresholdContext} from "./native-portal-threshold-full-proof.js";\n'+s
 old='const packedSkyEnabled=privatePackedSkySource!==null;'
 assert s.count(old)==1
 s=s.replace(old,old+'const __thresholdSupport=privateResponsiveProjection?.map?.alphaSupport["house-3"];')
 old='let pending=[],runs=0;'
 assert s.count(old)==1
 s=s.replace(old,old+'let __thresholdBefore=null,__thresholdRequest=null;')
 old='flush();const cuts=rects.flatMap(r=>splitThresholdScissors(r,thresholdPrepared.pieces.map(p=>p.clip)));'
 assert s.count(old)==1
 s=s.replace(old,'''flush();
    if(c===thresholdBoundary[0]&&globalThis.__thresholdProbeRequest?.min<=thresholdPrepared.index&&globalThis.__thresholdProbeRequest?.avoid!==thresholdPrepared.index&&window.__thresholdProbeResult?.nonce!==globalThis.__thresholdProbeRequest?.nonce){__thresholdRequest=globalThis.__thresholdProbeRequest;restoreMain();__thresholdBefore=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,__thresholdBefore);}
    const cuts=rects.flatMap(r=>splitThresholdScissors(r,thresholdPrepared.pieces.map(p=>p.clip)));''')
 old='calls+=count;runs+=count;thresholdSamples++;}'
 assert s.count(old)==1
 s=s.replace(old,'''calls+=count;runs+=count;thresholdSamples++;
     if(__thresholdBefore){const post=new Uint8Array(__thresholdBefore.length);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,post);const q=proveThresholdContext(gl,canvas.width,canvas.height,projection,thresholdPrepared.mode,thresholdPrepared.index,thresholdPrepared.pieces.map(p=>p.clip),window.__thresholdProofOriginal,privateThresholdCelImages,__thresholdSupport,__thresholdBefore,post,()=>drawFlat(thresholdBoundary,projection,[[0,0,canvas.width,canvas.height]],canvas.width,canvas.height,false));window.__thresholdProbeResult={nonce:__thresholdRequest.nonce,...q,beam:commands.find(c=>c.key==="star-beam")?.state??null};restoreMain();}
    }''')
 p.write_text(s)
e=P("labs/world/native-packed-sky-regression-normal-entry.js").read_text()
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
old=' runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__coalesceProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
e=e.replace("await runtime.start();","await runtime.start();window.__shoreDebug=()=>runtime.snapshot();")
if "privatePortalThreshold:true" in e:
 e=e.replace("referenceBytes=new Uint8Array(b);",'window.__thresholdProofOriginal=await createImageBitmap(new Blob([await verified(by("test/beam-variant/house-3.webp"),"e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed",lifetime.signal)],{type:"image/webp"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});referenceBytes=new Uint8Array(b);')
P("labs/world/.g7-coalesce-actual.js").write_text(e)

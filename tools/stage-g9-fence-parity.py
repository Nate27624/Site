"""Test-only trusted portal passage witness; not a deployable product."""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old="portalWall:now()/1000"
assert s.count(old)==1
s=s.replace(old,"portalWall:(globalThis.__portalTestWall??now()/1000)")
needle="revision++;const c=clock(),view=currentView()"
assert s.count(needle)==1
s=s.replace(needle,"revision++;if(globalThis.__coalesceProofMode===true&&revision===30)window.__holdProofClock=true;const c=clock(),view=currentView()")
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,'const __portalDrawStart=globalThis.__portalPerfMode?performance.now():0;'+old+'''
  if(globalThis.__portalPerfMode){const rows=globalThis.__portalPerfRows??=[];if(rows.length<4000)rows.push({ms:performance.now()-__portalDrawStart,at:performance.now(),wall:frame.portalOpening?.wall??null,activations:frame.portalOpening?.activations??0,flight:!!frame.portalOpening?.flight,passage:!!frame.portalOpening?.passage});}
  window.__roofWitness=frame.rooms["observatory-roof-motion"]?.state??null;window.__westWitness=frame.rooms["west-isle"]?.state??null;window.__keyboardWitness={media:frame.rooms["lounge-media"]?.state??null,wii:frame.rooms["player-room"].state.wii??null};window.__projectorWitness=frame.rooms["star-projector"]?.state??null;window.__beamWitness=frame.rooms["star-beam"]?.state??null;window.__dishWitness=frame.rooms["satellite-dish"]?.state??null;window.__vaultWitness=frame.rooms["wall-vault"]?.state??null;window.__tableWitness=frame.rooms["player-room"].state.tableLight;window.__sipWitness=frame.rooms["player-room"].state.sipPose;
  const ws=frame.rooms["workshop-display-scope"]?.state;
  if(ws)window.__workshopWitness=ws;
  if(frame.rooms["study-books"])window.__studyWitness=frame.rooms["study-books"].state;
  window.__shoreWitness=frame.rooms.pond?.state?.animals??null;
  window.__libraryWitness=frame.rooms.library.state;
  window.__speakerWitness=frame.rooms["lounge-media"].state;
  if(frame.rooms["server-rack"])window.__rackWitness=frame.rooms["server-rack"].state;
  if(frame.rooms["printer-room"])window.__printerWitness=frame.rooms["printer-room"].state;
  const pet=frame.rooms["player-room"].state;window.__dreamWitness={petting:pet.petPose?.kind==="petting",still:pet.reduced,revision:frame.revision};
  window.__full64Frame={submission:(window.__full64Frame?.submission??0)+1,revision:frame.revision,viewport:[document.querySelector("canvas").width,document.querySelector("canvas").height],projection:view.projection,css:[innerWidth,innerHeight],time:performance.now()};
  const player=frame.rooms["player-room"].state;
  window.__passageWitness={portal:frame.portalOpening,player:{visiblePlayer:player.visiblePlayer,riders:player.riders,avatarPresented:player.avatarPresented,portalFlight:player.portalFlight??null},flightCommands:out.commands.filter(c=>c.portalFlight===true),revision:frame.revision};
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled visual proof readback");
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
   const portal={...frame.portalOpening};
   require(!portal.passage&&!portal.flight&&(!portal.passageStarts||portal.passageStarts===0),"Controlled receipt portal must be inactive");
   delete portal.passage;delete portal.flight;delete portal.passageStarts;
   const rooms=Object.fromEntries(Object.entries(frame.rooms).filter(([k])=>k!=="garden-glass"));const normalized={...frame,portalOpening:portal,rooms};
   const state={revision:frame.revision,t:frame.t,reduced:frame.reduced,portalOpening:portal,rooms:Object.fromEntries(Object.entries(rooms).map(([k,r])=>[k,r.state]))};
   const f=new TextEncoder().encode(JSON.stringify(normalized)),commands=new TextEncoder().encode(JSON.stringify(out.commands)),states=new TextEncoder().encode(JSON.stringify(state));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection,css:[innerWidth,innerHeight],stateJSON:JSON.stringify(state)};
   window.__pixelStop=true;
   Promise.all([sha(f),sha(commands),sha(rgba),sha(states)]).then(([frameSHA,commandSHA,pixelSHA,stateSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA,stateSHA};});
  }
''')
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
old='runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__coalesceProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{if(!window.__pixelStop){if(!window.__holdProofClock)fixedTs+=50;cb(fixedTs);}}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 window.__ownerBuild={commit:BUILD_COMMIT,tree:BUILD_TREE};window.__full64ProofSeal={buildCommit:BUILD_COMMIT,buildTree:BUILD_TREE};window.__hostDiagnostic=()=>hostPort.privateHostSnapshot();
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
e=e.replace("await runtime.start();","await runtime.start();window.__shoreDebug=()=>runtime.snapshot();window.__ownerRuntimeSnapshot=()=>runtime.snapshot();")
P("labs/world/.g7-coalesce-actual.js").write_text(e)

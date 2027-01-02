"""Build a loopback-only proof fixture from the exact G7 baseline or candidate.
Controlled clock is enabled only for same-final-revision raw pixel/command
comparison. The normal actual interaction/CPU run uses the real browser clock.
"""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''
  if(frame.rooms['server-rack'])window.__rackWitness=frame.rooms['server-rack'].state;
  if(frame.rooms['printer-room'])window.__printerWitness=frame.rooms['printer-room'].state;
  const pet=frame.rooms['player-room'].state;window.__dreamWitness={petting:pet.petPose?.kind==='petting',still:pet.reduced,revision:frame.revision};
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled visual proof readback");
   const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
   const [sx,sy,ox,oy]=view.projection,box=[396.578125+36*107.5/185,172.5+44*174.234375/300,111*107.5/185,239*174.234375/300],l=Math.floor(ox+sx*box[0])-3,r=Math.ceil(ox+sx*(box[0]+box[2]))+3,t=Math.floor(oy+sy*box[1])-3,b=Math.ceil(oy+sy*(box[1]+box[3]))+3,w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const frozen=new TextEncoder().encode(JSON.stringify(frame)),commandBytes=new TextEncoder().encode(JSON.stringify(out.commands));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],frameChars:frozen.length,commandChars:commandBytes.length,cropBase64:encode(crop),cropRect:[l,t,r,b],frameJSON:new TextDecoder().decode(frozen),commandJSON:new TextDecoder().decode(commandBytes)};
   Promise.all([sha(frozen),sha(commandBytes),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
p.write_text(s)
p=P("labs/world/native-portal-opening-owner.js");s=p.read_text();old="residentOwner.draw(p.t,p.pull);painted=p.paintSerial;residentDraws++";assert s.count(old)==1
p.write_text(s.replace(old,"const started=performance.now();if(window.__portalFailNext===true){window.__portalFailNext=false;gl.enable(0xffffffff);}residentOwner.draw(p.t,p.pull);(window.__portalDrawTimes??=[]).push(performance.now()-started);painted=p.paintSerial;residentDraws++"))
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
assert e.count(old)==1;e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__coalesceProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>Number(globalThis.__portalProofStart??10000)+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g7-coalesce-actual.js").write_text(e)

p=P("labs/world/gpu-packed-backend.js");s=p.read_text()
def replace(old,new):
 global s
 assert s.count(old)==1,(old,s.count(old))
 s=s.replace(old,new)
replace('let genDraw=null,genAccepted=false;try{','let genDraw=null,genAccepted=false;const prepass={};function timed(k,fn){const t=performance.now();try{return fn()}finally{prepass[k]=performance.now()-t;}}try{')
replace('actorTransaction.prepare(targetGroups,crtGroups[0],typedGroups,projection,puppyGroups,avatarGroup)','timed("actor",()=>actorTransaction.prepare(targetGroups,crtGroups[0],typedGroups,projection,puppyGroups,avatarGroup))')
replace('portalOwner.prepare(portalOpeningFrame)','timed("portal",()=>portalOwner.prepare(portalOpeningFrame))')
replace('printerOwner.prepare(printerGroups[0],projection)','timed("printer",()=>printerOwner.prepare(printerGroups[0],projection))')
replace('catDreamOwner.prepare(catDreamGroups[0],projection)','timed("catDream",()=>catDreamOwner.prepare(catDreamGroups[0],projection))')
replace('shadowOwner.prepare(shadowGroups,projection,{renderBody:(c,p,w,h)=>drawFlat([c],p,[[0,0,w,h]],w,h,false),restoreParent:restoreMain})','timed("shadow",()=>shadowOwner.prepare(shadowGroups,projection,{renderBody:(c,p,w,h)=>drawFlat([c],p,[[0,0,w,h]],w,h,false),restoreParent:restoreMain}))')
replace('const result=renderCommands.some(c=>c.kind==="avatar-depth")?renderDepth(renderCommands,projection,rects):{count:renderCommands.length,runs:drawMainFlat(renderCommands,projection,rects,true)};','const result=timed("main",()=>renderCommands.some(c=>c.kind==="avatar-depth")?renderDepth(renderCommands,projection,rects):{count:renderCommands.length,runs:drawMainFlat(renderCommands,projection,rects,true)});')
replace('frames++;lastCommands=result.count+','frames++;window.__lastAcceptedBackend=frames;const samples=window.__prepassTimes??=[];if(samples.length===512)samples.shift();samples.push(prepass);lastCommands=result.count+')
p.write_text(s)

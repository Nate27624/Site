"""Test-only loopback qualification preserving actual selected source and runtime."""
from pathlib import Path as P
runtime=P("labs/world/native-world-runtime.js");s=runtime.read_text()
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  window.__dialWitness=frame.rooms["star-dial"]?.state??null;
  if(window.__dialProbeResult?.state?.time===frame.t)window.__dialProbeResult={...window.__dialProbeResult,gear:frame.rooms["lab-gear"]?.state??null,cabinet:frame.rooms["cabinet-drawers"]?.state??null,ivy:frame.rooms["lab-ivy"]?.state??null,sakura:frame.rooms["sakura-isle"]?.state??null};
  if(globalThis.__dialControlled===true&&frame.revision===30&&!window.__dialIdleReceipt){
   const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);require(gl.getError()===gl.NO_ERROR,"Dial actual idle source read");
   const [sx,sy,ox,oy]=view.projection,W=canvas.width,H=canvas.height,l=Math.max(0,Math.floor(632*sx+ox)-4),t=Math.max(0,Math.floor(253*sy+oy)-4),r=Math.min(W,Math.ceil(873*sx+ox)+4),b=Math.min(H,Math.ceil(369*sy+oy)+4);
   const crop=new Uint8Array((r-l)*(b-t)*4);for(let y=t;y<b;y++){const i=((H-1-y)*W+l)*4;crop.set(raw.subarray(i,i+(r-l)*4),(y-t)*(r-l)*4);raw.fill(0,i,i+(r-l)*4);}
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
   const rooms={...frame.rooms};delete rooms["star-dial"];const f=new TextEncoder().encode(JSON.stringify({...frame,rooms})),c=new TextEncoder().encode(JSON.stringify(out.commands.filter(x=>x.kind!=="native-original-star-dial")));
   window.__dialIdleReceipt={pending:true,revision:frame.revision,view:[W,H],projection:view.projection,rect:[l,t,r,b]};
   Promise.all([sha(f),sha(c),sha(raw),sha(crop)]).then(([frameSHA,commandSHA,outsideSHA,cropSHA])=>window.__dialIdleReceipt={...window.__dialIdleReceipt,pending:false,frameSHA,commandSHA,outsideSHA,cropSHA});
  }
''')
s=s.replace(needle,needle+'''
  const room=frame.rooms["star-projector"],table=room?.state??null;const beam=frame.rooms["star-beam"]?.state??null;
  window.__projectorWitness=table;window.__beamWitness=beam;window.__coffeeWitness=frame.rooms["player-room"].state.tableLight;window.__studyWitness=frame.rooms["study-books"].state;window.__workshopWitness=frame.rooms["workshop-display-scope"].state;window.__rackWitness=frame.rooms["server-rack"].state;window.__gearWitness=frame.rooms["lab-gear"]?.state??null;window.__cabinetWitness=frame.rooms["cabinet-drawers"]?.state??null;
  const lightRows=room?Object.values(room.slots).flatMap(s=>s.commands):[];
  const lightSet=new Set(lightRows);
  const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),[sx,sy,ox,oy]=view.projection;
  // Authored dirty rect mapped from the exact native table light canvas.
  const box=[(796+258)/1.5-28,(226+205)/1.5-53,143/1.5,119/1.5],l=Math.floor(ox+sx*box[0])-4,r=Math.ceil(ox+sx*(box[0]+box[2]))+4,t=Math.floor(oy+sy*box[1])-4,b=Math.ceil(oy+sy*(box[1]+box[3]))+4,w=r-l,h=b-t;
  const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
  const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
  function readFull(){const raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);require(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual GPU proof readback");return raw;}
  function crop(raw,erase=false){const result=new Uint8Array(w*h*4);require(l>=0&&t>=0&&r<=canvas.width&&b<=canvas.height,"table-light crop within actual viewport");for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;result.set(raw.subarray(i,i+w*4),(y-t)*w*4);if(erase)raw.fill(0,i,i+w*4);}return result;}
  const rest=out.commands.filter(c=>!lightSet.has(c));
  const request=window.__tableProbeRequest;
  if(table&&request&&((request==="idle"&&!table.reduced&&table.age>=3.6)||(request==="active"&&!table.reduced&&table.pose.age>=.2&&table.pose.age<2.6)||(request==="reduced"&&table.reduced))){
   window.__tableProbeRequest=null;
   require(rest.length+lightRows.length===out.commands.length,"exact light command identity");
   const raw=readFull(),candidate=crop(raw,true);
   window.__projectorNoOverlay=true;try{require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame no-projector comparator");}finally{window.__projectorNoOverlay=false;}
   const rawNo=readFull(),background=crop(rawNo,true);
   const oracle=new OffscreenCanvas(w,h),g=oracle.getContext("2d",{alpha:false});g.putImageData(new ImageData(new Uint8ClampedArray(background),w,h),0,0);
   g.setTransform(sx,0,0,sy,ox-l,oy-t);
   const baseSource=new OffscreenCanvas(...PROJECTOR_BASE_SIZE),glassSource=new OffscreenCanvas(...PROJECTOR_GLASS_SIZE);
   paintProjectorBase(baseSource.getContext("2d"),table.alpha,[0,0]);paintProjectorGlass(glassSource.getContext("2d"),window.__projectorChart,table.pose.t,table.pose.age,[0,0]);
   g.drawImage(baseSource,...PROJECTOR_BASE_BOX);g.drawImage(glassSource,...PROJECTOR_GLASS_BOX);
   const legacyReference=g.getImageData(0,0,w,h).data;
   window.__projectorSourceReference=true;try{require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"independent original projector painter order");}finally{window.__projectorSourceReference=false;}
   const referenceFull=readFull(),reference=crop(referenceFull,true);
   require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"exact same-frame original source restoration");
   const restoredFull=readFull(),restoredCrop=crop(restoredFull,true);
   let outside=0,replay=0,referenceOutside=0;for(let i=0;i<raw.length;i++){if(raw[i]!==rawNo[i])outside++;if(raw[i]!==restoredFull[i])replay++;if(raw[i]!==referenceFull[i])referenceOutside++;}
   for(let i=0;i<candidate.length;i++)if(candidate[i]!==restoredCrop[i])replay++;
   window.__tableProbeReceipt={label:request,state:table,beam,rect:[l,t,r,b],outside,replay,referenceOutside,candidate:encode(candidate),background:encode(background),reference:encode(reference),legacyReference:encode(legacyReference)};
  }
''')
s='import {paintProjectorBase,paintProjectorGlass,PROJECTOR_BASE_SIZE,PROJECTOR_GLASS_SIZE,PROJECTOR_BASE_BOX,PROJECTOR_GLASS_BOX} from "../../src/rooms/observatory/projector-motion.js";\n'+s
runtime.write_text(s)
p=P("labs/world/gpu-packed-backend.js");s=p.read_text()
if "dialOwner.sample(c,canvas.width,canvas.height)" in s:
 P("labs/world/native-star-dial-context-proof.js").write_text((P(__file__).resolve().parent.parent/"labs/world/native-star-dial-context-proof.js").read_text())
 s='import {proveActualDial} from "./native-star-dial-context-proof.js";\n'+s
 old='else if(c.kind===DIAL_CAP)dialOwner.sample(c,canvas.width,canvas.height);'
 assert s.count(old)==1
 s=s.replace(old,'''else if(c.kind===DIAL_CAP){
    const request=window.__dialProbeRequest,doProbe=request&&request!==window.__dialProbeResult?.nonce;
    let before=null;if(doProbe){before=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,before);}
    dialOwner.sample(c,canvas.width,canvas.height);
    if(before){const after=new Uint8Array(before.length);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,after);window.__dialProbeResult={nonce:request,...proveActualDial(gl,canvas.width,canvas.height,projection,c.state.t,before,after,window.__dialProofArt),state:c.state,gear:commands.find(x=>x.kind==="native-original-lab-gear-cels")?.state??null,cabinet:commands.find(x=>x.kind==="native-original-cabinet-drawers")?.state??null};restoreMain();}
   }''')
 p.write_text(s)
P("labs/world/native-star-projector-ordered-proof.js").write_text((P(__file__).resolve().parent.parent/"labs/world/native-star-projector-ordered-proof.js").read_text())
q=P("labs/world/gpu-packed-backend.js");ss='import {drawOriginalProjectorPlane} from "./native-star-projector-ordered-proof.js";\n'+q.read_text();old="else if(c.kind===PROJECTOR_CAP)projectorOwner.sample(c,canvas.width,canvas.height);";assert ss.count(old)==1;ss=ss.replace(old,"else if(c.kind===PROJECTOR_CAP){if(globalThis.__projectorSourceReference===true)drawOriginalProjectorPlane(gl,c,projection,canvas.width,canvas.height,window.__projectorChart);else if(globalThis.__projectorNoOverlay!==true)projectorOwner.sample(c,canvas.width,canvas.height);}");q.write_text(ss)
e=P("labs/world/native-packed-sky-regression-normal-entry.js").read_text();a=e.index("function identity(){");b=e.index("function terminal(e)",a)
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback correctness only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Explicit software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
old=' entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,'
assert e.count(old)==1
e=e.replace(old,''' let fixedTs=0;
 const controlled=globalThis.__dialControlled===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 if("starDialMotion" in map){const art=new Image();art.src=by("test/dial-proof-accent.webp");await art.decode();need(art.naturalWidth===1670&&art.naturalHeight===942,"Exact original literal reference art");window.__dialProofArt=art;}
 window.__projectorChart=projectorChart;
 entryBoot?.mark("assembly-complete");runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g8-dial-actual.js").write_text(e)

# Additional original roof source-only actual witness; prior dial/projector
# proof hooks retained for concurrent regression checks.
P("labs/world/native-roof-context-proof.js").write_text((P(__file__).resolve().parent.parent/"labs/world/native-roof-context-proof.js").read_text())
q=P("labs/world/native-world-runtime.js");s='import {compareRoofFrames} from "./native-roof-context-proof.js";\n'+q.read_text()
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  const roof=frame.rooms["observatory-roof-motion"]?.state??null;window.__roofWitness=roof;window.__ivyWitness=frame.rooms["lab-ivy"]?.state??null;window.__sakuraWitness=frame.rooms["sakura-isle"]?.state??null;
  if(roof&&window.__roofProbeRequest&&window.__roofProbeRequest!==window.__roofProbeResult?.nonce){
   const nonce=window.__roofProbeRequest;window.__roofProbeRequest=null;const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),args=[out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[])];
   const read=()=>{const a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);require(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual roof proof readback");return a;};
   const actual=read();
   window.__roofSourceReference=true;try{require(backend.draw(...args)===true,"Actual original ordered roof source reference");}finally{window.__roofSourceReference=false;}
   const reference=read();
   window.__roofNoOverlay=true;try{require(backend.draw(...args)===true,"Same actual source frame without roof motion");}finally{window.__roofNoOverlay=false;}
   const normal=read();
   require(backend.draw(...args)===true,"Exact same-frame roof restore");
   const replay=read();
   const result=compareRoofFrames(actual,reference,normal,replay,canvas.width,canvas.height,view.projection,window.__roofProof);
   window.__roofProbeResult={nonce,state:roof,...result,beam:frame.rooms["star-beam"]?.state??null,projector:frame.rooms["star-projector"]?.state??null,dial:frame.rooms["star-dial"]?.state??null,gear:frame.rooms["lab-gear"]?.state??null,cabinet:frame.rooms["cabinet-drawers"]?.state??null,ivy:frame.rooms["lab-ivy"]?.state??null,sakura:frame.rooms["sakura-isle"]?.state??null};
  }
''');q.write_text(s)
q=P("labs/world/gpu-packed-backend.js");s=q.read_text()
if "privateRoofAtlas" in s:
 s='import {drawRoofReference} from "./native-roof-context-proof.js";\n'+s
 old='if(c.kind===ROOF_CAP){if(c!==roofActive)throw Error("Exact original roof current source");continue;}';assert s.count(old)==1;s=s.replace(old,'if(c.kind===ROOF_CAP){if(globalThis.__roofNoOverlay!==true&&c!==roofActive)throw Error("Exact original roof current source");continue;}')
 old='roofActive=roofGroups[0]??null;';assert s.count(old)==1;s=s.replace(old,'roofActive=globalThis.__roofNoOverlay===true?null:(roofGroups[0]??null);')
 old='roofOwner.sample(roofActive,projectRoof(projection),canvas.width,canvas.height);';assert s.count(old)==1;s=s.replace(old,'if(globalThis.__roofSourceReference===true)drawRoofReference(gl,roofActive.state,projection,canvas.width,canvas.height,window.__roofProof);else roofOwner.sample(roofActive,projectRoof(projection),canvas.width,canvas.height);')
 q.write_text(s)
q=P("labs/world/.g8-dial-actual.js");s=q.read_text();old=' window.__projectorChart=projectorChart;';assert s.count(old)==1;s=s.replace(old,' if("observatoryRoofMotion" in map)window.__roofProof=await loadRoofProof(by("test/roof-proof/"));\n'+old);s='import {loadRoofProof} from "./native-roof-context-proof.js";\n'+s;q.write_text(s)

# Exact active dome reference and same-frame ambient/replay witnesses, proof only.
q=P("labs/world/native-world-runtime.js");s='import {compareRibFrames} from "./native-dome-rib-reference-proof.js";\n'+q.read_text()
needle='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(needle)==1
s=s.replace(needle,needle+'''
  if(globalThis.__dialControlled===true&&frame.revision===30&&!window.__ribIdleReceipt){
   const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);require(gl.getError()===gl.NO_ERROR,"Exact whole ambient source readback");
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join(""),f=new TextEncoder().encode(JSON.stringify(frame)),cmd=new TextEncoder().encode(JSON.stringify(out.commands));
   window.__ribIdleReceipt={pending:true,rev:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection};
   Promise.all([sha(rgba),sha(f),sha(cmd)]).then(([pixelSHA,frameSHA,commandSHA])=>window.__ribIdleReceipt={...window.__ribIdleReceipt,pending:false,pixelSHA,frameSHA,commandSHA});
  }
  const rib=frame.rooms["observatory-roof-motion"]?.state;
  if(rib?.active&&window.__ribProbeRequest!=null){
   const nonce=window.__ribProbeRequest;window.__ribProbeRequest=null;const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),args=[out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[])];
   const read=()=>{const a=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,a);require(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"Actual active dome source proof");return a;};
   const actual=read();
   window.__ribReference=true;try{require(backend.draw(...args)===true,"Actual literal independent active dome reference");}finally{window.__ribReference=false;}
   const reference=read();window.__ribNoActive=true;try{require(backend.draw(...args)===true,"Exact same-frame dormant roof reference");}finally{window.__ribNoActive=false;}
   const idle=read();require(backend.draw(...args)===true,"Exact active replay");const replay=read();
   window.__ribProbeResult={nonce,state:rib,...compareRibFrames(actual,reference,idle,replay,canvas.width,canvas.height,view.projection,window.__ribPack),projector:frame.rooms["star-projector"]?.state,beam:frame.rooms["star-beam"]?.state,glass:frame.rooms["garden-glass"]?.state};
  }
''');q.write_text(s)
P("labs/world/native-dome-rib-reference-proof.js").write_text((P(__file__).resolve().parent.parent/"labs/world/native-dome-rib-reference-proof.js").read_text())
if P("labs/world/native-dome-rib-active.js").exists():
 q=P("labs/world/native-observatory-roof-motion.js");s='import {drawOriginalRibReference} from "./native-dome-rib-reference-proof.js";\n'+q.read_text()
 old='if(c.state.active){';assert s.count(old)==1;s=s.replace(old,'if(c.state.active&&globalThis.__ribNoActive!==true){')
 old='ribOwner.sample(c,box,w,h);';assert s.count(old)==1;s=s.replace(old,'if(globalThis.__ribReference===true)drawOriginalRibReference(gl,c.state,box,w,h,VERT,FRAG,vao,tex,ribPack,window.__ribProof);else ribOwner.sample(c,box,w,h);')
 old='}else{ribOwner?.park();ambientSample(c,box,w,h);}';assert s.count(old)==1;s=s.replace(old,'}else{if(!c.state.active)ribOwner?.park();ambientSample(c,box,w,h);}')
 q.write_text(s)
 q=P("labs/world/.g8-dial-actual.js");s='import {loadRibReference} from "./native-dome-rib-reference-proof.js";\n'+q.read_text();old=' window.__projectorChart=projectorChart;';assert s.count(old)==1
 q.write_text(s.replace(old,' window.__ribPack=ribPack;window.__ribProof=await loadRibReference(by("test/rib-proof/"));\n'+old))

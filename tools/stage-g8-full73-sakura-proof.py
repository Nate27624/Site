"""Test-only actual loopback source witness, exact full61 and table-light candidate."""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''
  const room=frame.rooms["sakura-isle"],table=room?.state??null;const beam=frame.rooms["star-beam"]?.state??null;
  window.__sakuraWitness=table;window.__beamWitness=beam;window.__cityWitness=frame.rooms["exterior-orrery"]?.state;window.__projectorWitness=frame.rooms["star-projector"]?.state;window.__dialWitness=frame.rooms["star-dial"]?.state;window.__gearWitness=frame.rooms["lab-gear"]?.state;window.__cabinetWitness=frame.rooms["cabinet-drawers"]?.state;window.__coffeeWitness=frame.rooms["player-room"].state.tableLight;window.__studyWitness=frame.rooms["study-books"].state;window.__workshopWitness=frame.rooms["workshop-display-scope"].state;window.__rackWitness=frame.rooms["server-rack"].state;
  const lightRows=room?Object.values(room.slots).flatMap(s=>s.commands):[];
  const lightSet=new Set(lightRows);
  const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),[sx,sy,ox,oy]=view.projection;
  // Authored dirty rect mapped from the exact native table light canvas.
  const box=[(1821+61)/1.5-28,(919+22)/1.5-53,161/1.5,222/1.5],l=Math.floor(ox+sx*box[0])-4,r=Math.ceil(ox+sx*(box[0]+box[2]))+4,t=Math.floor(oy+sy*box[1])-4,b=Math.ceil(oy+sy*(box[1]+box[3]))+4,w=r-l,h=b-t;
  const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
  const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
  function readFull(){const raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);require(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual GPU proof readback");return raw;}
  function crop(raw,erase=false){const result=new Uint8Array(w*h*4);require(l>=0&&t>=0&&r<=canvas.width&&b<=canvas.height,"table-light crop within actual viewport");for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;result.set(raw.subarray(i,i+w*4),(y-t)*w*4);if(erase)raw.fill(0,i,i+w*4);}return result;}
  const rest=out.commands.filter(c=>!lightSet.has(c));
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const raw=readFull(),patch=crop(raw,true),rooms={...frame.rooms};delete rooms["sakura-isle"];
   const frozen=new TextEncoder().encode(JSON.stringify({...frame,rooms})),commandBytes=new TextEncoder().encode(JSON.stringify(rest));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection,rect:[l,t,r,b],crop:encode(patch),frameJSON:new TextDecoder().decode(frozen),commandJSON:new TextDecoder().decode(commandBytes)};
   Promise.all([sha(frozen),sha(commandBytes),sha(raw)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
  const request=window.__tableProbeRequest;
  if(table&&request&&((request==="idle"&&!table.reduced&&table.age>=3.6)||(request==="active"&&!table.reduced&&table.pose.age>=.2&&table.pose.age<2.6)||(request==="reduced"&&table.reduced))){
   window.__tableProbeRequest=null;
   require(rest.length+lightRows.length===out.commands.length,"exact light command identity");
   const raw=readFull(),candidate=crop(raw,true);
   window.__sakuraNoOverlay=true;try{require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame no-projector comparator");}finally{window.__sakuraNoOverlay=false;}
   const rawNo=readFull(),background=crop(rawNo,true);
   const oracle=new OffscreenCanvas(w,h),g=oracle.getContext("2d",{alpha:false});g.putImageData(new ImageData(new Uint8ClampedArray(background),w,h),0,0);
   // Compose the island BEFORE the exact later base crop, not on top of it.
   const island=new OffscreenCanvas(w,h),ig=island.getContext("2d",{alpha:true});
   const flow=new OffscreenCanvas(20,87);paintSakuraFlow(flow.getContext("2d"),window.__sakuraSources[1],table.pose.t);
   ig.setTransform(sx,0,0,sy,ox-l,oy-t);ig.save();ig.beginPath();ig.rect(...SAKURA_BOX);ig.clip();
   ig.drawImage(window.__sakuraSources[0],...sakuraWorldTile("sakura-body",table.pose.drift));ig.drawImage(flow,...sakuraWorldTile("sakura-flow",table.pose.drift));ig.restore();
   const laterCanvas=new OffscreenCanvas(w,h),lg=laterCanvas.getContext("2d",{alpha:true});lg.setTransform(sx,0,0,sy,ox-l,oy-t);lg.drawImage(window.__sakuraLater,...box);
   const src=ig.getImageData(0,0,w,h).data,later=lg.getImageData(0,0,w,h).data,reference=new Uint8ClampedArray(background);let overlap=0;
   for(let i=0;i<reference.length;i+=4){const sa=src[i+3]/255,la=later[i+3]/255;if(sa&&la)overlap++;for(let k=0;k<3;k++)reference[i+k]=Math.round(background[i+k]*(1-sa)+later[i+k]*la*sa+src[i+k]*sa*(1-la));reference[i+3]=255;}
   require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"exact same-frame original source restoration");
   const restoredFull=readFull(),restoredCrop=crop(restoredFull,true);
   let outside=0,replay=0;for(let i=0;i<raw.length;i++){if(raw[i]!==rawNo[i])outside++;if(raw[i]!==restoredFull[i])replay++;}
   for(let i=0;i<candidate.length;i++)if(candidate[i]!==restoredCrop[i])replay++;
   window.__tableProbeReceipt={label:request,state:table,beam,gear:window.__gearWitness,cabinet:window.__cabinetWitness,dial:window.__dialWitness,overlap,rect:[l,t,r,b],outside,replay,candidate:encode(candidate),background:encode(background),reference:encode(reference)};
  }
''')
# Only test fixture gains source readback/imports; product never changes.
prefix=('import {paintSakuraFlow,sakuraWorldTile,SAKURA_BOX} from "../../src/rooms/exterior/sakura-isle-motion.js";\n' if P("labs/world/native-sakura-isle-room.js").exists() else 'const paintSakuraFlow=()=>{throw Error("No island source in baseline")};const sakuraWorldTile=paintSakuraFlow,SAKURA_BOX=[];\n')
p.write_text(prefix+s)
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
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
if P("labs/world/native-sakura-isle-room.js").exists():
 e=e.replace(" const assembly=extendNativeSakuraAssembly"," window.__sakuraSources=sakuraSources;window.__sakuraLater=await createImageBitmap(await (await fetch(by('test/sakura-proof-later.png'))).blob());\n const assembly=extendNativeSakuraAssembly")
 q=P("labs/world/gpu-packed-backend.js");ss=q.read_text();needle='else if(c.kind===SAKURA_CAP)sakuraOwner.sample(c,canvas.width,canvas.height);';assert ss.count(needle)==1;ss=ss.replace(needle,'else if(c.kind===SAKURA_CAP){if(globalThis.__sakuraNoOverlay!==true)sakuraOwner.sample(c,canvas.width,canvas.height);}')
 q.write_text(ss)
P("labs/world/.g7-coalesce-actual.js").write_text(e)

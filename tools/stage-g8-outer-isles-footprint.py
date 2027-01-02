"""Test-only actual loopback source witness, exact full61 and table-light candidate."""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''

  const ids=["west-isle","east-isle"],isles=Object.fromEntries(ids.map(id=>[id,frame.rooms[id]?.state??null]));
  window.__outerWitness=isles;window.__sakuraWitness=frame.rooms["sakura-isle"]?.state;window.__projectorWitness=frame.rooms["star-projector"]?.state;window.__beamWitness=frame.rooms["star-beam"]?.state;window.__dialWitness=frame.rooms["star-dial"]?.state;window.__gearWitness=frame.rooms["lab-gear"]?.state;window.__cabinetWitness=frame.rooms["cabinet-drawers"]?.state;window.__coffeeWitness=frame.rooms["player-room"].state.tableLight;window.__studyWitness=frame.rooms["study-books"].state;window.__workshopWitness=frame.rooms["workshop-display-scope"].state;window.__rackWitness=frame.rooms["server-rack"].state;
  const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),[sx,sy,ox,oy]=view.projection;
  const boxes={"west-isle":[0,72,95,170],"east-isle":[1263,158,79,119]};
  function rect(id){const [x,y,w,h]=boxes[id];return [Math.max(0,Math.floor(ox+sx*x)-4),Math.max(0,Math.floor(oy+sy*y)-4),Math.min(canvas.width,Math.ceil(ox+sx*(x+w))+4),Math.min(canvas.height,Math.ceil(oy+sy*(y+h))+4)];}
  const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
  const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
  function readFull(){const raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);require(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual GPU proof readback");return raw;}
  function crop(raw,region,erase=false){const [l,t,r,b]=region,w=r-l,h=b-t,result=new Uint8Array(w*h*4);require(l>=0&&t>=0&&r<=canvas.width&&b<=canvas.height&&w>0&&h>0,"outer island crop inside actual viewport");for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;result.set(raw.subarray(i,i+w*4),(y-t)*w*4);if(erase)raw.fill(0,i,i+w*4);}return result;}
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const raw=readFull(),crops=ids.map(id=>({id,rect:rect(id),crop:encode(crop(raw,rect(id),true))})),rooms={...frame.rooms};for(const id of ids)delete rooms[id];
   const frozen=new TextEncoder().encode(JSON.stringify({...frame,rooms})),commandBytes=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-outer-isles")));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection,crops,frameJSON:new TextDecoder().decode(frozen),commandJSON:new TextDecoder().decode(commandBytes)};
   Promise.all([sha(frozen),sha(commandBytes),sha(raw)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
  const req=window.__tableProbeRequest,table=req&&isles[req.id],request=req?.label;
  if(table&&request&&((request==="idle"&&!table.reduced&&table.age>=3.6)||(request==="active"&&!table.reduced&&table.pose.age>=.2&&table.pose.age<2.6)||(request==="reduced"&&table.reduced))){
   window.__tableProbeRequest=null;const id=req.id,idx=ids.indexOf(id),spec=OUTER_SPECS[id],region=rect(id),[l,t,r,b]=region,w=r-l,h=b-t;
   const raw=readFull(),candidate=crop(raw,region,true);
   window.__outerNoOverlay=id;try{require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame no-island comparator");}finally{window.__outerNoOverlay=null;}
   const rawNo=readFull(),background=crop(rawNo,region,true);
   const oracle=new OffscreenCanvas(w,h),g=oracle.getContext("2d",{alpha:false});g.putImageData(new ImageData(new Uint8ClampedArray(background),w,h),0,0);
   const flow=new OffscreenCanvas(spec.flowGrid[2],spec.flowGrid[3]);paintOuterFlow(flow.getContext("2d"),spec,window.__outerSources[idx*2+1],table.pose.t);
   // These original source hosts precede city and later plates. Prove source
   // supports independent from later content using a same-frame no-island
   // comparator; if later alpha overlaps it needs source ordering proof.
   g.setTransform(sx,0,0,sy,ox-l,oy-t);g.save();g.beginPath();g.rect(...spec.box);g.clip();g.drawImage(window.__outerSources[idx*2],...outerWorldTile(spec,"body",table.pose.drift));g.drawImage(flow,...outerWorldTile(spec,"flow",table.pose.drift));g.restore();const reference=g.getImageData(0,0,w,h).data;
   const alternatives={};for(const bias of [-1.5,-1.25,-1.125,-1,-.875,-.75,-.5])for(const footprint of [0,.25,.5]){window.__outerBias=bias;window.__outerFootprint=footprint;require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"calibration same frame");alternatives[bias+"/"+footprint]=encode(crop(readFull(),region));}window.__outerBias=0;window.__outerFootprint=0;
   require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"exact same-frame original source restoration");
   const restoredFull=readFull(),restoredCrop=crop(restoredFull,region,true);
   let outside=0,replay=0;for(let i=0;i<raw.length;i++){if(raw[i]!==rawNo[i])outside++;if(raw[i]!==restoredFull[i])replay++;}for(let i=0;i<candidate.length;i++)if(candidate[i]!==restoredCrop[i])replay++;
   window.__tableProbeReceipt={id,label:request,state:table,other:isles[ids[1-idx]],alternatives,sakura:window.__sakuraWitness,gear:window.__gearWitness,cabinet:window.__cabinetWitness,dial:window.__dialWitness,rect:region,outside,replay,candidate:encode(candidate),background:encode(background),reference:encode(reference)};
  }
''')
# Only test fixture gains source readback/imports; product never changes.
prefix=('import {OUTER_SPECS,paintOuterFlow,outerWorldTile} from "../../src/rooms/exterior/outer-isles-motion.js";\n' if P("labs/world/native-original-outer-isles.js").exists() else 'const OUTER_SPECS={},paintOuterFlow=()=>{throw Error("No outer source baseline")},outerWorldTile=paintOuterFlow;\n')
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
if P("labs/world/native-original-outer-isles.js").exists():
 e=e.replace(" const assembly=extendNativeOuterAssembly"," window.__outerSources=outerSources;\n const assembly=extendNativeOuterAssembly")
 q=P("labs/world/gpu-packed-backend.js");ss=q.read_text();needle='else if(c.kind===OUTER_CAP)outerIslesOwner.sample(c,canvas.width,canvas.height);';assert ss.count(needle)==1;ss=ss.replace(needle,'else if(c.kind===OUTER_CAP){if(!globalThis.__outerNoOverlay||!c.key.startsWith(globalThis.__outerNoOverlay+"-"))outerIslesOwner.sample(c,canvas.width,canvas.height);}')
 q.write_text(ss)
 q=P("labs/world/native-original-outer-isles.js");src=q.read_text();src=src.replace("uniform sampler2D uTexture;in vec2 uv;","uniform sampler2D uTexture;uniform float uBias,uFootprint;in vec2 uv;").replace("color=texture(uTexture,uv);","if(uFootprint>0.){vec2 dx=dFdx(uv)*uFootprint,dy=dFdy(uv)*uFootprint;color=(texture(uTexture,uv+dx+dy)+texture(uTexture,uv-dx+dy)+texture(uTexture,uv+dx-dy)+texture(uTexture,uv-dx-dy))*.25;}else color=texture(uTexture,uv,uBias);").replace('["uRect","uUV","uSize","uTexture"]','["uRect","uUV","uSize","uTexture","uBias","uFootprint"]').replace("gl.uniform1i(loc.uTexture,0);","gl.uniform1i(loc.uTexture,0);gl.uniform1f(loc.uBias,c.key.endsWith(\"-body\")?(globalThis.__outerBias??0):0);gl.uniform1f(loc.uFootprint,c.key.endsWith(\"-flow\")?(globalThis.__outerFootprint??0):0);");q.write_text(src)
P("labs/world/.g7-coalesce-actual.js").write_text(e)

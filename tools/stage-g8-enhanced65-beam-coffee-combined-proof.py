"""Test-only actual loopback source witness, exact full61 and table-light candidate."""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''
  const player=frame.rooms["player-room"],table=player.state.tableLight;
  window.__beamWitness=frame.rooms["star-beam"]?.state??null;
  window.__studyWitness=frame.rooms["study-books"]?.state??null;window.__workshopWitness=frame.rooms["workshop-display-scope"]?.state??null;window.__rackWitness=frame.rooms["server-rack"]?.state??null;
  window.__tableWitness=table??null;window.__sipWitness=player.state.sipPose;window.__tablePlayer=player.state;
  const tableSlot=player.slots["effect:coffee-table"],tableAt=tableSlot.commands.findIndex(c=>["coffee-table","table-clean-left","table-clean-right"].includes(c.key)),lightRows=table?tableSlot.commands.slice(tableAt+1,tableAt+1+table.sourceCommands):[];
  const lightSet=new Set(lightRows);
  const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),[sx,sy,ox,oy]=view.projection;
  // Authored dirty rect mapped from the exact native table light canvas.
  const B=[424.984375,404.984375,158,114],box=[B[0]+50*B[2]/300,B[1],225*B[2]/300,120*B[3]/216],l=Math.floor(ox+sx*box[0])-4,r=Math.ceil(ox+sx*(box[0]+box[2]))+4,t=Math.floor(oy+sy*box[1])-4,b=Math.ceil(oy+sy*(box[1]+box[3]))+4,w=r-l,h=b-t;
  const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
  const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
  function readFull(){const raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);require(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual GPU proof readback");return raw;}
  function crop(raw,erase=false){const result=new Uint8Array(w*h*4);require(l>=0&&t>=0&&r<=canvas.width&&b<=canvas.height,"table-light crop within actual viewport");for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;result.set(raw.subarray(i,i+w*4),(y-t)*w*4);if(erase)raw.fill(0,i,i+w*4);}return result;}
  const rest=out.commands.filter(c=>!lightSet.has(c));
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const raw=readFull(),patch=crop(raw,true),state={...player.state};delete state.tableLight;
   const slots={...player.slots,"effect:coffee-table":{...tableSlot,commands:tableSlot.commands.filter(c=>!lightSet.has(c))}},rooms={...frame.rooms,"player-room":{...player,state,slots}};
   const frozen=new TextEncoder().encode(JSON.stringify({...frame,rooms})),commandBytes=new TextEncoder().encode(JSON.stringify(rest));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection,rect:[l,t,r,b],crop:encode(patch),frameJSON:new TextDecoder().decode(frozen),commandJSON:new TextDecoder().decode(commandBytes)};
   Promise.all([sha(frozen),sha(commandBytes),sha(raw)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
  const request=window.__tableProbeRequest;
  if(table&&request&&((request==="idle"&&!table.reduced&&table.age>=3.6&&!table.lifted)||(request==="active"&&!table.reduced&&table.age>=.4&&table.age<2.8&&!table.lifted)||(request==="leftLifted"&&table.lifted==="left"&&!table.reduced)||(request==="rightLifted"&&table.lifted==="right"&&!table.reduced)||(request==="reduced"&&table.reduced))){
   window.__tableProbeRequest=null;
   require(rest.length+lightRows.length===out.commands.length,"exact light command identity");
   const raw=readFull(),candidate=crop(raw,true);
   require(backend.draw(rest,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame no-light comparator");
   const rawNo=readFull(),background=crop(rawNo,true);
   const oracle=new OffscreenCanvas(w,h),g=oracle.getContext("2d",{alpha:false});g.putImageData(new ImageData(new Uint8ClampedArray(background),w,h),0,0);
   if(!table.reduced){
    g.setTransform(sx,0,0,sy,ox-l,oy-t);
    paintInBox(g,B,300,216,()=>{
     g.lineJoin=g.lineCap="round";
     const star=(x,y,r,c)=>{g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();};
     const h=(x,y,r,c,a)=>paintRadialHalo(g,x,y,r,c,a);
     drawLoungeTableLight(g,table.time,table.age,{...worldPaintHelpers(g),halo:h,star,cyan:"#a5fbff",gold:"#ffe58a"},table.lifted);
    });
   }
   const reference=g.getImageData(0,0,w,h).data;
   require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"exact same-frame original source restoration");
   const restoredFull=readFull(),restoredCrop=crop(restoredFull,true);
   let outside=0,replay=0;for(let i=0;i<raw.length;i++){if(raw[i]!==rawNo[i])outside++;if(raw[i]!==restoredFull[i])replay++;}
   for(let i=0;i<candidate.length;i++)if(candidate[i]!==restoredCrop[i])replay++;
   window.__tableProbeReceipt={label:request,state:table,beam:window.__beamWitness,sipHolding:!!player.state.sipPose?.holding,rect:[l,t,r,b],outside,replay,candidate:encode(candidate),background:encode(background),reference:encode(reference)};
  }
''')
# Only test fixture gains source readback/imports; product never changes.
prefix=('import {drawLoungeTableLight} from "../../src/rooms/lounge/media.js";\n' if P("labs/world/native-coffee-table-light.js").exists() else 'const drawLoungeTableLight=()=>{throw Error("No table-light source in baseline")};\n')
p.write_text(prefix+'import {paintRadialHalo} from "../../src/engine/render/radial-light.js";\nimport {worldPaintHelpers} from "./paint-helpers.js";\nimport {paintInBox} from "./painter-slots.js";\n'+s)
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
P("labs/world/.g7-coalesce-actual.js").write_text(e)

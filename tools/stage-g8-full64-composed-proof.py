"""Loopback-only full-scene proof. Test instrumentation is not product code."""
import pathlib,sys
P=pathlib.Path
runtime=P("labs/world/native-world-runtime.js");s=runtime.read_text()
line='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");';assert s.count(line)==1
s=s.replace(line,line+'''
  const ws=frame.rooms["workshop-display-scope"]?.state;
  if(ws)window.__workshopWitness=ws;
  if(frame.rooms["study-books"])window.__studyWitness=frame.rooms["study-books"].state;
  window.__shoreWitness=frame.rooms.pond?.state?.animals??null;
  window.__libraryWitness=frame.rooms.library.state;
  window.__speakerWitness=frame.rooms["lounge-media"].state;
  if(frame.rooms["server-rack"])window.__rackWitness=frame.rooms["server-rack"].state;
  if(frame.rooms["printer-room"])window.__printerWitness=frame.rooms["printer-room"].state;
  const pet=frame.rooms["player-room"].state;window.__dreamWitness={petting:pet.petPose?.kind==="petting",still:pet.reduced,revision:frame.revision};
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled workshop raw readback");
   const [sx,sy,ox,oy]=view.projection,l=Math.floor(ox+sx*860)-3,r=Math.ceil(ox+sx*984)+3,t=Math.floor(oy+sy*539)-3,b=Math.ceil(oy+sy*632)+3,w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
   for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
   const sl=Math.max(0,Math.floor(ox+sx*893)-4),st=Math.max(0,Math.floor(oy+sy*251)-4),sr=Math.min(canvas.width,Math.ceil(ox+sx*1008)+4),sb=Math.min(canvas.height,Math.ceil(oy+sy*316)+4),sw=sr-sl,sh=sb-st,studyCrop=new Uint8Array(sw*sh*4);
   for(let y=st;y<sb;y++){const i=((canvas.height-1-y)*canvas.width+sl)*4;studyCrop.set(rgba.subarray(i,i+sw*4),(y-st)*sw*4);rgba.fill(0,i,i+sw*4);}
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
   const rooms={...frame.rooms};delete rooms["workshop-display-scope"];delete rooms["study-books"];const frameBytes=new TextEncoder().encode(JSON.stringify({...frame,rooms}));
   const commandBytes=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-workshop-display-scope"&&c.kind!=="native-original-study-books")));
   let references=[];
   if(ws)for(const id of WORKSHOP_IDS){
    const sp=WORKSHOP_SPECS[id],c=new OffscreenCanvas(...sp.size),ctx=c.getContext("2d",{alpha:true,colorSpace:"srgb"});
    paintWorkshopEffectReference(ctx,id,ws[id].time,ws[id].age);
    const ref=new OffscreenCanvas(w,h),rc=ref.getContext("2d",{alpha:true,colorSpace:"srgb"});rc.setTransform(sx,0,0,sy,ox-l,oy-t);rc.drawImage(c,...sp.box);
    const rr=map.workshopDisplayScopeMotion.rows.find(r=>r.id===id),post=new OffscreenCanvas(...rr.post.size),pc=post.getContext("2d",{alpha:true,colorSpace:"srgb"}),px=assets.bytes(id+"Post"),d=new Uint8ClampedArray(px.length);
    for(let i=0;i<px.length;i+=4){d[i+3]=px[i+3];for(let k=0;k<3;k++)d[i+k]=px[i+3]?Math.min(255,Math.round(px[i+k]*255/px[i+3])):0;}
    pc.putImageData(new ImageData(d,...rr.post.size),0,0);
    const projected=new OffscreenCanvas(w,h),pr=projected.getContext("2d",{alpha:true,colorSpace:"srgb"});pr.setTransform(sx,0,0,sy,ox-l,oy-t);pr.drawImage(post,...rr.post.worldBox);
    references.push({id,effect:encode(rc.getImageData(0,0,w,h).data),post:encode(pr.getImageData(0,0,w,h).data)});
   }
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],rect:[l,t,r,b],crop:encode(crop),studyRect:[sl,st,sr,sb],studyCrop:encode(studyCrop),studyPose:window.__studyWitness??null,references,pose:ws??null};
   Promise.all([sha(frameBytes),sha(commandBytes),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
# Base source never invokes reference branch; use candidate GPU helper copied
# into base test-only checkout for import parity. Does not alter base route.
runtime.write_text('import {WORKSHOP_IDS,WORKSHOP_SPECS,paintWorkshopEffectReference} from "./native-workshop-display-scope-gpu.js";\n'+s)
e=P("labs/world/native-packed-sky-regression-normal-entry.js").read_text()
a=e.index("function identity(){");b=e.index("function terminal(e)",a)
e=e[:a]+'''function identity(){
 if(!["127.0.0.1","localhost"].includes(location.hostname)||qp.get("softwareCorrectness")!=="1")throw Error("Loopback correctness only");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 if(!gl||gl.isContextLost())throw Error("Actual software WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),vendor=ext&&String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
 if(!renderer||!/swiftshader/i.test(renderer))throw Error("Software witness only");
 witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:null};return {ok:true,gl,renderer};
}
'''+e[b:]
old=' runtime=createNativeWorldRuntime({...assembly,';assert e.count(old)==1;e=e.replace(old,''' let fixedTs=0;const controlled=globalThis.__coalesceProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
P("labs/world/.g7-coalesce-actual.js").write_text(e)
if sys.argv[1]=="patch":
 p=P("labs/world/gpu-packed-backend.js");s=p.read_text();old='else if(c.kind===WORKSHOP_CAP)workshopOwner.sample(c,projection,canvas.width,canvas.height);';assert s.count(old)==1;s=s.replace(old,'else if(c.kind===WORKSHOP_CAP){if(globalThis.__workshopNoOverlay!==true)workshopOwner.sample(c,projection,canvas.width,canvas.height);}')
 p.write_text(s)

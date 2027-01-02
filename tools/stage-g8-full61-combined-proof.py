"""Test-only actual loopback source witness, exact G8 and shore candidate."""
import pathlib
P=pathlib.Path
p=P("labs/world/native-world-runtime.js");s=p.read_text()
old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");'
assert s.count(old)==1
s=s.replace(old,old+'''
  window.__shoreWitness=frame.rooms.pond?.state?.animals??null;
  window.__libraryWitness=frame.rooms.library.state;
  window.__speakerWitness=frame.rooms["lounge-media"].state;
  if(frame.rooms['server-rack'])window.__rackWitness=frame.rooms['server-rack'].state;
  if(frame.rooms['printer-room'])window.__printerWitness=frame.rooms['printer-room'].state;
  const pet=frame.rooms['player-room'].state;window.__dreamWitness={petting:pet.petPose?.kind==='petting',still:pet.reduced,revision:frame.revision};
  if(globalThis.__coalesceProofMode===true&&frame.revision===30&&!window.__coalesceProofReceipt){
   const canvas=document.querySelector("canvas"),g=canvas.getContext("webgl2"),rgba=new Uint8Array(canvas.width*canvas.height*4);
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,rgba);require(g.getError()===g.NO_ERROR&&!g.isContextLost(),"Controlled visual proof readback");
   const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
   const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
   const [sx,sy,ox,oy]=view.projection,patches=[];
   for(const [key,box] of [["frog",[415,579,39.984375,36]],["turtle",[109,483,39.984375,29]]]){
    const l=Math.floor(ox+sx*box[0])-2,r=Math.ceil(ox+sx*(box[0]+box[2]))+2,t=Math.floor(oy+sy*box[1])-2,b=Math.ceil(oy+sy*(box[1]+box[3]))+2,w=r-l,h=b-t,crop=new Uint8Array(w*h*4);
    require(l>=0&&t>=0&&r<=canvas.width&&b<=canvas.height,"shore crop visible");
    for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;crop.set(rgba.subarray(i,i+w*4),(y-t)*w*4);rgba.fill(0,i,i+w*4);}
    patches.push({key,box,rect:[l,t,r,b],rgba:encode(crop)});
   }
   const rooms={...frame.rooms},pond=rooms.pond,slots=Object.fromEntries(Object.entries(pond.slots).filter(([k])=>!["effect:frog","effect:frog-flight","effect:frog-splash","effect:turtle"].includes(k))),state={...pond.state};delete state.heldAnimals;rooms.pond={...pond,slots,state};
   const frozen=new TextEncoder().encode(JSON.stringify({...frame,rooms})),commandBytes=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.kind!=="native-original-shore-raster")));
   window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection,patches,frameJSON:new TextDecoder().decode(frozen),commandJSON:new TextDecoder().decode(commandBytes)};
   Promise.all([sha(frozen),sha(commandBytes),sha(rgba)]).then(([frameSHA,commandSHA,pixelSHA])=>{window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA};});
  }
''')
# Actual trusted input route diagnostics, no effect on selection.
old='if(target!==null)return {id,owner:r.owner,target};'
assert s.count(old)==1
s=s.replace(old,'if(target!==null){if(globalThis.__shoreInputRoutes&&Math.abs(p.point[0]-435)<40&&Math.abs(p.point[1]-594)<40||globalThis.__shoreInputRoutes&&Math.abs(p.point[0]-128)<40&&Math.abs(p.point[1]-499)<40)globalThis.__shoreInputRoutes.push({point:p.point,id,owner:r.owner,target});return {id,owner:r.owner,target};}')
old='const acted=arm.hit.owner==="portal-opening"'
assert s.count(old)==1
s=s.replace(old,'if(globalThis.__shoreInputRoutes)globalThis.__shoreInputRoutes.push({acceptedArm:arm.hit,point:p.point});'+old)
p.write_text(s)
# Test-only read actual local GPU texture; independently draw the original
# full authored plane at current projection and compare premultiplied pixels,
# including complete-alpha support outside the candidate's bounded crop.
shore=P("labs/world/native-shore-raster.js")
if shore.exists():
 s=shore.read_text()
 old='uploads++;bytes+=nw*nh*4;r.uploads++;r.bytes+=nw*nh*4;maxPatchPixels=Math.max(maxPatchPixels,nw*nh);r.rect=[l,t,nw,nh];r.sig=sig;'
 assert s.count(old)==1
 s=s.replace(old,old+'''
    if(globalThis.__shoreProofEnabled===true){
      const box=BOX[c.key],ll=Math.floor(box[0]*sx+ox)-2,tt=Math.floor(box[1]*sy+oy)-2,rr=Math.ceil((box[0]+box[2])*sx+ox)+2,bb=Math.ceil((box[1]+box[3])*sy+oy)+2,ww=rr-ll,hh=bb-tt;
      const ref=new OffscreenCanvas(ww,hh),ctx=ref.getContext("2d",{alpha:true,colorSpace:"srgb"});ctx.setTransform(sx,0,0,sy,ox-ll,oy-tt);
      if(c.key==="frog")source.paint(ctx,s.state==="perched"?"frogPerched":"frogRock",box);
      else if(c.key==="turtle"&&!s.active)source.paint(ctx,s.target?"turtlePosed":"turtleBank",box);
      else if(c.key==="turtle")paintInBox(ctx,box,40,29,()=>{ctx.lineCap=ctx.lineJoin="round";drawPondTurtle(ctx,s.pose,worldPaintHelpers(ctx));});
      else paintInBox(ctx,box,110,85,()=>drawPondFrogFlight(ctx,s.phase,worldPaintHelpers(ctx)));
      const pixels=ctx.getImageData(0,0,ww,hh).data,actual=new Uint8Array(nw*nh*4),fbo=gl.createFramebuffer(),prior=gl.getParameter(gl.FRAMEBUFFER_BINDING);
      try{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,r.tex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"local proof framebuffer");gl.readPixels(0,0,nw,nh,gl.RGBA,gl.UNSIGNED_BYTE,actual);}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,prior);gl.deleteFramebuffer(fbo);}
      let outside=0,peak=0,alphaPeak=0,above2=0,alphaPixels=0;
      for(let yy=0;yy<hh;yy++)for(let xx=0;xx<ww;xx++){const i=(yy*ww+xx)*4,X=xx+ll-l,Y=yy+tt-t;if(X<0||X>=nw||Y<0||Y>=nh){if(pixels[i+3])outside++;continue;} }
      for(let yy=0;yy<nh;yy++)for(let xx=0;xx<nw;xx++){const j=(yy*nw+xx)*4,X=xx+l-ll,Y=yy+t-tt,i=(Y*ww+X)*4,inside=X>=0&&X<ww&&Y>=0&&Y<hh,a=inside?pixels[i+3]:0;
       if(a)alphaPixels++;for(let k=0;k<4;k++){const v=k===3?a:inside?Math.round(pixels[i+k]*a/255):0,d=Math.abs(v-actual[j+k]);peak=Math.max(peak,d);if(k===3)alphaPeak=Math.max(alphaPeak,d);if(d>2)above2++;}
      }
      need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"actual local proof GL read");
      const rows=globalThis.__shoreProofRows??=[];if(rows.length<250)rows.push({key:c.key,state:c.state,rect:r.rect,peak,alphaPeak,above2,outside,alphaPixels});
    }
''')
 shore.write_text(s)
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
P("labs/world/.g7-coalesce-actual.js").write_text(e)

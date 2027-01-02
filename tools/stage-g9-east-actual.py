"""Test-only instrumentation; exact source remains tracked unchanged.
Visual route uses same frame context, timing route only changes software identity."""
import pathlib
P=pathlib.Path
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
P("labs/world/.east-perf.js").write_text(e)
# Build standalone perf first, before caller executes visual instrumentation below.
P("labs/world/.east-perf.js").write_text(e)
import sys
if "--perf-only" in sys.argv: sys.exit(0)
p=P("labs/world/native-world-runtime.js");s=p.read_text();old='require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"Native GPU submission rejected");';assert s.count(old)==1
s=s.replace(old,old+'''
 const east=frame.rooms["east-isle"]?.state??null;window.__eastAvatarWitness={visible:frame.rooms["player-room"].state.visiblePlayer,presented:frame.rooms["player-room"].state.avatarPresented};window.__eastWitness=east;window.__westWitness=frame.rooms["west-isle"]?.state;window.__retainWitness={sakura:frame.rooms["sakura-isle"]?.state,roof:frame.rooms["observatory-roof-motion"]?.state,glass:frame.rooms["garden-glass"]?.state,ivy:frame.rooms["lab-ivy"]?.state,dial:frame.rooms["star-dial"]?.state,study:frame.rooms["study-books"]?.state,workshop:frame.rooms["workshop-display-scope"]?.state};
 const canvas=document.querySelector("canvas"),gl=canvas.getContext("webgl2"),[sx,sy,ox,oy]=view.projection,box=[1263,158,79,119];
 const region=[Math.max(0,Math.floor(ox+sx*box[0])-4),Math.max(0,Math.floor(oy+sy*box[1])-4),Math.min(canvas.width,Math.ceil(ox+sx*(box[0]+box[2]))+4),Math.min(canvas.height,Math.ceil(oy+sy*(box[1]+box[3]))+4)], [l,t,r,b]=region,w=r-l,h=b-t;
 const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
 const encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
 function readFull(){const raw=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw);require(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual GPU proof readback");return raw;}
 function crop(raw,erase=false){const result=new Uint8Array(w*h*4);require(l>=0&&t>=0&&r<=canvas.width&&b<=canvas.height&&w>0&&h>0,"east source viewport crop");for(let y=t;y<b;y++){const i=((canvas.height-1-y)*canvas.width+l)*4;result.set(raw.subarray(i,i+w*4),(y-t)*w*4);if(erase)raw.fill(0,i,i+w*4);}return result;}
 if(window.__coalesceProofMode&&frame.revision===30&&!window.__coalesceProofReceipt){const raw=readFull(),inside=crop(raw,true),rooms={...frame.rooms};delete rooms["east-isle"];const frames=new TextEncoder().encode(JSON.stringify({...frame,rooms})),commands=new TextEncoder().encode(JSON.stringify(out.commands.filter(c=>c.key!=="east-isle-composed")));window.__coalesceProofReceipt={pending:true,revision:frame.revision,viewport:[canvas.width,canvas.height],projection:view.projection,region};Promise.all([sha(frames),sha(commands),sha(raw),sha(inside)]).then(([frameSHA,commandSHA,pixelSHA,insideSHA])=>window.__coalesceProofReceipt={...window.__coalesceProofReceipt,pending:false,frameSHA,commandSHA,pixelSHA,insideSHA});}
 const req=window.__eastProbeRequest;
 if(east&&req&&((req==="idle"&&!east.reduced&&east.age>=3.6)||(req==="active"&&!east.reduced&&east.pose.age>=.2&&east.pose.age<2.6)||(req==="reduced"&&east.reduced))){
  window.__eastProbeRequest=null;const raw=readFull(),candidate=crop(raw,true);
  window.__eastNoOverlay=true;try{require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame without east");}finally{window.__eastNoOverlay=false;}
  const naked=readFull(),background=crop(naked,true);
  const author=new OffscreenCanvas(79,119),ag=author.getContext("2d",{alpha:true}),[body,water]=window.__outerSources.slice(2),d=east.pose.drift*119/186,grid=Math.floor(d*8+.5),iy=Math.floor(grid/8),phase=grid-8*iy;
  ag.drawImage(body,0,phase*68,79,68,0,iy,79,68);ag.setTransform(79/120,0,0,119/186,-1550*79/120,(-160+east.pose.drift)*119/186);ag.lineJoin=ag.lineCap="round";paintOuterCascade(ag,EAST_SPEC,water,east.pose.t);
  const oracle=new OffscreenCanvas(w,h),g=oracle.getContext("2d",{alpha:false});g.putImageData(new ImageData(new Uint8ClampedArray(background),w,h),0,0);g.setTransform(sx,0,0,sy,ox-l,oy-t);g.drawImage(author,...box);let reference=g.getImageData(0,0,w,h).data;const ordered=window.__eastCompareOverlap===true;if(ordered){window.__eastReferenceCanvas=author;try{require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame original source in ordered slot");reference=crop(readFull());}finally{window.__eastReferenceCanvas=null;}}
  require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame east restoration");
  const full=readFull(),restored=crop(full,true);
  window.__eastKeepZeroPlate=true;let plateReplay=0;try{require(backend.draw(out.commands,view.projection,view.rects,...(portalOpeningSource?[frame.portalOpening]:[]))===true,"same actual frame transparent plate retained reference");const rawWithPlate=readFull(),cropWithPlate=crop(rawWithPlate,true);for(let i=0;i<full.length;i++)if(full[i]!==rawWithPlate[i])plateReplay++;for(let i=0;i<restored.length;i++)if(restored[i]!==cropWithPlate[i])plateReplay++;}finally{window.__eastKeepZeroPlate=false;}let outside=0,replay=0;for(let i=0;i<raw.length;i++){if(raw[i]!==naked[i])outside++;if(raw[i]!==full[i])replay++;}for(let i=0;i<candidate.length;i++)if(candidate[i]!==restored[i])replay++;
  window.__eastProbeReceipt={label:req,state:east,ordered,region,outside,replay,plateReplay,candidate:encode(candidate),background:encode(background),reference:encode(reference)};
 }
''')
# Baseline never executes east branch; use explicit local stub to keep its exact source graph unaffected.
prefix=('import {EAST_SPEC} from "./native-original-east-isle.js";import {paintOuterCascade} from "../../src/rooms/exterior/west-isle-motion.js";\n' if P("labs/world/native-original-east-isle.js").exists() else 'const EAST_SPEC=null,paintOuterCascade=()=>{throw Error("No original east scope")};\n')
p.write_text(prefix+s)
old='runtime=createNativeWorldRuntime({...assembly,';assert e.count(old)==1;e=e.replace(old,'''let fixedTs=0;const controlled=globalThis.__coalesceProofMode===true;
 const fixedOptions=controlled?{request:cb=>requestAnimationFrame(()=>{fixedTs+=50;cb(fixedTs);}),now:()=>10000+fixedTs,wallNow:()=>1798850000000+fixedTs}:{};
 runtime=createNativeWorldRuntime({...assembly,...fixedOptions,''')
e=e.replace(" const assembly="," window.__outerSources=outerSources;\n const assembly=",1)
q=P("labs/world/gpu-packed-backend.js");ss=q.read_text();needle='else if(c.kind===OUTER_CAP)westIsleOwner.sample(c,canvas.width,canvas.height);';assert ss.count(needle)==1;ss=ss.replace(needle,'else if(c.kind===OUTER_CAP){if(!globalThis.__eastNoOverlay||c.key!=="east-isle-composed")westIsleOwner.sample(c,canvas.width,canvas.height);}')
if P("labs/world/native-original-east-isle.js").exists():
 needle="if(zeroAlphaEastBase){const rows=commands.filter";assert ss.count(needle)==1;ss=ss.replace(needle,"if(zeroAlphaEastBase&&!globalThis.__eastKeepZeroPlate){const rows=commands.filter")
q.write_text(ss)
if P("labs/world/native-original-east-isle.js").exists():
 x=P("labs/world/native-original-east-isle.js");src=x.read_text()
 a='gl.bindTexture(gl.TEXTURE_2D,target);gl.uniform1i(fl.inputTex,0);'
 b='gl.bindTexture(gl.TEXTURE_2D,target);let oracle=null;if(globalThis.__eastReferenceCanvas){oracle=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,oracle);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);const saved=[gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL)];try{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,globalThis.__eastReferenceCanvas);}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,saved[0]);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,saved[1]);}}gl.uniform1i(fl.inputTex,0);'
 assert src.count(a)==1;src=src.replace(a,b);a='gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"east sample lost");';b='gl.drawArrays(gl.TRIANGLES,0,6);if(oracle)gl.deleteTexture(oracle);need(!gl.isContextLost(),"east sample lost");';assert src.count(a)==1;src=src.replace(a,b);x.write_text(src)
P("labs/world/.east-visual.js").write_text(e)

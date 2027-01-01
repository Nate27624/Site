// Loopback-only distinct printer partition feasibility proof. No entry/runtime selection.
import {registerWorkshopPrinter as heldRegister} from "../../src/rooms/workshop/workshop-printer-view.js";
import {PRINT_PARTS,partitionPlan,partitionSlot,partitionBudget,verifyPartitionAtlas} from "./native-printer-partition-contract.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
import {planDenseImmutableTexturePages} from "./gpu-dense-immutable-atlas.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {PROJECTED_ACTOR_SHADERS} from "./native-projected-actor-owner.js";
import {paintInBox} from "./painter-slots.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {drawHeadingFrame} from "./player-atlas.js";
const need=(v,m)=>{if(!v)throw Error(m);},F=Object.freeze,root=new URL("../",location.href),START=1700000000000,KEY="personalrealm.workshop-print.v1",minutes=[34,42,28,37,39,41],heights=[23,26,18,24,25,25],names=["Robot","Rocket","Koi","Planter","Gem","Planet"];
need(["127.0.0.1","localhost"].includes(location.hostname),"Private loopback only");
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
async function bytes(path,hash,n){const r=await fetch(new URL(path,root),{redirect:"error"});need(r.ok,"Missing exact source "+path);const b=new Uint8Array(await r.arrayBuffer());need((n===undefined||b.length===n)&&await sha(b)===hash,"Exact source hash "+path);return b;}
const make=(w,h)=>{const c=new OffscreenCanvas(w,h),g=c.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});return {c,g};};
function source(register,control,held){
 let g=null,h=null,callback=null,reduce={matches:false};
 const port=register({...(held?{heldOwner:true,heldDetachedStatus:true,jobStorage:{getItem(){throw Error("Explicit held frame must not read storage");},setItem(){throw Error("Explicit held frame must not write storage");}}}:{}),labPart(id,label,b,c,outline,anim){need(id==="lab-core"&&b.join(",")==="975,577,81,105"&&c.join(",")==="340,69,106,148","Original exact callback");callback=anim.effect;},getContext:()=>g,lookup:()=>control,motion:{checked:true},reduce,requestRepaint:()=>{},halo:(...a)=>paintRadialHalo(g,...a),oval:(...a)=>h.oval(...a),path:(...a)=>h.path(...a),ramp:(...a)=>h.ramp(...a)});
 return {paint(ctx,p,box,f,t,wall,still,part="all"){g=ctx;h=worldPaintHelpers(g);reduce.matches=still;g.setTransform(p[0],0,0,p[1],p[2],p[3]);const clock=Date.now;try{Date.now=()=>wall;paintInBox(g,box,81,105,()=>{g.lineJoin=g.lineCap="round";g.scale(81/106,105/148);g.translate(-340,-69);callback(t,Infinity,()=>{},held?{frame:f,updateUI:false,part}:{});});}finally{Date.now=clock;}},dispose:()=>port.dispose?.()};
}
function metric(a,b,w,rect){need(a.length===b.length,"Exact comparison extent");let rgb=0,alpha=0,changed=0,outside=0,gt1=0;for(let i=0;i<a.length;i+=4){const r=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2])),ad=Math.abs(a[i+3]-b[i+3]),d=Math.max(r,ad),z=i/4,x=z%w,y=Math.floor(z/w);rgb=Math.max(rgb,r);alpha=Math.max(alpha,ad);if(d)changed++;if(d>1)gt1++;if(x<rect[0]||y<rect[1]||x>=rect[0]+rect[2]||y>=rect[1]+rect[3])outside=Math.max(outside,d);}return {rgb,alpha,changed,gt1,outside,passed:rgb<=1&&alpha===0&&outside===0};}
function readyGL(gl){
 const ext=gl.getExtension("WEBGL_debug_renderer_info");need(ext&&/SwiftShader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),"Explicit correctness-only software");
 const frag=`#version 300 es
 precision highp float;precision highp int;uniform sampler2D uTexture;uniform ivec2 uStart,uAtlas;uniform int uHeight;out vec4 frag;
 void main(){ivec2 local=ivec2(int(floor(gl_FragCoord.x)),uHeight-1-int(floor(gl_FragCoord.y)))-uStart;frag=texelFetch(uTexture,uAtlas+local,0);}`;
 const program=createSceneProgram(gl,PROJECTED_ACTOR_SHADERS.vertex,frag),vao=gl.createVertexArray(),atlas=gl.createTexture(),u=Object.fromEntries(["uSize","uOrigin","uExtent","uStart","uHeight","uTexture","uAtlas"].map(n=>[n,gl.getUniformLocation(program,n)]));need(program&&vao&&atlas&&Object.values(u).every(Boolean),"Actual atlas shader resources");
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1910,2846);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.useProgram(program);gl.uniform1i(u.uTexture,0);
 const check=()=>need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual GPU operation");
 function texture(c){const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Exact comparison texture");return {t,f};}
 function transferred(c){const q=texture(c),b=new Uint8Array(c.width*c.height*4);try{gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,b);check();return b;}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteTexture(q.t);gl.deleteFramebuffer(q.f);}}
 function seed(c){const q=texture(c);try{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,q.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.disable(gl.SCISSOR_TEST);gl.blitFramebuffer(0,0,c.width,c.height,0,c.height,c.width,0,gl.COLOR_BUFFER_BIT,gl.NEAREST);check();}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteTexture(q.t);gl.deleteFramebuffer(q.f);}}
 function pixels(){const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4),r=new Uint8Array(b.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);check();for(let y=0;y<h;y++)r.set(b.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);return r;}
 function upload(slot,c){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texSubImage2D(gl.TEXTURE_2D,0,...slot,gl.RGBA,gl.UNSIGNED_BYTE,c);check();}
 function draw(parts,back){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.disable(gl.DITHER);gl.disable(gl.SCISSOR_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);if(back)seed(back);else{gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}
  gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform2f(u.uSize,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.uniform1i(u.uHeight,gl.drawingBufferHeight);
  for(const {p,slot} of parts){const [x,y,w,h]=p.rect;gl.uniform2f(u.uOrigin,x,y);gl.uniform2f(u.uExtent,w,h);gl.uniform2i(u.uStart,x,y);gl.uniform2i(u.uAtlas,...slot);gl.drawArrays(gl.TRIANGLES,0,6);}check();return pixels();}
 return {transferred,upload,draw,dispose(){gl.deleteTexture(atlas);gl.deleteProgram(program);gl.deleteVertexArray(vao);}};
}
async function run(index){
 const mf=JSON.parse(new TextDecoder().decode(await bytes("frozen-art-manifest.json","2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"))),rows=new Map(mf.files.map(r=>[r.destination,r])),maprow=rows.get("test/world.json"),map=JSON.parse(new TextDecoder().decode(await bytes(maprow.destination,maprow.sha256,maprow.bytes))),box=map.boxes.printer;
 const sizes=JSON.parse(new TextDecoder().decode(await bytes("printer-atlas-sizes.json",document.querySelector("meta[name=atlas-sha]").content)));verifyPartitionAtlas(planDenseImmutableTexturePages(sizes,{includeBlossom:true,includeMonitor:true}));partitionBudget(map);
 const pristine=await import(new URL("original/workshop-printer-view.js",root).href),original=source(pristine.registerWorkshopPrinter,document.createElement("button"),false),held=source(heldRegister,document.createElement("button"),true);
 localStorage.setItem(KEY,JSON.stringify({index,start:START}));const el=document.querySelector("canvas"),gl=el.getContext("webgl2",{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});need(gl,"Actual WebGL context");const gpu=readyGL(gl);
 const planes=[];
 outer:for(const group of ["base","pond","house","sofa","table"])for(const s of map.painterBands[group]){if(s.effect==="printer")break outer;if(s.plate){const r=rows.get("test/"+s.plate+".webp"),a=await bytes(r.destination,r.sha256,r.bytes),im=await createImageBitmap(new Blob([a],{type:"image/webp"})),[_,l,t,q,b]=map.layers.find(v=>v[0]===s.plate);planes.push({im,rect:[l,t,q-l,b-t]});}}
 const pr=rows.get("test/player-compact.webp"),pi=await createImageBitmap(new Blob([await bytes(pr.destination,pr.sha256,pr.bytes)],{type:"image/webp"})),player={atlas:pi,compactEntries:map.playerCompact.entries.headings},duration=minutes[index]*60000,steps=heights[index]*1.4|0,results=[];
 function baseCanvas(v,avatar){const b=make(v.width,v.height),p=v.projection;b.g.setTransform(p[0],0,0,p[1],p[2],p[3]);for(const z of planes)b.g.drawImage(z.im,...z.rect);if(avatar)drawHeadingFrame(b.g,player,[1010,648],-.75*Math.PI,false);return b.c;}
 function literal(v,frame,t,wall,still,context,who,parts){const b=make(v.width,v.height);if(context)b.g.drawImage(context,0,0);for(const part of parts)who.paint(b.g,v.projection,box,frame,t,wall,still,part);return b;}
 try{
 for(const [phase,progress,t,still] of [["active",.43,.537,false],["complete",1,2.234,false]]){
  const wall=START+duration*progress+(progress===1?1:0),frame=F({index,progress,remaining:Math.max(0,START+duration-wall)}),descriptor=F({height:heights[index],steps,layer:progress===1?steps:Math.max(1,Math.floor(progress*steps)),done:progress===1});
  for(const [viewName,w,h,dpr] of [["compact",390,844,2],["high-dpr",1920,989,2]]){
   const v=measurePrivateBootView({w,h,dpr}).view;el.width=v.width;el.height=v.height;const p=v.projection,roi=[Math.floor(box[0]*p[0]+p[2])-2,Math.floor(box[1]*p[1]+p[3])-2,Math.ceil(box[2]*p[0])+5,Math.ceil(box[3]*p[1])+5],parts=[],support=[];
   for(const part of PRINT_PARTS){const plan=partitionPlan(part,map,descriptor,p),scratch=make(plan.rect[2],plan.rect[3]),slot=partitionSlot(part,descriptor);held.paint(scratch.g,plan.local,box,frame,t,wall,still,part);gpu.upload(slot,scratch.c);parts.push({p:plan,slot});
    // Actual direct original part outside proposed scratch support; never
    // count mathematical bounds alone as proof of unclipped source.
    const full=literal(v,frame,t,wall,still,null,held,[part]),raw=full.g.getImageData(0,0,v.width,v.height).data,[l,top,rw,rh]=plan.rect;let out=0,ink=0;
    for(let z=3;z<raw.length;z+=4)if(raw[z]){const i=(z-3)/4,x=i%v.width,y=Math.floor(i/v.width);ink++;if(x<l||x>=l+rw||y<top||y>=top+rh)out++;}
    support.push({part,rect:plan.rect,pixels:plan.pixels,ink,outside:out});scratch.c.width=scratch.c.height=1;full.c.width=full.c.height=1;
   }
   const plain=baseCanvas(v,false),avatar=baseCanvas(v,true);
   const noAvatar=gpu.transferred(plain),withAvatar=gpu.transferred(avatar);let overlap=0;for(let y=roi[1];y<roi[1]+roi[3];y++)for(let x=roi[0];x<roi[0]+roi[2];x++){const i=(y*v.width+x)*4;if(noAvatar[i]!==withAvatar[i]||noAvatar[i+1]!==withAvatar[i+1]||noAvatar[i+2]!==withAvatar[i+2]||noAvatar[i+3]!==withAvatar[i+3])overlap++;}
   need(overlap>0,"Actual original compact avatar overlaps printer support");
   for(const [context,background] of [["transparent",null],["original-static",plain],["original-avatar-overlap",avatar]]){
    const ref=literal(v,frame,t,wall,still,background,original,["all"]),split=literal(v,frame,t,wall,still,background,held,PRINT_PARTS);
    const a=gpu.transferred(ref.c),b=gpu.transferred(split.c),actual=gpu.draw(parts,background),source=metric(a,b,v.width,roi),g=metric(a,actual,v.width,roi);
    results.push({phase,view:viewName,context,overlap,source,support,gpu:g,passed:source.changed===0&&support.every(s=>s.outside===0)&&g.passed});ref.c.width=ref.c.height=split.c.width=split.c.height=1;
   }plain.width=plain.height=avatar.width=avatar.height=1;
  }
 }
 return {model:names[index],results,sourcePartitionPass:results.every(r=>r.source.changed===0&&r.support.every(x=>x.outside===0)),strictPass:results.every(r=>r.passed),actualNormalRoute:false,physicalVerified:false};
 }finally{original.dispose();held.dispose();pi.close();for(const z of planes)z.im.close();gpu.dispose();}
}
window.__PRINTER_PARTITION_ACTUAL=run;

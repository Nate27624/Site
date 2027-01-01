// Private loopback-only actual fixed-source-grid qualification, not a normal route.
import {createPrinterGridSource} from "./native-printer-grid-source.js";
import {verifyPrinterGridAtlas,printerGridBudget,PRINTER_GRID_SLOTS,PRINTER_GRID_CAP,CHAMBER,TRACK,LAMP,TRACK_ATLAS,LAMP_ATLAS,printerTrackCell,printerLampCell} from "./native-printer-grid-budget.js";
import {createSceneProgram,sceneInstanceStride} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {compilePackedCommands} from "./gpu-packed-backend.js";
import {planDenseImmutableTexturePages} from "./gpu-dense-immutable-atlas.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
import {paintInBox} from "./painter-slots.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error(m);};
need(["127.0.0.1","localhost"].includes(location.hostname),"Loopback-only private printer grid fixture");
const root=new URL("../",location.href),KEY="personalrealm.workshop-print.v1",START=1700000000000,minutes=[34,42,28,37,39,41],steps=[32,36,25,33,35,35],names=["Robot","Rocket","Koi","Planter","Gem","Planet"];
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");
async function bytes(path,hash,n){const r=await fetch(new URL(path,root),{redirect:"error"});need(r.ok,"Missing exact source "+path);const b=new Uint8Array(await r.arrayBuffer());need((n===undefined||b.length===n)&&await sha(b)===hash,"Source hash mismatch "+path);return b;}
function canvas(w,h){const c=new OffscreenCanvas(w,h),g=c.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});return [c,g];}
function rgba(g,w,h){return new Uint8Array(g.getImageData(0,0,w,h).data);}
function crop(b,W,[x,y,w,h]){const p=new Uint8Array(w*h*4);for(let j=0;j<h;j++)p.set(b.subarray(((y+j)*W+x)*4,((y+j)*W+x+w)*4),j*w*4);return p;}
function place(out,W,p,[l,t,w,h]){for(let j=0;j<h;j++)out.set(p.subarray(j*w*4,(j+1)*w*4),((t+j)*W+l)*4);}
function diff(a,b){let n=0,max=0,rgb=0,alpha=0,s=0;const hist=[];for(let i=0;i<a.length;i+=4){const color=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2])),a0=Math.abs(a[i+3]-b[i+3]),d=Math.max(color,a0);rgb=Math.max(rgb,color);alpha=Math.max(alpha,a0);if(d)n++;max=Math.max(max,d);s+=d;hist.push(d);}return {changed:n,max,rgb,alpha,mean:s/hist.length,p95:hist.sort((x,y)=>x-y)[Math.ceil(hist.length*.95)-1],gt24:hist.filter(x=>x>24).length};}
const attrs=[["iWorldX",4,0],["iWorldY",2,4],["iUv",4,6],["iClamp",4,10],["iLocal",4,14],["iMeta",4,18],["iRamp",2,22],["iShadow",4,24],["iParentX",4,28],["iParentY",2,32]];
const quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
async function run(index){
 need(index>=0&&index<6,"Model index");const manifest=JSON.parse(new TextDecoder().decode(await bytes("frozen-art-manifest.json","2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"))),rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const row=rows.get("test/world.json"),map=JSON.parse(new TextDecoder().decode(await bytes(row.destination,row.sha256,row.bytes))),maskRow=rows.get("test/printer-hit.bin"),mask=await bytes(maskRow.destination,maskRow.sha256,maskRow.bytes);
 const sizes=JSON.parse(new TextDecoder().decode(await bytes("printer-atlas-sizes.json",document.querySelector("meta[name=atlas-sha]").content)));
 const atlas=planDenseImmutableTexturePages(sizes,{includeBlossom:true,includeMonitor:true}),slots=verifyPrinterGridAtlas(atlas,map);
 const exactPristine=await import(new URL("original/workshop-printer-view.js",root).href),originalControl=document.createElement("button"),control=document.createElement("button"),reduced={matches:false};
 const saved=JSON.stringify({index,start:START}),duration=minutes[index]*60000,storage={v:saved,reads:0,writes:0,getItem(k){need(k===KEY,"Storage key");this.reads++;return this.v;},setItem(k,v){need(k===KEY,"Storage key");this.writes++;this.v=v;}};
 localStorage.setItem(KEY,saved);const [reference,g]=canvas(83,107),box=map.boxes.printer;
 let effect=null;exactPristine.registerWorkshopPrinter({labPart(id,label,b,rect,outline,anim){need(id==="lab-core"&&b.join(",")==="975,577,81,105"&&rect.join(",")==="340,69,106,148","Exact pristine original registration");effect=anim.effect;},getContext:()=>g,lookup:()=>originalControl,motion:{checked:true},reduce:reduced,requestRepaint:()=>{},halo:(...a)=>paintRadialHalo(g,...a),...worldPaintHelpers(g)});
 const source=createPrinterGridSource({map,maskBytes:mask,storage,control,hidden:()=>false});
 let track=null,lamp=null;
 const el=document.querySelector("canvas"),gl=el.getContext("webgl2",{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true,depth:false,stencil:false});need(gl,"Actual WebGL2");
 const ext=gl.getExtension("WEBGL_debug_renderer_info");need(ext&&/SwiftShader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),"Correctness-only software context");
 const program=createSceneProgram(gl),vao=gl.createVertexArray(),vbo=gl.createBuffer(),tex=gl.createTexture();need(program&&vao&&vbo&&tex,"Exact packed shader resources");
 gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,3*sceneInstanceStride*4,gl.DYNAMIC_DRAW);
 const loc=gl.getUniformLocation(program,"uSize");for(const [name,n,off] of attrs){const id=gl.getAttribLocation(program,name);if(id>=0){gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,sceneInstanceStride*4,off*4);gl.vertexAttribDivisor(id,1);}}
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1910,2846);gl.uniform1i(gl.getUniformLocation(program,"uAtlas"),0);
 function upload(name,c){const q=slots[name];need(c.width===q.width&&c.height===q.height,"Exact actual slot writer");gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texSubImage2D(gl.TEXTURE_2D,0,q.x,q.y,gl.RGBA,gl.UNSIGNED_BYTE,c);need(gl.getError()===gl.NO_ERROR,"Actual atlas upload");}
 const start=START+duration*.01;source.immutableStatus(start,(a,b,count,model)=>{need(count===steps[index]&&model===index,"Immutable exact job atlas");track=rgba(a.getContext("2d"),a.width,a.height);lamp=rgba(b.getContext("2d"),b.width,b.height);upload("track",a);upload("lamp",b);});
 function original(t,wall,p,still,back=null){
  g.reset();if(back)g.drawImage(back,0,0);g.setTransform(p[0],0,0,p[1],p[2],p[3]);reduced.matches=still;
  const clock=Date.now;try{Date.now=()=>wall;paintInBox(g,box,81,105,()=>{g.lineJoin=g.lineCap="round";g.scale(81/106,105/148);g.translate(-340,-69);effect(t,Infinity,()=>{});});}finally{Date.now=clock;}
  return rgba(g,reference.width,reference.height);
 }
 const grid=[974,576,83,107],local=([l,t,w,h])=>[l-grid[0],t-grid[1],w,h];let revision=-1,chamber=null,records=[],projectionRecords=[],maxPaint=0;
 function advance(t,wall,still){const row=source.advance(F({revision:++revision,t,wallMs:wall,reduced:still,visible:true})),at=performance.now();source.paintChamber(row,c=>{chamber=rgba(c.getContext("2d"),c.width,c.height);upload("chamber",c);});maxPaint=Math.max(maxPaint,performance.now()-at);return row;}
 function gridCheck(layer,t,wall,still){
  const row=advance(t,wall,still),d=row.descriptor,ref=original(t,wall,[1,1,-grid[0],-grid[1]],still),assembled=new Uint8Array(ref.length);
  place(assembled,grid[2],chamber,local(CHAMBER));place(assembled,grid[2],crop(track,TRACK_ATLAS[0],printerTrackCell(d.layer)),local(TRACK));place(assembled,grid[2],crop(lamp,LAMP_ATLAS[0],printerLampCell(d.done)),local(LAMP));
  need(d.layer===layer&&d.name===names[index]&&control.dataset.printLayer===String(layer)&&originalControl.dataset.printLayer===String(layer),"Actual original model/state/layer parity");
  const d0=diff(ref,assembled);records.push({layer,t,still,done:d.done,diff:d0});
 }
 const planes=[];
 outer:for(const group of ["base","pond","house","sofa","table"])for(const s of map.painterBands[group]){if(s.effect==="printer")break outer;if(s.plate){const q=rows.get("test/"+s.plate+".webp"),b=await bytes(q.destination,q.sha256,q.bytes),im=await createImageBitmap(new Blob([b],{type:"image/webp"})),[_,l,t,r,z]=map.layers.find(v=>v[0]===s.plate);planes.push({im,rect:[l,t,r-l,z-t]});}}
 const samplePlan={pages:atlas.pages,locations:new Map(Object.entries(slots).map(([k,v])=>[k,v]))},buffer=new Float32Array(3*sceneInstanceStride);
 function transferBacking(c){const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,f);gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);need(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Actual backdrop FBO");gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.blitFramebuffer(0,0,c.width,c.height,0,c.height,c.width,0,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.deleteFramebuffer(f);gl.deleteTexture(t);}
 function readGL(v){const b=new Uint8Array(v.width*v.height*4),out=new Uint8Array(b.length);gl.readPixels(0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,b);need(gl.getError()===gl.NO_ERROR,"Actual packed sample");for(let y=0;y<v.height;y++)out.set(b.subarray((v.height-1-y)*v.width*4,(v.height-y)*v.width*4),y*v.width*4);return out;}
 function draw(v,row,back){el.width=v.width;el.height=v.height;gl.viewport(0,0,v.width,v.height);gl.disable(gl.DITHER);gl.disable(gl.SCISSOR_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);transferBacking(back);const seeded=readGL(v);gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.uniform2f(loc,v.width,v.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);const d=row.descriptor,commands=[{key:"chamber",source:[0,0,42,35],quad:quad(CHAMBER),alpha:1},{key:"track",source:printerTrackCell(d.layer),quad:quad(TRACK),alpha:1},{key:"lamp",source:printerLampCell(d.done),quad:quad(LAMP),alpha:1}];compilePackedCommands(commands,samplePlan,v.projection,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,buffer);gl.drawArraysInstanced(gl.TRIANGLES,0,6,3);return {actual:readGL(v),seeded};}
 async function projections(phase,latest,wall){for(const [label,w,h,dpr] of [["desktop",1920,1080,1],["compact",390,844,2],["high-dpr",1920,989,2]]){
  const view=measurePrivateBootView({w,h,dpr}).view,p=view.projection;printerGridBudget(p);
  const [back,bg]=canvas(view.width,view.height);bg.setTransform(p[0],0,0,p[1],p[2],p[3]);for(const z of planes)bg.drawImage(z.im,...z.rect);reference.width=view.width;reference.height=view.height;
  const expected=original(latest.t,wall,p,latest.reduced,back),{actual,seeded}=draw(view,latest,back);
  // Backing is opaque in original world support; compare bounded projected
  // rectangle to avoid diluting the metric with irrelevant screen pixels.
  const x=Math.floor(grid[0]*p[0]+p[2]),y=Math.floor(grid[1]*p[1]+p[3]),rw=Math.ceil(grid[2]*p[0])+2,rh=Math.ceil(grid[3]*p[1])+2,cut=[x,y,rw,rh],a=crop(expected,view.width,cut),b=crop(actual,view.width,cut);
  let outside=0;for(let i=0;i<actual.length;i+=4){const z=i/4,xx=z%view.width,yy=Math.floor(z/view.width);if(xx<x||xx>=x+rw||yy<y||yy>=y+rh)outside=Math.max(outside,Math.abs(actual[i]-seeded[i]),Math.abs(actual[i+1]-seeded[i+1]),Math.abs(actual[i+2]-seeded[i+2]),Math.abs(actual[i+3]-seeded[i+3]));}
  const d=diff(a,b),strict=outside===0&&d.rgb<=1&&d.alpha===0,descriptive=outside===0&&d.mean<=4&&d.p95<=20&&d.gt24<=Math.ceil(rw*rh*.05)&&d.max<=80;
  projectionRecords.push({phase,label,view:[view.width,view.height],projection:p,cut,diff:d,outside,passed:strict,descriptive});
 }
 reference.width=83;reference.height=107;
 }
 for(let layer=1;layer<=steps[index];layer++){
  const wall=START+duration*(layer===steps[index]?1.001:(layer+.1)/steps[index]);for(let k=0;k<3;k++)gridCheck(layer,layer+k*.17,wall,k===1);
  if(layer===Math.floor(steps[index]/2)||layer===steps[index])await projections(layer===steps[index]?"complete":"active",source.snapshot().current,wall);
 }
 need(storage.reads===1&&storage.writes===1&&storage.v===saved&&localStorage.getItem(KEY)===saved,"One document job preserved");
 for(const z of planes)z.im.close();gl.deleteTexture(tex);gl.deleteBuffer(vbo);gl.deleteVertexArray(vao);gl.deleteProgram(program);source.dispose();
 return {index,model:names[index],records,projectionRecords,sourceGridPassed:records.every(r=>r.diff.changed===0),projectionPassed:projectionRecords.every(r=>r.passed),storage:{reads:storage.reads,writes:storage.writes},maxPaintMsDiagnostic:maxPaint,actualNormalRoute:false,physicalVerified:false};
}
window.__PRINTER_GRID_ACTUAL=run;


window.__PRINTER_GRID_ROUTE=async()=>{
 const manifest=JSON.parse(new TextDecoder().decode(await bytes("frozen-art-manifest.json","2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"))),rows=new Map(manifest.files.map(r=>[r.destination,r]));
 const r=rows.get("test/world.json"),map=JSON.parse(new TextDecoder().decode(await bytes(r.destination,r.sha256,r.bytes))),mr=rows.get("test/printer-hit.bin"),mask=await bytes(mr.destination,mr.sha256,mr.bytes);
 const control=document.createElement("button");control.id="printer-grid-control";control.style.cssText="position:fixed;left:975px;top:577px;width:81px;height:105px;opacity:0;pointer-events:none";document.body.append(control);
 const storage={v:JSON.stringify({index:0,start:START}),reads:0,writes:0,getItem(){this.reads++;return this.v;},setItem(k,v){this.writes++;this.v=v;}};
 const source=createPrinterGridSource({map,maskBytes:mask,storage,control,hidden:()=>document.hidden,detachedStatus:false});
 const scene=document.querySelector("canvas");scene.width=1344;scene.height=862;scene.style.cssText="position:fixed;left:0;top:0;width:1344px;height:862px";
 let wall=START+600000,downs=0,keys=0;source.advance(F({revision:1,t:0,wallMs:wall,reduced:false,visible:true}));
 const [x,y,w,h]=map.boxes.printer;let target=null;for(let yy=y+1;yy<y+h&&!target;yy++)for(let xx=x+1;xx<x+w;xx++)if(source.hit([xx,yy],1)){target=[xx,yy];break;}
 need(target,"Exact original mask target");
 // Isolated trusted-input contract witness, NOT normal native ingress.
 scene.addEventListener("pointerdown",e=>{if(!e.isTrusted||!e.isPrimary||e.button!==0||document.hidden)return;if(source.hit([e.clientX,e.clientY],1)){source.toggle(wall);downs++;}});
 control.addEventListener("keydown",e=>{if(!e.isTrusted||document.hidden)return;if(e.key==="Escape"){source.closeStatus();return;}if(e.repeat||!["Enter"," "].includes(e.key))return;e.preventDefault();e.stopPropagation();source.toggle(wall);keys++;});
 const status=document.querySelector("#printer-status");
 window.__PRINTER_GRID_ROUTE_SNAPSHOT=()=>({downs,keys,expanded:control.getAttribute("aria-expanded"),hidden:status.hidden,value:status.value,reads:storage.reads,writes:storage.writes,model:control.dataset.printModel});
 return target;
};
// Source-only exact command/cadence proof against unmodified original c75
// monitor controller intercepted with a reference recorder (not runtime Canvas).
// No browser/GPU pixels, timing, or release qualification.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createMonitorMotion,monitorBox,monitorRegions,monitorHit} from "../labs/world/monitor-motion.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {compileShapeCommands,SHAPE_STRIDE,MAX_CLIP_EDGES,colorPremultiplied} from "../labs/world/gpu-native-shapes.js";
import {monitorTargetCommands,createMonitorNativeController,createMonitorRoomOwner,MONITOR_CAPABILITIES,MONITOR_SLOT,MONITOR_MAX_TARGET_COMMANDS,MONITOR_SOURCE_SHA} from "../labs/world/native-monitor-provider.js";
import {rackDot,rackStrength,rackCommands,createRackGpuActor,RACK_SIZE} from "../labs/world/server-rack-gpu.js";
import {SERVER_RACK_SEPARATE,assertNoRackInFrozenC75} from "../labs/world/server-rack-native-contract.js";
const read=p=>readFileSync(p),hash=(b,alg="sha256")=>createHash(alg).update(b).digest("hex");
const blob=b=>hash(Buffer.concat([Buffer.from("blob "+b.length+"\0"),b]),"sha1");
const map=JSON.parse(read("labs/world/art/frozen-c75/world.json"));
assert.equal(hash(read("assets/layered/desk-monitors.webp")),MONITOR_SOURCE_SHA);
assert.equal(blob(read("labs/world/monitor-motion.js")),"6b745545acf1a8636429b09fbbffcde1b630a7b1");
assert.equal(blob(read("src/rooms/study/monitor-motion.js")),"39a1aa9b2c40e44dcaa0187b123b1f95fc322209");
assert.equal(blob(read("src/rooms/workshop/workshop.js")),SERVER_RACK_SEPARATE.authorBlob);
assert.equal(blob(read("src/engine/render/radial-light.js")),SERVER_RACK_SEPARATE.radialLightBlob);
assert.equal(blob(read("labs/world/server-rack-gpu.js")),SERVER_RACK_SEPARATE.portableActorBlob);
assert.equal(hash(read("labs/world/art/frozen-c75/table-consolidated-2.webp")),SERVER_RACK_SEPARATE.bakedC75TableSHA256);
const shapePath=Object.freeze({"M0 -94H112V3H0Z":[0,-94,112,97],"M311 39H433V159H311Z":[311,39,122,120],"M562 57H683V183H562Z":[562,57,121,126]});
globalThis.Path2D=class {constructor(d){assert.ok(shapePath[d]);this.rect=shapePath[d];}};
const mult=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const q=(m,[x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>[m[0]*u+m[2]*v+m[4],m[1]*u+m[3]*v+m[5]]);
function originalReference(){
 const image={width:771,height:287},ops=[],crops=[],state={m:[1,0,0,1,0,0],alpha:1,color:"#000000",depth:0},stack=[];
 const pen={
  setTransform(...m){state.m=m;},transform(...m){state.m=mult(state.m,m);},translate(x,y){this.transform(1,0,0,1,x,y);},
  save(){stack.push({...state,m:state.m.slice()});},
  restore(){const prev=stack.pop();assert.ok(prev);for(let n=state.depth;n>prev.depth;n--)ops.push({kind:"clip-pop"});Object.assign(state,prev);},
  clip(p){const a=q(state.m,p.rect);ops.push({kind:"clip-push",corners:[[a[0],a[1]],[a[2],a[3]],[a[6],a[7]],[a[4],a[5]]]});state.depth++;},
  set fillStyle(c){state.color=c;},get fillStyle(){return state.color;},
  set globalAlpha(a){state.alpha=a;},get globalAlpha(){return state.alpha;},
  createLinearGradient(x,y,u,v){return {start:[x,y],end:[u,v],stops:[],addColorStop(p,c){this.stops.push([p,c]);}};},
  fillRect(...rect){const grad=typeof state.color==="object"?{start:state.color.start,end:state.color.end,stops:state.color.stops}:null;ops.push({kind:"shape",shape:grad?"linear":"rect",rect,matrix:state.m.slice(),color:grad?null:state.color,gradient:grad,alpha:state.alpha});},
  clearRect(){ops.length=0;},
  drawImage(im,...args){assert.equal(im,image);assert.equal(args.length,8);ops.push({kind:"sprite",source:args.slice(0,4),quad:q(state.m,args.slice(4)),alpha:state.alpha});}
 };
 const actor=createMonitorMotion(image,{makeCanvas:(width,height)=>({width,height,getContext:()=>pen})});
 return {actor,ops,crops,paint(){crops.length=0;actor.paint({drawImage(surface,...args){assert.equal(surface.width,514);assert.equal(surface.height,191);crops.push(args);}});return crops;}};
}
function normalize(c){
 if(c.kind==="clip-push")return {kind:c.kind,corners:c.scope.intersection[0]};
 if(c.kind==="clip-pop")return {kind:c.kind};
 if(c.kind==="shape")return {kind:c.kind,shape:c.shape,rect:c.rect,matrix:c.matrix,color:c.color,gradient:c.gradient,alpha:c.alpha};
 return {kind:"sprite",source:c.source,quad:c.quad,alpha:c.alpha};
}
function compare(a,b){if(typeof a==="number"&&typeof b==="number"){assert.ok(Math.abs(a-b)<1e-10,JSON.stringify([a,b]));return;}
 if(a&&b&&typeof a==="object"&&typeof b==="object"){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k]);return;}assert.equal(a,b);}
const scene=createNativeScenePlan(map),idx=scene.findIndex(x=>x.key===MONITOR_SLOT);
assert.ok(idx>0);assert.equal(scene[idx-1].id,"base-consolidated-0");assert.equal(scene[idx].band,"base");
assert.equal(assertNoRackInFrozenC75(map).eligible,false);assert.ok(!scene.some(s=>s.id==="server-rack"));
let cases=0,maxTarget=0;
for(let i=0;i<800;i++){
 const t=(i*1.72391)%39.6,activation=i%3===0?t-Math.min(t,.02+(i%70)/50):-10;
 const original=originalReference();if(activation!==-10)original.actor.activate(activation);
 original.actor.update(t,false);const native=monitorTargetCommands(t,activation);
 compare(native.map(normalize),original.ops);assert.ok(native.length<=MONITOR_MAX_TARGET_COMMANDS);maxTarget=Math.max(maxTarget,native.length);cases++;
 // Shape command quads include original author-affine support margin.
 for(const c of native.filter(c=>c.kind==="shape")){const [x,y,w,h]=c.rect;compare(c.quad,q(c.matrix,[x-1,y-1,w+2,h+2]));}
}
const native=createMonitorNativeController(map,{capabilities:MONITOR_CAPABILITIES,textureSizes:{deskMonitors:[771,287]}}),ref=originalReference();
let current=null,priorRev=0,changed=0;
for(let i=0;i<=600;i++){
 const t=i/60,still=i>=300&&i<360;
 if(i===40||i===200||i===420){ref.actor.activate(t);assert.equal(native.activate(t,still),true);}
 ref.actor.update(t,still);const row=native.update({visible:true,t,reduced:still});assert.equal(native.snapshot().revision,ref.actor.snapshot().revision);
 if(still){assert.equal(row.commands.length,0);assert.equal(ref.paint().length,0);}
 else{
  assert.equal(row.commands.length,3);const crops=ref.paint();assert.equal(crops.length,3);
  for(let k=0;k<3;k++){const c=row.commands[k];assert.equal(c.commands,row.commands[0].commands);assert.equal(c.revision,native.snapshot().revision);assert.equal(c.width,514);assert.equal(c.height,191);assert.equal(c.stencil,true);compare(c.source,crops[k].slice(0,4));compare(c.quad,q([1,0,0,1,0,0],crops[k].slice(4)));}
  if(native.snapshot().revision===priorRev&&current)assert.equal(row,current);else{compare(row.commands[0].commands.map(normalize),ref.ops);changed++;}
 }
 priorRev=native.snapshot().revision;current=row;
}
assert.throws(()=>native.update({visible:false,t:11,reduced:false}),/Hidden/);
assert.throws(()=>createMonitorNativeController(map,{capabilities:["sprite","shape"],textureSizes:{deskMonitors:[771,287]}}),/missing monitor native capability/);
assert.throws(()=>createMonitorNativeController(map,{capabilities:MONITOR_CAPABILITIES,textureSizes:{deskMonitors:[1,2]}}),/Missing exact/);
for(let x=870;x<=1110;x+=3)for(let y=285;y<=385;y+=3)assert.equal(native.hit(x,y),monitorHit(x,y));
const room=createMonitorRoomOwner({map,assets:{textureSizes:{deskMonitors:[771,287]}},capabilities:MONITOR_CAPABILITIES});
room.initialize({clock:{t:0,reduced:false,visible:true}});const initial=room.snapshot();assert.equal(initial.slots[MONITOR_SLOT].commands.length,3);
assert.equal(room.activate("monitor","desk-monitors",{}, {clock:{t:.01,reduced:false}}),true);room.advance({clock:{t:.01,reduced:false,visible:true}});assert.ok(room.snapshot().revision>initial.revision);
assert.equal(room.activate("other","desk-monitors",{}, {clock:{t:.02,reduced:false}}),false);
const lin=monitorTargetCommands(1).find(c=>c.shape==="linear"),data=new Float32Array(SHAPE_STRIDE),edges=new Float32Array(MAX_CLIP_EDGES*4);
assert.throws(()=>compileShapeCommands([lin],[1,1,0,0],data,edges),/Unsupported shape linear/);
assert.equal(compileShapeCommands([lin],[1,1,0,0],data,edges,{allowLinear:true}),0);assert.equal(data[14],4);compare(Array.from(data.slice(30,34)),[...lin.gradient.start,...lin.gradient.end]);
for(const [i,c] of colorPremultiplied(lin.gradient.stops[0][1]).entries())assert.ok(Math.abs(data[18+i]-c)<1e-7);
assert.throws(()=>compileShapeCommands([{...lin,gradient:{...lin.gradient,end:lin.gradient.start}}],[1,1,0,0],data,edges,{allowLinear:true}),/Unsupported native linear gradient/);
// Exact old compiler row/edge digest from unmodified a71c473b... source,
// repeated with both optional modes to protect all existing shape encodings.
const legacy=Array.from({length:97},(_,i)=>{const rect=[i/7,i*.25,5+i%3,4+i%7],shape=["rect","roundRect","ellipse","radial"][i%4],stroke=i%3*.2,margin=stroke/2+1,[x,y,w,h]=rect,quad=[x-margin,y-margin,x+w+margin,y-margin,x-margin,y+h+margin,x+w+margin,y+h+margin],clip=i%5===0?[[[0,0],[200,0],[200,200],[0,200]]]:null;
return {kind:"shape",shape,rect,quad,radius:shape==="roundRect"?1:0,stroke,color:"#34cf98a0",alpha:.7,clip,gradient:shape==="radial"?{x:x+w/2,y:y+h/2,r:2,stops:[[0,"#ffffff"],[.63,"#34cf9855"],[1,"#34cf9800"]]}:null};});
for(const allowLinear of [false,true]){const d=new Float32Array(97*SHAPE_STRIDE),e=new Float32Array(MAX_CLIP_EDGES*4);assert.equal(compileShapeCommands(legacy,[1.4,.9,10,-2],d,e,{allowLinear}),4);assert.equal(hash(Buffer.concat([Buffer.from(d.buffer),Buffer.from(e.buffer)])),"f73fb07ddd924ff0089759b987d69d4de2d7d292829d34b0ee99844b6a4dc5ab");}
// Existing explicit portable rack source, independent actual authored callback.
const workshop=read("src/rooms/workshop/workshop.js").toString();
const body=workshop.match(/labPart\('server-rack',[\s\S]*?effect:\(t,a\)=>\{([\s\S]*?)\n \}\},c=>/)[1];
const author=new Function("t","a","halo","sin",body);
for(let i=0;i<500;i++){const t=i*.317,a=i%5===0?.01:Math.min(100,i*.2),dots=[];author(t,a,(...v)=>dots.push(v),Math.sin);assert.equal(dots.length,12);
 for(let j=0;j<12;j++){compare(dots[j].slice(0,3),rackDot(j));assert.equal(dots[j][3],"#68e7df");compare(dots[j][4],rackStrength(t,a,j));}
 for(const c of rackCommands(t,a)){assert.ok(c.source[0]+c.source[2]<=RACK_SIZE[0]&&c.source[1]+c.source[3]<=RACK_SIZE[1]);}
}
const rack=createRackGpuActor();assert.equal(rack.activateOwned(1,{owner:"other",trusted:true,visible:true,reduced:false}),false);
assert.equal(rack.activateOwned(1,{owner:"server-rack",trusted:true,visible:true,reduced:false}),true);
assert.equal(rack.update({time:1,ms:1000,visible:true}).serial,1);assert.equal(rack.update({time:1,ms:1000,visible:false}),null);
assert.equal(SERVER_RACK_SEPARATE.eligible,false);
console.log(JSON.stringify({monitorSourcePoses:cases,controllerFrames:601,monitorChangedRevisions:changed,maxTarget,sourceRackPoses:500,sourceOnly:true,nativeBrowser:false,physicalDevice:false,serverRackInC75:false,releaseQualified:false}));

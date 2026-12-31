// Exact authored decorative streak geometry, integrated scope and clock.
import assert from "node:assert/strict";
import fs from "node:fs";import crypto from "node:crypto";
import {decorativeAmbientCommands,createDecorativeAmbientRoom,DECORATIVE_AMBIENT_MAX} from "../labs/world/native-decorative-ambient.js";
import {drawNativeRocket,ROCKET_CROP,AMBIENT_HZ} from "../labs/world/native-small-motion.js";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {compileShapeCommands,SHAPE_STRIDE,MAX_CLIP_EDGES} from "../labs/world/gpu-native-shapes.js";
const mapBytes=fs.readFileSync("labs/world/art/frozen-c75/world.json");
assert.equal(crypto.createHash("sha256").update(mapBytes).digest("hex"),"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0");
const map=JSON.parse(mapBytes),box=map.boxes["rocket-thruster"],[cx,cy,cw,ch]=ROCKET_CROP;
const toWorld=([x,y])=>[box[0]+(x-cx)*box[2]/cw,box[1]+(y-cy)*box[3]/ch];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+" != "+b),near2=(a,b)=>a.forEach((v,i)=>near(v,b[i]));
const project=([a,b,c,d,e,f],[x,y])=>[a*x+c*y+e,b*x+d*y+f];
function literal(time){
 let alpha=1,m=[1,0,0,1,0,0],stack=[],path=[],strokes=[],halo=null;
 function mul([a,b,c,d,e,f]){const[A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];}
 const g={save(){stack.push([m.slice(),alpha])},restore(){[m,alpha]=stack.pop()},translate(x,y){mul([1,0,0,1,x,y])},rotate(a){mul([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0])},
 beginPath(){path=[]},lineTo(x,y){path.push(project(m,[x,y]))},stroke(){assert.equal(g.lineCap,"round");assert.equal(path.length,2);strokes.push({path,width:g.lineWidth,color:g.strokeStyle,alpha})},
 createRadialGradient(x,y,r,u,v,R){assert.equal(x,u);assert.equal(y,v);assert.equal(r,0);const a={center:project(m,[x,y]),radius:R,stops:[],addColorStop(v,c){this.stops.push([v,c]);}};return a},
 fillRect(){halo={...g.fillStyle,alpha}},get globalAlpha(){return alpha},set globalAlpha(v){alpha=v}};
 drawNativeRocket(g,time);assert.equal(stack.length,0);return {strokes,halo};
}
// Exact geometric crop margin independent of elapsed time:
// original authored support has endpoints in x[-145.4,-8], |y|<=8.55;
// after source rotate -0.25 and translate, minimum x>130, max x<280,
// y stays 69..125 including the .65 cap. Halo radius 24 centered near
// (264.31,81.47), wholly inside crop. Counters below sample all phases.
const [bx,by,bw,bh]=box,buff=new Float32Array(DECORATIVE_AMBIENT_MAX*SHAPE_STRIDE),edges=new Float32Array(MAX_CLIP_EDGES*4);
let min=Infinity;
for(let n=0;n<240;n++){
 const time=n/AMBIENT_HZ,a=decorativeAmbientCommands(box,time),ref=literal(time);
 assert.equal(a.length,11);assert.equal(ref.strokes.length,10);
 for(let i=0;i<10;i++){
  const s=a[i],r=ref.strokes[i],len=Math.hypot(r.path[1][0]-r.path[0][0],r.path[1][1]-r.path[0][1]);
  assert.equal(s.shape,"roundRect");assert.equal(s.kind,"shape");assert.equal(s.color,r.color);near(s.alpha,r.alpha);near(s.radius,r.width/2);near2(s.rect,[-r.width/2,-r.width/2,len+r.width,r.width]);
  near2(project(s.matrix,[0,0]),toWorld(r.path[0]));near2(project(s.matrix,[len,0]),toWorld(r.path[1]));
  for(const [x,y] of r.path)min=Math.min(min,x-cx-r.width/2,cx+cw-x-r.width/2,y-cy-r.width/2,cy+ch-y-r.width/2);
 }
 const h=a[10];assert.equal(h.shape,"radial");near(h.alpha,ref.halo.alpha);near(h.gradient.r,ref.halo.radius);near2(project(h.matrix,[h.gradient.x,h.gradient.y]),toWorld(ref.halo.center));assert.deepEqual([h.gradient.stops[0],h.gradient.stops[2]],ref.halo.stops);
 assert.equal(compileShapeCommands(a,[1,1,0,0],buff,edges),0);assert.ok(a.every(s=>s.quad.every(Number.isFinite)));
}
assert.ok(min>5);assert.deepEqual(decorativeAmbientCommands(box,null),[]);
const baseline=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true}),A=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeDecorativeAmbient:true});
assert.equal(baseline.fixture.slotKeys.length,37);assert.equal(A.fixture.slotKeys.length,38);assert.equal(A.fixture.excludedSlotKeys.length,22);
assert.deepEqual(A.fixture.slotKeys.filter(k=>k!=="effect:rocket-thruster"),baseline.fixture.slotKeys);assert.deepEqual(A.fixture.inputKeys,baseline.fixture.inputKeys);assert.equal(A.pointerOwner,baseline.pointerOwner);
assert.deepEqual(validateNativeWorldAssembly(A).routes,validateNativeWorldAssembly(baseline).routes);
assert.equal(A.effects["rocket-thruster"].owner,"decorative-ambient");assert.equal(A.fixture.slotKeys.indexOf("effect:rocket-thruster"),A.fixture.slotKeys.indexOf("plate:base-consolidated-0")+1);assert.ok(A.fixture.excludedSlotKeys.includes("effect:lab-puppy"));assert.ok(!A.fixture.routes.includes("puppy"));
const room=createDecorativeAmbientRoom({map,slotKeys:{"decorative-ambient":["effect:rocket-thruster"]}});
const ctx=(revision,t,reduced=false)=>({clock:{revision,t,reduced}});
room.initialize(ctx(1,0));const first=room.snapshot();room.advance(ctx(2,.016));assert.equal(room.snapshot().slots["effect:rocket-thruster"].commands,first.slots["effect:rocket-thruster"].commands);room.advance(ctx(3,.06));assert.equal(room.snapshot().state.time,.05);assert.notDeepEqual(room.snapshot().slots["effect:rocket-thruster"].commands,first.slots["effect:rocket-thruster"].commands);
room.advance(ctx(4,.07,true));assert.deepEqual(room.snapshot().slots["effect:rocket-thruster"],{commands:[],inactive:"original reduced-motion hide"});assert.equal(room.wantsFrame({reduced:true}),false);assert.throws(()=>room.advance(ctx(4,.1)),/Duplicate/);room.advance(ctx(5,.1));assert.equal(room.snapshot().state.time,.1);
console.log(JSON.stringify({sourceOnly:true,samples:240,strokeGeometryMatches:2400,haloMatches:240,minimumSampledCropMargin:min,sourceAssetsAdded:0,maxCommands:11,selected:38,held:22,puppyInteractionHeld:true,fullWorld:false,performanceMeasured:false}));

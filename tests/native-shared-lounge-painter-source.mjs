// Paint-only source contract test. Exact canonical input bytes, original
// authored controllers and path callbacks. No browser/performance assertion.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createNativeSharedLoungePainter,exactRoundLineStroke} from "../labs/world/native-shared-lounge-painter.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeVectorRecorder,createNativePath} from "../labs/world/native-vector-recorder.js";
import {createLoungeCat,petGeometry,paintPetGlove,paintPetArm} from "../labs/world/lounge-cat.js";
import {createWorldMugs,paintMugProps} from "../labs/world/mugs.js";
import {mugs,mugPose} from "../labs/world/mug-motion.js";
import {beanbagSeat} from "../src/player/interactions/seats.js";
import {drawCatSleepMarks} from "../src/rooms/lounge/cat-sleep.js";
import {spriteTokens,createSpriteRecorder} from "../labs/world/gpu-command-stream.js";
import {colorPremultiplied} from "../labs/world/gpu-native-shapes.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path),b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),r.sha256);return b;}
const map=JSON.parse(bytes("worldMap"));
const textureKeys=["beanbag","cat","coffee-table","table-clean-left","table-clean-right","cup-left","cup-right","playerCompact"];
const textureSizes=Object.fromEntries(textureKeys.map(k=>{bytes(k);return [k,rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions];}));
const caps=["sprite","shape","sprite-parent-clip","native-ordered-compound-stencil","native-round-segment-stroke-union"];
const painter=createNativeSharedLoungePainter({map,textureSizes,capabilities:caps}),bare=createNativeSharedLoungePainter({map,textureSizes,capabilities:["sprite","shape"]});
const tokens=spriteTokens(textureSizes);
const freeze=f=>Object.freeze(structuredClone(f));
function frame(t,p=null,sip=null,still=false,bag=[1,1],menu=false){
 return freeze({t,petPose:p,sipPose:sip,deskPose:null,reduced:still,bagScale:bag,menuOpen:menu,
  catLayer:!!p&&p.seatKind==="sofa"&&(p.kind==="petting"||p.kind==="seated"||p.kind==="landing"&&p.seated),
  bagLayer:!!p&&p.seatKind==="beanbag"&&p.seated,ordinary:!p&&!sip,band:"front",hand:petGeometry(p,map.boxes.cat,still)});
}
function vec(fn){const g=createNativeVectorRecorder();g.lineCap="butt";g.lineJoin="miter";fn(g);return g.finish();}
const count=(v,key)=>v.passes.flatMap(p=>p.commands).filter(c=>c.key===key).length;
const pass=(d,k)=>d.passes.find(v=>v.name===k);
let bagFrames=0,catFrames=0,mugFrames=0,sleepFrames=0,zPaths=0,heldMug=0,heldCat=0,heldSleep=0,readyCat=0,readyMug=0,readySleep=0,sourcePathChecks=0;
function heldCheck(f,d){const out=painter.paint(f,[d.key]);assert.equal(Object.hasOwn(out,d.key),d.complete);if(!d.complete){assert.equal(d.commands.length,0);assert(d.held.length);}}
for(const reduced of [false,true]){
 const cat=createLoungeCat(map.boxes.cat);cat.sitAt(beanbagSeat,[245,449],-1.2,0,reduced,false,[228,440]);
 for(let i=0;i<=60;i++){
  const t=i/60,p=cat.update(t),f=frame(t,p,null,reduced,cat.bagScale(t)),d=painter.describe(f,"effect:beanbag");
  assert(d.complete);assert.equal(count(d,"beanbag"),1);assert.equal(count(d,"playerCompact"),f.bagLayer?1:0);assert.equal(d.passes[0].name,"beanbag");heldCheck(f,d);bagFrames++;
 }
 for(const side of ["left","right"]){
  const c=createLoungeCat(map.boxes.cat),[x,y,w,h]=map.boxes.cat;c.sit([x+w*(side==="left"?.2:.8),y+h*.5],-.7,0,reduced);
  for(let i=0;i<=240;i++){
   const t=i/60,p=c.update(t),f=frame(t,p,null,reduced,c.bagScale(t)),d=painter.describe(f,"effect:cat");
   assert.equal(count(d,"cat"),1);assert(pass(d,"cat").commands[0].parentLocal.length===8);
   if(f.catLayer){
    const names=d.passes.map(v=>v.name);assert.deepEqual(names,p.side==="right"?["cushion-contact","avatar","pet-arm","cat","pet-glove-heart"]:["cushion-contact","cat","avatar","pet-arm","pet-glove-heart"]);
    assert.equal(count(d,"playerCompact"),1);
    assert.deepEqual(pass(d,"pet-arm").source,vec(g=>paintPetArm(g,f.hand)));
    assert.deepEqual(pass(d,"pet-glove-heart").source,vec(g=>paintPetGlove(g,f.hand,{Path:createNativePath})));sourcePathChecks+=2;
    if(f.hand?.reach){assert(!d.complete);assert(d.held.includes("native-dynamic-path-stroke"));assert(d.held.includes("native-svg-path-fill"));}
   }
   assert.equal(bare.describe(f,"effect:cat").complete,false); // exact parent clip required
   if(d.complete)readyCat++;else heldCat++;heldCheck(f,d);catFrames++;
  }
 }
 for(const m of mugs){
  for(let i=0;i<240;i++){
   const t=i/60,p=mugPose(m,map.boxes["coffee-table"],map.mediaMasks["coffee-table"].size,map.mugs[m.name].rear,t,reduced,[m.center[0]-45,m.center[1]+25]);
   if(p.done)break;
   const f=frame(t,null,p,reduced),d=painter.describe(f,"effect:coffee-table");
   assert.deepEqual(d.passes.map(v=>v.name),p.reach?["avatar","coffee-table","sip-arm","sip-cup","sip-glove"]:["avatar","coffee-table"]);
   assert.equal(count(d,"playerCompact"),1);
   assert.equal(count(d,p.holding?"table-clean-"+p.name:"coffee-table"),1);
   assert.equal(count(d,"cup-"+p.name),p.reach&&p.holding?1:0);
   if(p.reach){
    assert.deepEqual(pass(d,"sip-arm").source,vec(g=>paintMugProps(g,p,tokens,{Path:createNativePath,part:"arm"})));
    assert.deepEqual(pass(d,"sip-glove").source,vec(g=>paintMugProps(g,p,tokens,{Path:createNativePath,part:"glove"})));sourcePathChecks+=2;
    assert(!d.complete&&d.held.includes("native-dynamic-path-stroke")&&d.held.includes("native-svg-path-fill"));
   }else assert(d.complete);
   if(d.complete)readyMug++;else heldMug++;heldCheck(f,d);mugFrames++;
  }
 }
 for(let i=0;i<=216;i++){
  const t=i/60,f=frame(t,null,null,reduced),d=painter.describe(f,"effect:cat-dreams"),box=map.boxes["cat-dreams"];
  const source=vec(g=>{g.translate(box[0],box[1]);g.scale(box[2]/48,box[3]/55);drawCatSleepMarks(g,t,{still:reduced,petting:false});});
  assert.deepEqual(pass(d,"sleep-marks").source,source);sourcePathChecks++;
  for(const c of source){
   if(c.alpha===0)continue;
   const stroke=exactRoundLineStroke(c,box,[48,55]);
   if(!stroke){assert(!d.complete);assert(c.ops.some(x=>x.kind==="quadraticCurveTo"));continue;}
   const [sx,sy,ox,oy]=stroke.sourceToWorld,[a,b,cx,cy,ex,ey]=c.matrix;
   let j=0,prior=null;for(const q of c.ops){const [x,y]=q.args,p=[a*x+cx*y+ex,b*x+cy*y+ey];if(q.kind==="moveTo"){prior=p;continue;}const [u,v,w,z]=stroke.segments[j++];assert(Math.hypot(u*sx+ox-prior[0],v*sy+oy-prior[1],w*sx+ox-p[0],z*sy+oy-p[1])<1e-9);prior=p;}
   assert.deepEqual(stroke.premul,colorPremultiplied(c.color,c.alpha));assert(Math.abs(stroke.width-c.lineWidth)<1e-9);zPaths++;
  }
  if(d.complete)readySleep++;else heldSleep++;heldCheck(f,d);sleepFrames++;
 }
}
// Original default source mugs path still executes all operations; split
// vector/sprite descriptors from same callback, no private motion state.
const m=mugs[0],p=mugPose(m,map.boxes["coffee-table"],map.mediaMasks["coffee-table"].size,map.mugs[m.name].rear,1,false,[450,470]);
assert(p.reach);
function trace(){
 const events=[],stack=[];let m=[1,0,0,1,0,0],path=[],style={globalAlpha:1,lineCap:"butt",lineJoin:"miter",lineWidth:1,fillStyle:"#000",strokeStyle:"#000"};
 const mul=([a,b,c,d,e,f])=>{const [A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
 const paint=(kind,v)=>events.push(structuredClone({kind,v,m,style:kind==="stroke"?{globalAlpha:style.globalAlpha,color:style.strokeStyle,lineWidth:style.lineWidth,lineCap:style.lineCap,lineJoin:style.lineJoin}:kind==="fill"?{globalAlpha:style.globalAlpha,color:style.fillStyle}:{globalAlpha:style.globalAlpha}}));
 const g={save(){stack.push([m.slice(),{...style}]);},restore(){[m,style]=stack.pop();},translate(x,y){mul([1,0,0,1,x,y]);},scale(x,y){mul([x,0,0,y,0,0]);},rotate(a){mul([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);},beginPath(){path=[];},moveTo(...a){path.push(["M",...a]);},quadraticCurveTo(...a){path.push(["Q",...a]);},fill(q){paint("fill",q??path);},stroke(q){paint("stroke",q??path);},drawImage(s,...a){paint("image",[s.key,...a]);}};
 for(const k of Object.keys(style))Object.defineProperty(g,k,{get:()=>style[k],set:v=>{style[k]=v;}});
 return {g,events};
}
globalThis.Path2D=createNativePath;const a=trace(),b=trace(),c=trace();
createWorldMugs(a.g,map,tokens,new Uint8Array(),{matches:false},{fixed:true,clock:()=>0,begin(){},finish(){}}).paintProps(p);
paintMugProps(b.g,p,tokens);
for(const part of ["arm","cup","glove"])paintMugProps(c.g,p,tokens,{Path:createNativePath,part});
assert.deepEqual(a.events,b.events);assert.deepEqual(a.events,c.events);
const menu=frame(.5,null,p,false,[1,1],true),d=painter.describe(menu,"effect:coffee-table");assert(d.complete&&count(d,"playerCompact")===0&&d.passes.length===1);
const absent=painter.describe(frame(2),"hook:avatar-locator/tree");assert(absent.complete&&absent.inactive);
const active=painter.describe(frame(2),"hook:avatar-locator/front");assert(active===null); // locator only authored tree/sofa/table slots
console.log(JSON.stringify({bagFrames,catFrames,mugFrames,sleepFrames,zPaths,sourcePathChecks,readyCat,heldCat,readyMug,heldMug,readySleep,heldSleep,fullNativeLoungeQualified:false}));

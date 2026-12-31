// Exact c75 chair source/controller/ordered sprite oracle. No real GPU or
// visual performance claim. Current frozen atlas preserves original texture
// at all 96 swivel headings; shared owner integration still needs browser.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createDeskMotion} from "../labs/world/desk-motion.js";
import {deskFrame,deskCompactDraw} from "../labs/world/desk-atlas.js";
import {drawHeading,createPlayerHeading} from "../labs/world/player-atlas.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {monitorHit} from "../labs/world/monitor-motion.js";
import {createSceneGeometry} from "../src/engine/scene/placement-data.js";
import {frontGap} from "../src/engine/core/scene-space.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {createNativeDeskController,createNativeDeskRenderer,createDeskRoomOwner,nativeDeskBindings,deskAvatarEmission,DESK_EFFECT_SLOT,DESK_OCCLUDED_SLOT,DESK_TEXTURES,DESK_NATIVE_BOX,DESK_TEXTURE_SHA,DESK_MASK_SHA,DESK_PLAYER_SHA} from "../labs/world/native-desk-provider.js";
const read=p=>readFileSync(p),hash=(b,alg="sha256")=>createHash(alg).update(b).digest("hex"),blob=b=>hash(Buffer.concat([Buffer.from("blob "+b.length+"\0"),b]),"sha1");
const pins={
 "src/player/interactions/desk.js":"8138659d7749ff524cdb1ae859007bc09b22529b",
 "src/player/models/desk-chair.js":"854fd66cb0330d3dfb0fae15060a25b4080a1d77",
 "src/player/motion/math.js":"b641728212f7b912a304153e20026c4da95afc0a",
 "labs/world/desk-motion.js":"b0569002c92dcf7f3f6b3ee8084b90dd134a568b",
 "labs/world/desk-atlas.js":"dcf7bbb3f01747a0235f5813f44fd0cc1e5e3a45",
 "labs/world/player-atlas.js":"392a311d66b33399f0b8e9ae18e06c517c2181f5",
 "labs/world/sprite-hit.js":"92b5f0b51de88a9f97a04a9f989ef339081fcc85",
 "labs/world/kitchen-gpu-scene.js":"9dd5ad3041907257078ea577fa68ea787d11bcba",
 "labs/world/world.js":"cdb17facfa5a3fd5f786e3a761fbf4ba0480cc99"
};
for(const [p,h] of Object.entries(pins))assert.equal(blob(read(p)),h,p);
const art="labs/world/art/frozen-c75/",map=JSON.parse(read(art+"world.json")),mask=new Uint8Array(read(art+"desk-hit.bin"));
assert.equal(hash(mask),DESK_MASK_SHA);assert.equal(hash(read(art+"desk-compact.png")),DESK_TEXTURE_SHA);assert.equal(hash(read(art+"player-compact.webp")),DESK_PLAYER_SHA);
const source=read("labs/world/world.js").toString(),origin=source.indexOf("function behind("),end=source.indexOf("function paintTree",origin);
assert.ok(origin>0&&end>origin);const {depthGroups,railPaths}=createSceneGeometry(false);
const authorBand=new Function("map","tree","depthGroups","railPaths","frontGap",source.slice(origin,end)+"return behind;")(map,map.boxes["blossom-sway"],depthGroups,railPaths,frontGap);
const plan=createNativeScenePlan(map),chairIndex=plan.findIndex(s=>s.key===DESK_EFFECT_SLOT),hookIndex=plan.findIndex(s=>s.key===DESK_OCCLUDED_SLOT);
assert.ok(chairIndex>0&&hookIndex===plan.length-1&&plan[chairIndex].band==="base");
assert.equal(plan[hookIndex-1].key,"hook:avatar/front");
const exactModel=(side,a)=>{const d=deskCompactDraw(map.deskCompact.entries[side][deskFrame(a)],DESK_NATIVE_BOX),[x,y,w,h]=d.dest;return {key:"deskCompact",source:d.source,quad:[x,y,x+w,y,x,y+h,x+w,y+h],alpha:1,parentLocal:null};};
function exactRider(p,t,reduced){
 if(!p)return [];
 // Independent source Canvas translate/scale stack recorder. Calls actual
 // original drawHeading, not native sprite recorder.
 let m=[1,0,0,1,0,0],stack=[],out=[];
 const transform=(a,b,c,d,e,f)=>{const[A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
 const ctx={save(){stack.push(m.slice());},restore(){m=stack.pop();},translate(x,y){transform(1,0,0,1,x,y);},scale(x,y){transform(x,0,0,y,0,0);},drawImage(im,sx,sy,sw,sh,x,y,w,h){const q=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>[m[0]*u+m[2]*v+m[4],m[1]*u+m[3]*v+m[5]]);
  out.push({key:"playerCompact",source:[sx,sy,sw,sh],quad:q,alpha:1,parentLocal:null});}};
 const [x,y]=p.point;ctx.save();ctx.translate(x,y);ctx.scale(...p.scale);ctx.translate(-x,-y);
 drawHeading(ctx,{atlas:{},compactEntries:map.playerCompact.entries[p.seated?"seated":"headings"]},p.point,p.heading,t,!reduced);ctx.restore();return out;
}
function compare(a,b){if(typeof a==="number"&&typeof b==="number"){assert.ok(Math.abs(a-b)<1e-10,JSON.stringify([a,b]));return;}
 if(a&&b&&typeof a==="object"&&typeof b==="object"){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))compare(a[k],b[k]);return;}assert.equal(a,b);}
const options={textureSizes:DESK_TEXTURES,hitMask:mask,capabilities:["sprite"]};
let poses=0,chairHeadings=new Set(),occupancy=0,maximumAngle=0,hitChecks=0,coastingCount=0;
function scenario(){
 const reference=createDeskMotion(),native=createNativeDeskController(map,options);
 function start(input){
  const p=input.previous.deskPose?.point??input.previous.sipPose?.point??input.previous.petPose?.point??input.previous.player??input.anchor;
  const ok=reference.start(p,input.heading,input.t,input.t-input.lastTravelAt<.14?input.travel:[0,0],input.reduced,input.anchor);assert.equal(native.start(input),ok);return ok;
 }
 function move(p,t,r=false){reference.move(p,t,r);native.move(p,t,r);}
 function detach(t){reference.detach(t);native.detach(t);}
 function frame(t,reduced=false,menuOpen=false){
  reference.update(t);const ref=reference.snapshot(),n=native.advance({t,reduced,visible:true},{menuOpen});
  compare(n.pose,ref.pose);compare(n.angle,ref.angle);compare(n.omega,ref.omega);assert.equal(n.coasting,ref.coasting);
  if(n.coasting)coastingCount++;
  assert.equal(n.frameIndex,deskFrame(ref.angle));chairHeadings.add(n.frameIndex);maximumAngle=Math.max(maximumAngle,ref.angle);
  const rear=exactModel("rear",ref.angle),front=exactModel("front",ref.angle),rider=menuOpen?[]:exactRider(ref.pose,t,reduced);
  const oc=!!ref.pose?.occlude,chair=n.slots[DESK_EFFECT_SLOT],special=n.slots[DESK_OCCLUDED_SLOT];
  compare(chair.commands,oc?[rear]:[rear,front]);compare(special.commands,oc?[...rider,front]:[]);
  if(!oc)assert.ok(special.inactive);assert.ok(Object.isFrozen(n)&&Object.isFrozen(chair.commands)&&Object.isFrozen(chair.commands[0].source));
  if(ref.pose){
   assert.equal(n.band,authorBand(ref.pose.point));assert.equal(n.deskOwnsAvatar,true);
   const visible=[];
   for(const band of ["tree","sofa","table","rails","front"]){const a=deskAvatarEmission(n,band);assert.ok(a);visible.push(...a.commands);}
   compare(visible,!oc?rider:[]);assert.equal(visible.length+special.commands.filter(c=>c.key==="playerCompact").length,rider.length);occupancy++;
  }else{assert.equal(deskAvatarEmission(n,"front"),null);assert.equal(n.deskOwnsAvatar,false);}
  for(const c of [...chair.commands,...special.commands,...n.rider])assert.equal(c.alpha,1);
  poses++;return n;
 }
 return {native,start,move,detach,frame};
}
const recent={previous:{player:[941,395]},anchor:[990,425],heading:-.72,travel:[18,-12],lastTravelAt:0,t:.01,reduced:false};
{
 const a=scenario();a.frame(0);assert.equal(a.start(recent),true);
 for(let i=1;i<=150;i++)a.frame(.01+i/60);
 const settled=a.frame(2.6);assert.equal(settled.pose.kind,"settled");assert.deepEqual(settled.pose.point,[987,429]);assert.equal(settled.angle,0);
 a.move([991,425],2.62);assert.equal(a.frame(2.62).pose.kind,"settled"); // original <18 anchor tolerance
 const menu=a.frame(2.63,false,true);assert.equal(menu.rider.length,0);assert.equal(menu.slots[DESK_OCCLUDED_SLOT].commands.length,1);
 a.move([1050,450],2.66);
 for(let i=0;i<=60;i++)a.frame(2.66+i/60);
 assert.equal(a.frame(3.8).pose,null);
}
{
 const a=scenario();a.frame(0);assert.equal(a.start(recent),true);
 for(let i=1;i<=60;i++)a.frame(.01+i/60);
 a.move([1035,395],1.03);assert.equal(a.frame(1.03).pose.kind,"push");
 for(let i=0;i<=20;i++)a.frame(1.04+i/60);
 a.move([1070,470],1.39);
 for(let i=0;i<=35;i++)a.frame(1.39+i/60);
 a.detach(2);a.frame(2); // interruption/retarget, same original coast
 assert.equal(a.start({...recent,t:2.01,lastTravelAt:1.6,previous:{player:[1070,470]}}),true);
 for(let i=0;i<=130;i++)a.frame(2.01+i/60);
}
{
 const a=scenario();a.frame(0,true);assert.equal(a.start({...recent,reduced:true}),true);
 const landed=a.frame(.01,true);assert.equal(landed.pose.kind,"settled");assert.equal(landed.angle,0);
 a.move([1050,440],.03,true);assert.equal(a.frame(.03,true).pose,null);
}
{
 const a=scenario();a.frame(0);assert.equal(a.start({...recent,lastTravelAt:-1,previous:{deskPose:{point:[935,400]},sipPose:{point:[1000,300]},petPose:{point:[880,500]},player:[1000,400]}}),true);
 for(let i=1;i<=125;i++)a.frame(.01+i/60);
}
assert.ok(chairHeadings.size>=85&&maximumAngle>Math.PI*1.99,"Original full circle swivel not sampled");
const model=createNativeDeskRenderer(map);for(let i=0;i<96;i++)for(const side of ["rear","front"])compare(model.model(side,i*2*Math.PI/96),exactModel(side,i*2*Math.PI/96));
const probe=createNativeDeskController(map,options);
for(const unit of [.65,1,1.5,2.5])for(let x=930;x<=1050;x+=2)for(let y=350;y<=480;y+=2){assert.equal(probe.hit([x,y],unit),spriteHit(mask,[159,161],DESK_NATIVE_BOX,[x,y],unit));hitChecks++;}
assert.equal(monitorHit(1000,355),true);assert.equal(probe.hit([1000,355],1.5),false); // original keyboard route, not fabricated chair click
assert.throws(()=>createNativeDeskController(map,{...options,capabilities:[]}),/HOLD native desk sprite/);
assert.throws(()=>createNativeDeskController(map,{...options,hitMask:mask.slice(1)}),/hit mask/);
assert.throws(()=>probe.advance({t:1,reduced:false,visible:false}),/Hidden/);
const bindings=nativeDeskBindings();assert.equal(bindings.effect.maxCommands,2);assert.equal(bindings.hook.maxCommands,2);
let cat=0,mug=0;const heading=createPlayerHeading();heading.steer(20,-10);heading.step(.04,true);
const room=createDeskRoomOwner({map,assets:{textureSizes:DESK_TEXTURES,bytes:k=>{assert.equal(k,"deskHit");return mask;}},capabilities:["sprite"],bandForPoint:authorBand,sharedAvatar:{
 actionInputs(){return {previous:{player:[950,400]},heading:heading.angle,travel:heading.travel,lastTravelAt:0};},menuOpen:()=>false,leaveCat:()=>cat++,stopMug:()=>mug++
}});
const ctx={clock:{t:0,reduced:false,visible:true}};room.initialize(ctx);assert.equal(room.activate("other","desk-chair-model",{point:[990,425]},ctx),false);
assert.equal(room.activate("desk","desk-chair-model",{point:[990,425]},ctx),true);assert.equal(cat,1);assert.equal(mug,1);
room.advance({clock:{t:.05,reduced:false,visible:true}});assert.ok(room.snapshot().pose);assert.ok(room.avatar(room.snapshot().band));assert.equal(room.wantsFrame(),true);
room.move([1070,470],{t:.1,reduced:false});room.advance({clock:{t:.1,reduced:false,visible:true}});assert.equal(room.snapshot().pose.kind,"push");room.detach({t:.11});
room.advance({clock:{t:.12,reduced:false,visible:true}});assert.equal(room.snapshot().pose,null);assert.equal(room.avatar("front"),null);
console.log(JSON.stringify({sourceMotionPoses:poses,originalChairHeadings:chairHeadings.size,maximumAngle,exclusiveRiderFrames:occupancy,coastingFrames:coastingCount,exactChairAtlasFrames:192,sourceHitChecks:hitChecks,sourceOnly:true,browserGPU:false,performanceMeasured:false,releaseQualified:false}));

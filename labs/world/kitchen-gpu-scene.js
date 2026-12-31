// Exact c75 kitchen eight-actor vertical slice. Private diagnostic only.
import {createKitchenActors,kitchenActorIds,paintKitchenActor} from "./kitchen-actors.js";
import {createLoungeCat} from "./lounge-cat.js";
import {stoolCell} from "./stool-atlas.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {createPlayerHeading,drawHeading,playerBounds} from "./player-atlas.js";
import {createWorldDrive,paintDriveAvatar,paintDriveShadow} from "./player-drive.js";
import {activeDepth,prepareDepthOcclusion} from "./depth-occlusion.js";
import {spriteHit} from "./sprite-hit.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {painterSlots} from "./painter-slots.js";
import {spriteTokens,createSpriteRecorder,disjointRectUnion} from "./gpu-command-stream.js";
export const KITCHEN_ROIS=Object.freeze([[216,155,420,300],[242,277,418,374]].map(Object.freeze));
export const KITCHEN_SUPPORT=Object.freeze([[205,142,432,312],[231.5,265,429,385.5]].map(Object.freeze));
export const KITCHEN_TEXTURES=Object.freeze({
 sky:["../assets/layered/sky.webp",1344,756,"89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458"],
 "base-consolidated-0":["base-consolidated-0.webp",1997,1240,"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"],
 "house-3":["house-3.webp",956,650,"86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"],
 "sofa-0":["sofa-0.webp",534,200,"b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a"],
 "table-consolidated-2":["table-consolidated-2.webp",1793,957,"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"],
 kitchenFridge:["fridge-atlas.png",648,726,"88930ef480050c567514ce374c7cbc5e90ef85e88844e1445ecbde8fc37f5bb8"],
 "kitchen-pan-0":["pan-0.png",45,66,"4bc04f364f5c6c62549f776069193449e986f894ab1e8e9f6bc9a7bbeae115f5"],
 "kitchen-pan-1":["pan-1.png",49,73,"99e18a5db74d6f663da7746c01578b0241891891b0944084224c1f1049a49069"],
 "kitchen-pan-2":["pan-2.png",38,47,"4be875935bf52077a34ec3b53ea61544dd13a7f9b6ba4c9c23bb2419e51536e8"],
 "kitchen-pan-3":["pan-3.png",40,50,"6d20daf0480860cf983c5829eab740d0c84eba5323bccf12198ea78b0f37253c"],
 "stool-0":["stool-0.png",610,609,"bac89b8df79f1bbf580565ff7803302d063ea295b80bc9a2de318992102ced48"],
 "stool-1":["stool-1.png",600,601,"2c40d83a4cb06ac5db95c3353c6e8e695823a5da02ed0a45a154f68f1d8358dc"],
 "stool-2":["stool-2.png",610,601,"4c2a5927a511f1b140146b04c8c237a8b07b29e4aa5d8557ed2343b526e29810"],
 playerCompact:["player-compact.webp",1536,715,"d7d1c69c335ebcbf88492f5157c69a919bb04028404efef59608b16ce9994c4f"]
});
export const KITCHEN_MAP_SHA="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0";
export const KITCHEN_DEPTH_SHA="86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25";
export const KITCHEN_MASK_SHA="e681b0f3e6e5197b2a7fbb939ee71a42ef1da28b54614cec4871feed63d41029";
export const KITCHEN_STATIC=["base-consolidated-0","house-3","sofa-0","table-consolidated-2"];
const sizeOf=Object.fromEntries(Object.entries(KITCHEN_TEXTURES).map(([k,v])=>[k,v.slice(1,3)]));
export const KITCHEN_SIZES=sizeOf;
const intersect=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
// Actual c75 behind() order and exception geometry, not a new depth guess.
export function kitchenAvatarBand(map,p){
 if(!p)return "front";
 const [x,y]=p,{depthGroups,railPaths}=createSceneGeometry(false);
 for(const [id,box,band] of [["blossom-tree",map.boxes["blossom-sway"],"tree"],["sofa",map.boxes.sofa,"sofa"],["coffee-table",map.boxes["coffee-table"],"table"]]){
  const [l,t,w,h]=box;
  if(x<l-18||x>l+w+18||y<t||y>t+h+30)continue;
  if(frontGap(box,depthGroups.find(g=>g.ids[0]===id).front,x,y)>0)return band;
 }
 for(const {id,paths} of railPaths){
  if(!id.startsWith("stair-rail"))continue;
  for(const path of paths)for(let i=1;i<path.length;i++){
   const [a,b]=path[i-1],[c,d]=path[i],u=Math.max(0,Math.min(1,(x-a)/(c-a||1))),gap=b+(d-b)*u-y;
   if(Math.abs(a+(c-a)*u-x)<17&&gap>0&&gap<60)return "rails";
  }
 }
 return "front";
}
// Input priority matches c75 within this isolated supported kitchen region:
// exact stool mask hit then existing authored kitchen actor action. Other
// source hit groups must not intersect selected route (verify full reference).
export function createKitchenGpuScene(map,{stoolMasks,depthBytes,depthEnabled=false}){
 if(stoolMasks.length!==3||stoolMasks.some(x=>x.length!==4680))throw Error("Exact stool masks required");
 const data=prepareDepthOcclusion(map.depthOcclusion,depthBytes),actor=createKitchenActors(map.kitchenActors),cat=createLoungeCat(map.boxes.cat),drive=createWorldDrive(map),probe=createWorldDrive(map),heading=createPlayerHeading();
 let player=null,petPose=null,last=-Infinity,events=0;
 function stoolAt(point,unit){
  for(const s of map.stools){
   const place={...s.seat,kitchenStool:s.i},[l,v,r,b]=place.area,meta=map.mediaMasks["stool-"+s.i];
   if(point[0]>=l&&point[0]<=r&&point[1]>=v&&point[1]<=b&&spriteHit(stoolMasks[s.i],meta.size,meta.box,point,unit))return place;
  }return null;
 }
 function canMove(point,t,still,unit){
  if(!point||point.length!==2||point.some(v=>!Number.isFinite(v)))return false;
  const [x,y]=point;if(!KITCHEN_ROIS.some(r=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3]))return false;
  if(!depthEnabled&&activeDepth(data,point,unit).length)return false;
  const [l,v,w,h]=playerBounds(point),q=[l,v,l+w,v,l,v+h,l+w,v+h];
  if(!containsQuad(q))return false;
  probe.reset();const d=probe.update(point,t,unit,!still);
  if(d?.shadow){
   const s=d.shadow,r=17*(1+s.dist/180)+2,ry=r*.4+.5;
   if(!containsQuad([s.x-r,s.y-ry,s.x+r,s.y-ry,s.x-r,s.y+ry,s.x+r,s.y+ry]))return false;
  }
  return true;
 }
 function canAction(point,t,still,unit){return !!stoolAt(point,unit)||canMove(point,t,still,unit);}
 function move(point,t,still,unit){
  if(!point)return leave();
  if(!KITCHEN_ROIS.some(r=>point[0]>=r[0]&&point[0]<=r[2]&&point[1]>=r[1]&&point[1]<=r[3]))throw Error("Outside supported kitchen input");
  if(player)heading.steer(point[0]-player[0],point[1]-player[1]);
  player=point.slice();cat.move(player,t,still,unit);
 }
 function leave(){player=null;}
 function action(point,t,still,unit){
  const before=petPose?.point??player;move(point,t,still,unit);
  const place=stoolAt(point,unit);if(place){cat.sitAt(place,point,heading.angle,t,still,false,before??point);events++;return "stool-"+place.kitchenStool;}
  if(actor.action(point[0],point[1],t,still)){events++;return "kitchen";}
  return null;
 }
 function frame(t,dt,still,unit){
  if(t<last||!Number.isFinite(t)||!Number.isFinite(dt)||dt<0)throw Error("Invalid shared clock");
  last=t;heading.step(dt,!still);petPose=cat.update(t);
  const p=petPose?.point??player,d=drive.update(petPose?null:player,t,unit,!still);
  // Exact ordinary wheels/shadow vector commands use the original native painters.
  // Whole-avatar alpha attenuation requires a GPU group/FBO; until that
  // port is qualified, explicitly reject overlapping source depth planes.
  const active=!petPose&&p?activeDepth(data,p,unit):[];
  if(active.length&&!depthEnabled)throw Error("Unported ordinary media-console depth in kitchen path");
  if(petPose&&petPose.seatKind!=="stool")throw Error("Unexpected non-stool avatar interaction");
  return {t,still,kitchen:actor.update(t,still),stools:cat.stoolPressure(t,still),petPose:petPose?structuredClone(petPose):null,player:player?.slice()??null,heading:heading.angle,band:kitchenAvatarBand(map,p),drive:d,floor:{polygons:drive.surfaces.map(([,vertices])=>vertices)},events,...(depthEnabled&&active.length?{depthGroup:{unit,multi:d?.extension>.001,flags:{skipDesk:false,skipBag:false}}}:null)};
 }
 return {move,leave,action,canMove,canAction,frame,resetDrive:()=>drive.reset()};
}
export function kitchenClipBoxes(project,width,height){
 if(project.length!==4||project.some(v=>!Number.isFinite(v))||project[0]<=0||project[1]<=0||!Number.isSafeInteger(width)||!Number.isSafeInteger(height))throw Error("Invalid projection");
 const [sx,sy,ox,oy]=project,verify=[],render=[];
 for(const [i,[x,y,r,b]] of KITCHEN_ROIS.entries()){
  const q=[Math.floor(sx*x+ox),Math.floor(sy*y+oy),Math.ceil(sx*r+ox),Math.ceil(sy*b+oy)];
  if(q[0]<0||q[1]<0||q[2]>width||q[3]>height||q[0]>=q[2]||q[1]>=q[3])throw Error("Whole kitchen ROI must be visible");
  const a=[Math.max(0,q[0]-4),Math.max(0,q[1]-4),Math.min(width,q[2]+4),Math.min(height,q[3]+4)],w=[(a[0]-ox)/sx,(a[1]-oy)/sy,(a[2]-ox)/sx,(a[3]-oy)/sy],e=KITCHEN_SUPPORT[i];
  if(w[0]<e[0]||w[1]<e[1]||w[2]>e[2]||w[3]>e[3])throw Error("Kitchen apron escapes audited support");
  verify.push(q);render.push(a);
 }
 return {verify,render,disjoint:disjointRectUnion(render)};
}
function containsQuad(q){
 const xs=q.filter((_,i)=>i%2===0),ys=q.filter((_,i)=>i%2===1),l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys);
 const edges=[t,b,...KITCHEN_ROIS.flatMap(q=>[q[1],q[3]]).filter(y=>y>t&&y<b)].sort((a,b)=>a-b);
 for(let i=1;i<edges.length;i++){
  const mid=(edges[i-1]+edges[i])/2;
  if(!KITCHEN_ROIS.some(q=>mid>=q[1]&&mid<=q[3]&&l>=q[0]-.001&&r<=q[2]+.001))return false;
 }return true;
}
// One ordered scene command stream from original Canvas sprite painters.
// Each author runs with affine command recorder, not a raster/Canvas target;
// future primitives must add explicit shader op or fail, never CPU tile upload.
export function createKitchenCommands(map,tokens=spriteTokens(sizeOf)){
 const bands=painterSlots(map),sprites={...tokens};
 for(const k of ["headings","seated"])sprites[k]={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[k]};
 // Fail if additional effect boxes intersect the audited render support.
 for(const slots of Object.values(bands))for(const s of slots){
  if(!s.effect||kitchenActorIds.includes(s.effect)||/^stool-[012]$/.test(s.effect))continue;
  const [x,y,w,h]=map.boxes[s.effect];
  if(KITCHEN_SUPPORT.some(q=>intersect(q,[x,y,x+w,y+h])))throw Error("Unsupported effect within kitchen support: "+s.effect);
 }
 const rects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 const recorder=createSpriteRecorder(tokens),depthRecorder=createSpriteRecorder(tokens);
 return function build(state,skyScale){
  const g=recorder,t=state.t;
  function avatar(band){
   if(state.band!==band)return;
   const pet=state.petPose,point=pet?.point??state.player;if(!point)return;
   if(pet){g.save();g.translate(...point);g.scale(...pet.scale);g.translate(-point[0],-point[1]);drawHeading(g,pet.seated?sprites.seated:sprites.headings,point,pet.heading,t,!state.still);g.restore();}
   else {if(state.drive?.shadow)paintDriveShadow(g,state.drive.shadow,state.floor);
    if(state.depthGroup){paintDriveAvatar(depthRecorder,sprites,point,state.heading,t,!state.still,state.drive);g.appendAvatarGroup({kind:"avatar-depth",point:point.slice(),...state.depthGroup,commands:depthRecorder.finish()});}
    else paintDriveAvatar(g,sprites,point,state.heading,t,!state.still,state.drive);}
  }
  function slots(n){
   for(const slot of bands[n]){
    if(slot.plate){if(KITCHEN_STATIC.includes(slot.plate))g.drawImage(sprites[slot.plate],...rects[slot.plate]);}
    else if(kitchenActorIds.includes(slot.effect))paintKitchenActor(g,sprites,map.kitchenActors,slot.effect,state.kitchen,map.boxes[slot.effect]);
    else if(/^stool-[012]$/.test(slot.effect)){
     const i=Number(slot.effect.slice(6));
     drawTrimmed(g,sprites[slot.effect],map.stoolCompact?.[i]?.entries[state.stools[i]+18],stoolCell(state.stools[i],map.stools[i].rasterCell),map.boxes[slot.effect]);
    }
   }
  }
  g.drawImage(sprites.sky,672-672*skyScale,378-378*skyScale,1344*skyScale,756*skyScale);
  slots("base");avatar("tree");slots("pond");slots("house");avatar("sofa");slots("sofa");avatar("table");slots("table");avatar("rails");slots("rails");avatar("front");
  const commands=g.finish();
  for(const c of commands.flatMap(c=>c.kind==="avatar-depth"?c.commands:[c]))if(c.key!=="sky"&&!KITCHEN_STATIC.includes(c.key)&&!containsQuad(c.quad))throw Error("Sprite support escapes verification union: "+c.key);
  return commands;
 };
}

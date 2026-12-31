// Original c75 cherry blossom tree and separate pond petals. Immutable
// compact branch atlas is uploaded once; shared GPU geometry only thereafter.
// Actor slots are explicit because the original tree is BETWEEN painter bands.
import {createSpriteRecorder,spriteTokens,rectQuad} from "./gpu-command-stream.js";
import {branchBounds,blossomWidth,blossomHeight} from "../../src/rooms/pond/blossom-composite.js";
import {petalPose,pondPetalPose} from "../../src/rooms/pond/petal-motion.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {petalDamage} from "./petal-damage.js";
import {colorPremultiplied} from "./gpu-native-shapes.js";

export const BLOSSOM_SIZES=Object.freeze({branches:[499,339]});
export const BLOSSOM_FILES=Object.freeze({branches:"../assets/layered/blossom-branches.png",motion:"../assets/layered/blossom-motion.json"});
export const BLOSSOM_SHA256=Object.freeze({branches:"a4632b6bdd8370a4622697dd6cc2c89970f4209a205b5990e5977802b0619ec3",motion:"2a14c25ce1773f418c1011ce54ebdb3df2df19eb27ed06d0e7f4452fb1660a29"});
export const BLOSSOM_TREE_BOX=Object.freeze([20,319.984375,210.984375,195.984375]);
const POND_BOX=Object.freeze([152,393,123,186]);
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const apply=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
const quad=(m,rect)=>{const q=rectQuad(rect),out=[];for(let i=0;i<8;i+=2)out.push(...apply(m,q[i],q[i+1]));return out;};
export function validateBlossom(map,branches,tokens){
 if(!map?.boxes||!same(map.boxes["blossom-sway"]??[],BLOSSOM_TREE_BOX)||!Number.isInteger(map.step)||map.step<0||map.step>=108)throw Error("Unexpected frozen blossom map");
 const a=map.blossomCompact;if(!a||!same(a.size,BLOSSOM_SIZES.branches)||a.sha256!==BLOSSOM_SHA256.branches||a.entries.length!==13)throw Error("Wrong immutable blossom atlas");
 if(!tokens.branches||!same([tokens.branches.width,tokens.branches.height],BLOSSOM_SIZES.branches))throw Error("Unpinned branch texture dimensions");
 if(!Array.isArray(branches)||branches.length!==12||branches.some(p=>!Array.isArray(p)||p.length!==3||!finite(p.slice(0,2))||!finite(p[2])||p[2].length!==108))throw Error("Invalid authored branch motion");
 // Preserve exact original trim offset and crop dimensions. Atlas digest
 // must be independently verified by loader before passing actual images.
 for(const [i,e] of a.entries.entries()){
  const expected=i===0?[260,241]:branchBounds[i-1].slice(2),[sx,sy,w,h]=e.cell,[x,y]=e.offset;
  if(!same(e.full,expected)||!finite(e.cell)||!finite(e.offset)||x<0||y<0||w<=0||h<=0||x+w>expected[0]||y+h>expected[1]||sx<0||sy<0||sx+w>a.size[0]||sy+h>a.size[1])throw Error("Invalid compact branch cell "+i);
 }
}
function matrixAt(x,y,angle,sx=1,sy=1,ox=0,oy=0){
 const c=Math.cos(angle),s=Math.sin(angle);return [sx*c,sy*s,-sx*s,sy*c,ox+x*sx,oy+y*sy];
}
// This is the already implemented generic analytic ellipse opcode. Angle is
// in the affine transform, not approximated by an axis-aligned ellipse.
function treePetal(p,box){
 const [x,y,w,h]=box,m=matrixAt(p.x,p.y,p.angle,w/blossomWidth,h/blossomHeight,x,y);
 return {kind:"shape",shape:"native-analytic",type:3,geom:[0,0,3,1.5],points:[],half:0,cap:0,local:[-3,-1.5,3,1.5],matrix:m,
  clip:[x,y,x+w,y+h],col0:colorPremultiplied("#ffd4ec",p.alpha),col1:[0,0,0,0]};
}
// Existing legacy analytic ellipse supports stroke and arbitrary affine.
// Pond petals are outside the tree's actor-local clip, as in c75 source.
function pondEllipse(x,y,rx,ry,angle,color,alpha,stroke=0){
 const m=matrixAt(x,y,angle,1,1,152,393),rect=[-rx,-ry,2*rx,2*ry],pad=stroke/2+1;
 return {kind:"shape",shape:"ellipse",rect,radius:0,matrix:m,quad:quad(m,[-rx-pad,-ry-pad,2*(rx+pad),2*(ry+pad)]),color,stroke,alpha,gradient:null,clip:null};
}
function recordBranches(map,branches,tokens,step){
 const r=createSpriteRecorder(tokens),[x,y,w,h]=map.boxes["blossom-sway"];
 r.save();r.translate(x,y);r.scale(w/blossomWidth,h/blossomHeight);
 drawTrimmed(r,tokens.branches,map.blossomCompact.entries[0],[0,0,260,241],[0,0,260,241]);
 branches.forEach(([px,py,angles],i)=>{
  const [l,v,b,d]=branchBounds[i];r.save();r.translate(px,py);r.rotate(angles[step]);
  drawTrimmed(r,tokens.branches,map.blossomCompact.entries[i+1],[((i+1)%4)*260+l,Math.floor((i+1)/4)*241+v,b,d],[l-px,v-py,b,d]);r.restore();
 });
 r.restore();
 // Existing packed sprite shader accepts this parent-local normalized clip;
 // all four corners are preserved, including rotated branch overshoot.
 return r.finish().map(c=>({...c,parentLocal:c.quad.map((v,i)=>i%2?(v-y)/h:(v-x)/w)}));
}
export function createBlossomGpuController(map,branches,{tokens=spriteTokens(BLOSSOM_SIZES),reducedPolicy="c75"}={}){
 validateBlossom(map,branches,tokens);if(!["c75","still"].includes(reducedPolicy))throw Error("Unknown blossom accessibility policy");
 const box=map.boxes["blossom-sway"];let burst=-100,prior=null,lastStep=-1,branchCommands=null,lastRevision,serial=0;
 const freeze=reduce=>reducedPolicy==="still"&&reduce;
 function scatter(t,reduced=false){
  if(!Number.isFinite(t)||t<0)throw Error("Invalid blossom action time");if(freeze(reduced))return false;
  burst=t;serial++;return true;
 }
 function advance(revision,t,reduced=false){
  if(revision===lastRevision||!Number.isFinite(t)||t<0)throw Error("Invalid or repeated blossom frame");lastRevision=revision;
  const still=freeze(reduced),time=still?0:t,activeBurst=still?-100:burst,step=(map.step+Math.floor(time*15))%108;
  if(step!==lastStep){branchCommands=recordBranches(map,branches,tokens,step);lastStep=step;}
  const tree=[],petals=[];
  for(let i=0;i<20;i++){const p=petalPose(i,time,time-activeBurst);if(!p.visible)break;petals.push(p);tree.push(treePetal(p,box));}
  // c75 painter: particles behind base and branch art, never in front.
  tree.push(...branchCommands);
  const pond=[],pondPoses=[];
  for(let i=0;i<5;i++){
   const p=pondPetalPose(i,time);pondPoses.push(p);
   if(p.wet>0)pond.push(pondEllipse(p.x,p.y,p.radius,p.radius*.37,0,"#fff0ff",.54*Math.sin(Math.PI*p.wet)*(1-.22*p.wet),.45));
   const alpha=p.opacity*(1-.35*p.wet);
   pond.push(pondEllipse(p.petalX,p.petalY,2.6,1.1,p.angle,"#ffb9d8",alpha));
   pond.push(pondEllipse(p.petalX,p.petalY,2.6,1.1,p.angle,"#cf5795",alpha,.45));
  }
  const frame={time,burst:activeBurst,step},damage=still&&prior&&prior.time===0&&prior.burst===-100?[]:petalDamage(box,prior,frame);prior=frame;
  return {revision,state:{...frame,serial,reduced,policy:reducedPolicy,petals,pondPoses,branchStep:step},damage,
   tree:{id:"blossom-sway",slot:"after-base-and-tree-avatar-before-tree-locator",box:box.slice(),commands:tree},
   pond:{id:"pond-petals",slot:"after-table-locator-before-rails-avatar",box:POND_BOX.slice(),commands:pond}};
 }
 return {advance,scatter,hit:(x,y)=>x>=box[0]&&x<=box[0]+box[2]&&y>=box[1]&&y<=box[1]+box[3],snapshot:()=>({burst,serial,lastStep,reducedPolicy})};
}

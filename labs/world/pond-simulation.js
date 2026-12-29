// Renderer-independent fish simulation adapted from the original authored
// pond logic. The lab owns the clock and uses precisely the same route,
// stagger, glide speed, tail damping, bite timing and post-feed linger.
// No DOM, Canvas, timer, or pixel readback is used here.
import {pondRoute,easedKoiTail,koiPose} from '../../src/rooms/pond/koi-motion.js';
import {waterVertices,pondFeedVertices,pondPointInPolygon,waterHitAt} from '../../src/rooms/pond/pond-art.js';
const {sin,cos,PI}=Math;
export function createWorldPond(mask,bankBox){
 const [mx,my,mw,mh]=bankBox;
 if(mask.length!==mw*mh)throw new Error('Invalid pond hit map');
 const inWater=(x,y)=>pondPointInPolygon(waterVertices,x,y);
 const inFeedSpace=(x,y)=>pondPointInPolygon(pondFeedVertices,x,y);
 const openPondWater=(x,y)=>inWater(x,y)&&waterHitAt(mask,mw,mh,x-15-mx,y-605-my);
 const pondPellets=[],pondNips=[],koiChase=[null,null],pondClaims=new Set();
 const biteCount=[0,0];
 const koiFeeding={notice:.32,stagger:.36,topSpeed:32,turn:2.4,betweenBites:.72,rest:1.9,foodLife:28};
 let pondToken=0,pondStep=0,pondQuietFeed=[],quietUntil=-1;
 function feed(x,y,now,{still=false,source=[x,y-9]}={}){
  if(!openPondWater(x,y))return false;
  if(still){
   pondToken++;
   pondQuietFeed=[0,1].map(i=>{
    const p=koiChase[i]||pondRoute(now,i);
    biteCount[i]+=i?2:3;
    return [p.x+cos(p.angle)*18,p.y+sin(p.angle)*10];
   });
   quietUntil=now+1.35;return true;
  }
  let dx=x,dy=y;
  for(let i=0;i<11&&(!inFeedSpace(dx,dy)||!openPondWater(dx,dy));i++){
   dx+=(348-dx)*.23;dy+=(721-dy)*.23;
  }
  if(!inFeedSpace(dx,dy)||!openPondWater(dx,dy))return false;
  pondToken++;
  const [sx,sy]=source;
  const scatter=[[-12,-3],[9,3],[0,-8],[17,-3],[-7,8]];
  for(let i=0;i<scatter.length;i++){
   let [ox,oy]=scatter[i],fx=dx+ox,fy=dy+oy;
   if(!inFeedSpace(fx,fy)||!openPondWater(fx,fy)){fx=dx+ox*.27;fy=dy+oy*.27}
   if(!inFeedSpace(fx,fy)||!openPondWater(fx,fy)){fx=dx;fy=dy;}
   pondPellets.push({x:fx,y:fy,sx,sy,start:now+i*.033,land:now+.35+i*.052,size:1.6+i%3*.19});
  }
  if(pondPellets.length>20)pondPellets.splice(0,pondPellets.length-20);
  return true;
 }
function nearbyKoiWaypoint(s,i){
 // Begin at the actual resting point. Prefer the fish's current heading,
 // and turn inward only when its next small glide would reach the bank.
 const bend=(i?1:-1)*(.28+.21*sin(++s.roamStep*1.29+i));
 for(const distance of [40,30,19]){
  for(const turn of [bend,bend+.53,bend-.59,1.08,-1.08,1.74,-1.74,2.38,-2.38,PI]){
   const a=s.angle+turn,x=s.x+cos(a)*distance,y=s.y+sin(a)*distance*.56;
   if(inFeedSpace(x,y))return {x,y};
  }
 }
 // A bite near a tight corner can leave the fish just outside the inset.
 // A short glide toward the middle returns it to deeper water.
 const a=Math.atan2((721-s.y)/.56,348-s.x);
 return {x:s.x+cos(a)*22,y:s.y+sin(a)*22*.56};
}
function steerKoi(t,i){
 let s=koiChase[i];
 const noticed=p=>t>=p.land+koiFeeding.notice+i*koiFeeding.stagger;
 if(!s&&!pondPellets.some(noticed))return pondRoute(t,i);
 if(!s)s=koiChase[i]={...pondRoute(t,i),goal:null,bite:-99,pace:13,lingerUntil:t+koiFeeding.rest,roamStep:0,roam:null,mode:'feeding'};
 const d2=p=>(p.x-s.x)**2+((p.y-s.y)/.56)**2;
 const available=p=>pondPellets.includes(p)&&!pondClaims.has(p)&&noticed(p);
 if(!s.goal||!available(s.goal)){
  s.goal=null;
  let best=Infinity;
  for(const p of pondPellets)if(!pondClaims.has(p)&&noticed(p)){const d=d2(p);if(d<best){best=d;s.goal=p}}
 }
 if(s.goal){s.roam=null;s.mode='feeding'}
 else if(t<s.lingerUntil){
  s.pace=0;s.mode='linger';return s;
 }else{
  if(!s.roam||d2(s.roam)<19)s.roam=nearbyKoiWaypoint(s,i);
  s.mode='cruise';
 }
 const target=s.goal||s.roam,dx=target.x-s.x,dy=(target.y-s.y)/.56,d=Math.hypot(dx,dy);
 const diff=Math.atan2(dy,dx)-s.angle,err=Math.atan2(sin(diff),cos(diff));
 const turnStep=(s.goal?koiFeeding.turn:1.9)*pondStep;
 s.angle+=Math.max(-turnStep,Math.min(turnStep,err));
 const mouth=s.goal?18:0;
 const wanted=s.goal?Math.max(0,Math.min(koiFeeding.topSpeed,(d-mouth)*2.4)):Math.min(17,d*1.7);
 s.pace+=(wanted-s.pace)*(1-Math.exp(-3.4*pondStep));
 const turn=Math.max(.14,(1+cos(err))*.5);
 // Move toward the mouth's target without overshooting. Turning and tail
 // motion remain independent so the fish can slow down and nibble.
 if(d>.1){
  const step=Math.min(d,s.pace*turn*pondStep);
  const nx=s.x+dx/d*step,ny=s.y+dy/d*step*.56;
  if(inWater(nx,ny)){s.x=nx;s.y=ny}
  else if(!s.goal)s.roam=null;
 }
 if(s.goal){
  const pellet=s.goal;
  pondClaims.add(pellet);
  const headX=s.x+cos(s.angle)*18,headY=s.y+sin(s.angle)*10;
  if(t-s.bite>=koiFeeding.betweenBites&&Math.hypot(pellet.x-headX,(pellet.y-headY)/.56)<8.8){
   pondPellets.splice(pondPellets.indexOf(pellet),1);
   pondNips.push({x:pellet.x,y:pellet.y,t});
   s.goal=null;s.bite=t;s.lingerUntil=t+koiFeeding.rest+i*.22;biteCount[i]++;
  }
 }
 return s;
}
function advanceKoi(t,i){
 const state=steerKoi(t,i),chase=koiChase[i];
 // Keep the same undulation phase and ease its amplitude after a bite.
 if(chase)chase.tailAmplitude=easedKoiTail(chase.tailAmplitude,state.mode,pondStep);
 return koiPose(t,i,state,chase?.tailAmplitude??4.1);
}
let lastPondFrame=null;
function stepPond(t){
 pondStep=lastPondFrame===null?0:Math.max(0,Math.min(.075,t-lastPondFrame));lastPondFrame=t;
 pondClaims.clear();
 for(let i=pondPellets.length-1;i>=0;i--)if(t-pondPellets[i].land>koiFeeding.foodLife){pondPellets.splice(i,1)}
 while(pondNips.length&&t-pondNips[0].t>.62)pondNips.shift();
}

 let lastPoses=null;
 function update(t,{still=false}={}){
  stepPond(t);
  if(t>=quietUntil)pondQuietFeed=[];
  if(still)return lastPoses??=[0,1].map(i=>koiPose(0,i,pondRoute(0,i)));
  return lastPoses=[0,1].map(i=>advanceKoi(t,i));
 }
 function snapshot(t){
  return {feeds:pondToken,bites:[...biteCount],pellets:pondPellets.map(p=>({...p})),nips:pondNips.map(p=>({...p})),
   quiet:pondQuietFeed.map(p=>[...p]),fish:koiChase.map((s,i)=>s?{x:s.x,y:s.y,angle:s.angle,mode:s.mode,restRemaining:Math.max(0,s.lingerUntil-t)}:{...pondRoute(t,i),mode:'initial',restRemaining:0})};
 }
 // The painter only reads these references for this frame; diagnostics use
 // snapshot() for a detached copy. No per-frame clone of all state.
 const paintState={pellets:pondPellets,nips:pondNips,get quiet(){return pondQuietFeed;}};
 return {feed,update,snapshot,paintState,canFeed:openPondWater};
}

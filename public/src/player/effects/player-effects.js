// Floor-plane effects are independent of movement, interactions and depth.
// Only this controller owns the effect canvas, exhaust lifetime and bounds.
import {canvas2D} from '../../engine/render/canvas-context.js';
import { SCENE_WIDTH, SCENE_HEIGHT } from '../../engine/core/scene-space.js';
import { exhaustCels, exhaustProfile, smokeProfile, trailSamples, drawExhaustCel } from './trails.js';

export function createPlayerEffects({stage,cursor,surfaces,requestFrame}){
 const W=SCENE_WIDTH,H=SCENE_HEIGHT;
 const canvas=document.createElement('canvas');
 canvas.id='layered-player-fx';
 canvas.width=W;canvas.height=H;canvas.hidden=true;
 canvas.setAttribute('aria-hidden','true');
 stage.append(canvas,cursor);
 const g=canvas2D(canvas);
 let particles=[],carry=0,lastKind=null,serial=0;
 const floorClip=new Path2D();
 for(const [,points] of surfaces){
  floorClip.moveTo(...points[0]);
  for(const q of points.slice(1))floorClip.lineTo(...q);
  floorClip.closePath();
 }
 // Work in integer scene pixels. Keep a small padded window around the
 // shadow and all living trail cels, including distant particles after a dash.
 let fxLeft=0,fxTop=0,paintedStaticShadow=null;
 canvas.addEventListener('contextrestored',()=>{paintedStaticShadow=null;requestFrame()});
 function staticShadowUnchanged(shadow){
  // Live foreground occlusion may request a frame without changing the
  // independent floor-shadow raster. Keep that existing backing store;
  // never retain a frame containing an exhaust particle.
  return particles.length===0&&shadow&&paintedStaticShadow&&!canvas.hidden&&
   shadow.x===paintedStaticShadow.x&&shadow.y===paintedStaticShadow.y&&
   shadow.dist===paintedStaticShadow.dist&&shadow.edge===paintedStaticShadow.edge&&
   shadow.id===paintedStaticShadow.id;
 }
 function beginEffects(shadow){
  let l=W,t=H,r=0,b=0;
  if(shadow){
   const radius=Math.ceil(18*(1+shadow.dist/180));
   l=shadow.x-radius;r=shadow.x+radius;t=shadow.y-radius;b=shadow.y+radius;
  }
  for(const p of particles){
   // The largest cel is 7 by 8 at 2x. Smoke also rises by eight pixels.
   l=Math.min(l,p.x-10);r=Math.max(r,p.x+10);
   t=Math.min(t,p.y-26);b=Math.max(b,p.y+2);
  }
  if(r<=l||b<=t){canvas.hidden=true;return false}
  l=Math.max(0,Math.floor(l));t=Math.max(0,Math.floor(t));
  r=Math.min(W,Math.ceil(r));b=Math.min(H,Math.ceil(b));
  // Grow immediately, shrink only after a wide trail clears.
  function fit(size,need,limit){
   if(need<=size&&need>size/3)return size;
   return Math.min(limit,Math.max(128,Math.ceil((need+32)/128)*128));
  }
  const w=fit(canvas.width,r-l,W),h=fit(canvas.height,b-t,H);
  const resized=w!==canvas.width||h!==canvas.height;
  if(w!==canvas.width){canvas.width=w;canvas.style.width=w/W*100+'%'}
  if(h!==canvas.height){canvas.height=h;canvas.style.height=h/H*100+'%'}
  if(resized||l<fxLeft||r>fxLeft+w||t<fxTop||b>fxTop+h){
   fxLeft=Math.max(0,Math.min(W-w,Math.floor((l+r-w)/2)));
   fxTop=Math.max(0,Math.min(H-h,Math.floor((t+b-h)/2)));
   canvas.style.transform='translate('+fxLeft/w*100+'%,'+fxTop/h*100+'%)';
  }
  if(canvas.hidden)canvas.hidden=false;
  g.setTransform(1,0,0,1,-fxLeft,-fxTop);
  g.clearRect(fxLeft,fxTop,w,h);
  return true;
 }

 function render(now,shadow){
  particles=particles.filter(p=>now-p.born<p.life);
  if(staticShadowUnchanged(shadow))return;
  paintedStaticShadow=null;
  if(!beginEffects(shadow))return;
  g.save();g.clip(floorClip);
  if(shadow){
   const width=17*(1+shadow.dist/180);
   g.save();g.translate(shadow.x,shadow.y);g.scale(1,.40);
   const grad=g.createRadialGradient(0,0,0,0,0,width);
   grad.addColorStop(0,'rgba(30,25,35,'+Math.max(.25,.7-shadow.dist/190)*(shadow.edge??1)+')');
   grad.addColorStop(.65,'rgba(35,29,39,.22)');
   grad.addColorStop(1,'rgba(35,29,39,0)');
   g.fillStyle=grad;g.fillRect(-width,-width,width*2,width*2);g.restore();
  }
  // A pointer event can arrive after the frame timestamp but before its callback.
  for(const p of particles){
   const elapsed=Math.max(0,now-p.born),age=elapsed/p.life,frames=exhaustCels[p.kind];
   const smoke=p.kind==='smoke';
   const frame=smoke?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor(elapsed/58)+p.seed)%frames.length;
   drawExhaustCel(g,frames[frame],p.x,p.y-(smoke?8*age:0),smoke?(age>.65?2:1):p.scale,
    smoke?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32));
  }
  g.restore();g.globalAlpha=1;
  if(!particles.length&&shadow)paintedStaticShadow={...shadow};
 }

 function discardParticles(){particles=[]}
 function resetTrail({keepKind=false}={}){discardParticles();carry=0;if(!keepKind)lastKind=null}
 function hideSurface(){canvas.hidden=true}
 function clearSurface(){g.clearRect(0,0,W,H);hideSurface();canvas.dataset.fire=canvas.dataset.smoke='0'}
 function recordCounts(){canvas.dataset.fire=String(particles.filter(p=>p.kind==='flame').length);canvas.dataset.smoke=String(particles.filter(p=>p.kind==='smoke').length)}
 function emit(from,to,speed,now,receiver){
  const fire=exhaustProfile(speed),smoke=smokeProfile(speed);
  const kind=fire.fire?'flame':smoke.active?'smoke':null;
  if(!kind||!from||from.id!==to.id||Math.hypot(to.x-from.x,to.y-from.y)>180){
   carry=0;lastKind=null;return;
  }
  if(kind!==lastKind)carry=0;
  lastKind=kind;
  const result=trailSamples(from,to,kind==='flame'?fire.spacing:smoke.spacing,carry,48);
  carry=result.carry;
  for(const p of result.points){
   if(receiver(p.x,p.y)!==to.id)continue;
   particles.push({x:p.x,y:p.y,kind,born:now,
    life:kind==='flame'?430+fire.fire*180:480+smoke.energy*180,
    scale:kind==='flame'?Math.round(fire.size):1,seed:serial++%12});
  }
  if(particles.length>120)particles.splice(0,particles.length-120);
 }

 return {render,emit,discardParticles,resetTrail,hideSurface,clearSurface,recordCounts,hasParticles:()=>particles.length>0};
}

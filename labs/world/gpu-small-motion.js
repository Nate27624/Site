// Pure source command conversion for exact c75 rocket and puppy.
// These are GPU render-target groups, NOT mutable CPU canvas sprites.
// The backend owns GPU target allocation/cache, painter order and sampling.
import {drawNativeRocket,drawNativePuppy,rocketSourceSupport,puppyPose,puppyDamage,PUPPY_RETURN,AMBIENT_HZ,ROCKET_RASTER,ROCKET_CROP,PUPPY_RASTER} from './native-small-motion.js';
import {createSpriteRecorder,spriteTokens} from './gpu-command-stream.js';
const rectQuad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const rocketBox=Object.freeze([963.4249471458774,63.32115963855422,95.13742071881607,48.76242469879518]);
const puppyBox=Object.freeze([867.1875,609.25,64,48.75]);
const TOKEN=spriteTokens({puppy:[80,65]});
// Record source stroke/halo input literally. No guessed polyline or fake glow.
export function rocketTargetCommands(t){
 let m=[1,0,0,1,0,0],stack=[],alpha=1,path=[],style={},out=[];
 const mul=([a,b,c,d,e,f])=>{const[A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]};
 const g={
  save(){stack.push([m.slice(),alpha,{...style}])},restore(){[m,alpha,style]=stack.pop()},
  translate(x,y){mul([1,0,0,1,x,y])},rotate(a){mul([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0])},
  beginPath(){path=[]},lineTo(...p){path.push(p)},
  stroke(){if(path.length!==2)throw Error('Unexpected rocket native path');out.push({kind:'native-polyline',matrix:m.slice(),points:path.flat(),style:{stroke:style.strokeStyle,width:style.lineWidth,alpha,lineCap:style.lineCap,lineJoin:style.lineJoin}})},
  createRadialGradient(x,y,r,X,Y,R){if(x!==X||y!==Y||r!==0)throw Error('Unexpected rocket gradient');return {x,y,r:R,stops:[],addColorStop(p,c){this.stops.push([p,c])}}},
  fillRect(x,y,w,h){const a=style.fillStyle;if(!a||a.stops.length!==2)throw Error('Unexpected rocket halo');out.push({kind:'native-radial-rect',matrix:m.slice(),rect:[x,y,w,h],gradient:{x:a.x,y:a.y,r:a.r,stops:a.stops.slice()},alpha})},
  get globalAlpha(){return alpha},set globalAlpha(v){alpha=v}
 };
 for(const k of ['lineCap','lineJoin','lineWidth','fillStyle','strokeStyle'])Object.defineProperty(g,k,{get:()=>style[k],set:v=>{style[k]=v}});
 drawNativeRocket(g,t);if(stack.length)throw Error('Unbalanced original rocket');
 return out;
}
export function puppyTargetCommands(pose){
 const g=createSpriteRecorder(TOKEN);
 drawNativePuppy(g,TOKEN.puppy,pose);const out=g.finish();
 if(out.length!==6||out.slice(0,5).some(c=>c.kind!=='shape'||c.shape!=='ellipse')||out[5].key!=='puppy')throw Error('Unexpected native puppy painter');
 return out;
}
// GPU target is source-native dimensions and RGBA; retained texture sample
// uses premultiplied alpha + same linear source-clamped sampling as original.
// Native target draws once on revision, reused for depth mask and visible body.
// No per-frame CPU pixel readback; no GPU readback for input.
// Backend must close/park target on hide/context loss and fail unsupported ops.
export function createSmallMotionGpuActors({rocket=rocketBox,puppy=puppyBox,sourceBounds=[4,6,72,57]}={}){
 if(JSON.stringify(rocket)!==JSON.stringify(rocketBox)||JSON.stringify(puppy)!==JSON.stringify(puppyBox))throw Error('Unexpected c75 motion placement');
 let rocketT=null,rocketRevision=null,puppyRevision=null,at=-100,serial=0,p=null,priorP=null;
 function activatePuppy(t,{owner,hit,trusted,primary,visible,reduced=false}={}){
  // Exact frontmost owner and native source alpha hit proof must be provided
  // by common dispatcher. A rectangle alone is not sufficient.
  if(!Number.isFinite(t)||t<0)throw Error('Invalid puppy activation clock');
  if(owner!=='lab-puppy'||hit!==true||trusted!==true||primary!==true||!visible)return false;
  if(!reduced&&t-at>=PUPPY_RETURN){at=t;serial++}return true;
 }
 function update({time,visible=true,reduced=false}){
  if(!visible){rocketT=null;rocketRevision=null;puppyRevision=null;p=null;priorP=null;return null}
  if(!Number.isFinite(time)||time<0)throw Error('Invalid shared visible clock');
  const t=reduced?null:Math.floor(time*AMBIENT_HZ)/AMBIENT_HZ;
  if(t!==rocketT||(!rocketRevision&&t!==null)){
   rocketT=t;rocketRevision=t===null?null:Object.freeze({kind:'native-target-group',key:'rocket-thruster-target',size:ROCKET_RASTER,commands:rocketTargetCommands(t),revision:t,source:ROCKET_CROP,quad:rectQuad(rocket),alpha:1,painterSlot:'base:rocket-thruster',mask:'already source-qualified c75 crop'});
  }
  if(reduced)at=-100;
  const age=reduced?100:time-at,live=!reduced&&age<PUPPY_RETURN,phase=reduced?0:live?time:Math.floor(time*AMBIENT_HZ)/AMBIENT_HZ;
  p=puppyPose(phase,live?Math.max(0,age):100);
  const revision=[p.hop,p.land,p.rotation,p.sx,p.sy,p.dy].join(':');
  if(puppyRevision?.revision!==revision){
   puppyRevision=Object.freeze({kind:'native-target-group',key:'lab-puppy-target',size:PUPPY_RASTER,commands:puppyTargetCommands(p),revision,source:[0,0,...PUPPY_RASTER],quad:rectQuad(puppy),alpha:1,painterSlot:'table:lab-puppy',damage:puppyDamage(priorP,p,puppy,sourceBounds),depthPlane:{key:'lab-puppy-target',size:PUPPY_RASTER,worldBox:puppy,channel:'alpha',sampler:'linear-clamped',owner:'lab-puppy'}});
   priorP=p;
  }
  return {rocket:rocketRevision,puppy:puppyRevision,pose:p,serial,active:live,rocketSupport:rocketSourceSupport(t)};
 }
 return {update,activatePuppy};
}
// Native CPU trusted hit resolver is isolated from GPU target rendering.
// If an exact source-local input oracle is acceptable, c75 rasterHit on
// the 64x48 native source raster at actual pose is exact and event-only.
// Do not run on RAF/depth; no CPU texture upload. Otherwise HOLD click
// until a source-matching immutable/analytic alpha hit oracle qualifies.

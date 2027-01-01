// Source-registered authored motions from 465a3e04.
// Authoring extracts untouched native sprite/backing; runtime never reads pixels.
// Visible-time clock is supplied externally; no separate RAF/worker/DOM/canvas.
export const ROCKET_CROP=Object.freeze([120,44,180,92]);
export const ROCKET_RASTER=Object.freeze([473,166]);
export const PUPPY_DRAW=Object.freeze([64,48.75]);
export const PUPPY_RASTER=Object.freeze([64,48]);
export const PUPPY_SOURCE=Object.freeze([1089,745,80,65]);
export const PUPPY_PATH='M1094 769L1101 759L1103 753L1109 751L1112 754L1120 751L1125 756Q1142 751 1152 758Q1160 748 1165 759L1162 761L1158 757L1155 761L1159 771L1158 778L1164 792L1162 798L1156 798L1151 784L1146 784L1142 792L1136 791L1137 782L1132 783L1128 803L1123 808L1118 805L1121 781L1115 780L1106 801L1098 802L1097 797L1106 780Q1092 781 1094 769Z';
const {sin,cos,PI,pow}=Math;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pulse=(a,d)=>a<=0||a>=d?0:sin(PI*a/d)**2;
const union=(a,b)=>!a?b:!b?a:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0]+a[2],b[0]+b[2])-Math.min(a[0],b[0]),Math.max(a[1]+a[3],b[1]+b[3])-Math.min(a[1],b[1])];
const intersect=(a,b)=>{const l=Math.max(a[0],b[0]),t=Math.max(a[1],b[1]),r=Math.min(a[0]+a[2],b[0]+b[2]),d=Math.min(a[1]+a[3],b[1]+b[3]);return r>l&&d>t?[l,t,r-l,d-t]:null;};
const expand=(r,n)=>[r[0]-n,r[1]-n,r[2]+2*n,r[3]+2*n];
const localToWorld=(rect,box,size)=>rect?[box[0]+rect[0]*box[2]/size[0],box[1]+rect[1]*box[3]/size[1],rect[2]*box[2]/size[0],rect[3]*box[3]/size[1]]:null;
export const AMBIENT_HZ=20; // native render=light prominent effects: 3 slots / 60Hz
export const PUPPY_RETURN=.92;
const makeSurface=(w,h)=>typeof OffscreenCanvas==="function"?new OffscreenCanvas(w,h):Object.assign(document.createElement("canvas"),{width:w,height:h});
const paintOval=(g,x,y,w,h,color)=>{g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);g.fillStyle=color;g.fill();};
// Same operation as authored paintRadialHalo (no gradient approximation).
function halo(g,x,y,r,color,strength){const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();}
export function rocketStreak(t,j){
 const f=(t*(.48+j%3*.04)+j*.618)%1,u=-8-f*127,v=(4.6+3.3*f)*sin(j*2.4+t*.7);
 return {u,v,x2:u-5-(j%4)*1.8,y2:v+f*.65,alpha:Math.min(1,f*16)*pow(1-f,1.25)*.76,width:j%2?.72:1.3,color:j%3?'#a7feff':'#c9a2ff'};
}
export function drawNativeRocket(g,t){
 // Native source-local coordinates and original rounded line caps.
 g.save();g.translate(274,79);g.rotate(-.25);
 g.lineCap=g.lineJoin="round";
 for(let j=0;j<10;j++){
  const s=rocketStreak(t,j);g.globalAlpha=s.alpha;
  g.beginPath();g.lineTo(s.u,s.v);g.lineTo(s.x2,s.y2);g.strokeStyle=s.color;g.lineWidth=s.width;g.stroke();
 }
 g.globalAlpha=1;halo(g,-10,0,24,'#73f7ff',.40+.08*sin(t*3.6));g.restore();
}
const rocketTransform=(x,y)=>[274+x*cos(-.25)-y*sin(-.25),79+x*sin(-.25)+y*cos(-.25)];
export function rocketSourceSupport(t){
 if(t===null)return null;
 let out=null;
 const take=(a,b,pad)=>{const l=Math.min(a[0],b[0]),v=Math.min(a[1],b[1]);out=union(out,expand([l,v,Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])],pad));};
 for(let j=0;j<10;j++){
  const s=rocketStreak(t,j);if(s.alpha)take(rocketTransform(s.u,s.v),rocketTransform(s.x2,s.y2),s.width/2+2);
 }
 const [cx,cy]=rocketTransform(-10,0);out=union(out,[cx-26,cy-26,52,52]);
 const [x,y,w,h]=ROCKET_CROP,r=intersect(out,[x,y,w,h]);return r?[r[0]-x,r[1]-y,r[2],r[3]]:null;
}
function scratchPainter(size,draw,factory,{sourceCrop=null,cpuAlpha=false}={}){
 let scratch=null,g=null,key=undefined,paints=0,alpha=null,alphaKey=undefined,alphaReads=0;
 function ensure(value,valueKey){
  if(!scratch){
   scratch=factory(...size);
   // The dog uses one tiny software-oriented source context. Read only
   // its authored source pixels on real hit/active depth overlap; never
   // target main scene, composited canvas, or viewport GPU textures.
   g=scratch.getContext("2d",cpuAlpha?{alpha:true,willReadFrequently:true}:{alpha:true});
   if(!g)throw Error("Small motion source context unavailable");
  }
  if(key!==valueKey){
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,...size);g.save();
   try{draw(g,value);}finally{g.restore();}
   key=valueKey;paints++;
  }
 }
 function paint(ctx,box,value,valueKey){
  ensure(value,valueKey);
  if(sourceCrop)ctx.drawImage(scratch,...sourceCrop,...box);else ctx.drawImage(scratch,...box);
 }
 function exactAlpha(value,valueKey){
  if(!cpuAlpha)throw Error("Source alpha not enabled");
  ensure(value,valueKey);
  if(alphaKey!==valueKey){
   alpha=readExactSourceAlpha(g,...size,alpha??undefined);alphaKey=valueKey;alphaReads++;
  }
  return alpha;
 }
 function release(){if(scratch)scratch.width=scratch.height=1;scratch=g=alpha=null;key=alphaKey=undefined;}
 return {paint,exactAlpha,source(value,valueKey){ensure(value,valueKey);return scratch;},release,snapshot:()=>({paints,scratchPixels:scratch?size[0]*size[1]:0,alphaReads,alphaBytes:alpha?.byteLength??0})};
}
export function createRocketMotion(box,{factory=makeSurface}={}){
 let prior=undefined,t=null,changed=false,damage=null;
 // Preserve full original native raster coordinates (cropped transform
 // caused raw alpha/RGB rounding mismatches on every native oracle pose).
 // Submit only the exact crop to the world; dirtiness remains bounded.
 const painter=scratchPainter(ROCKET_RASTER,drawNativeRocket,factory,{sourceCrop:ROCKET_CROP});
 return {
  update(time,still){
   // Native reduced motion hides host-following thruster; static feathered
   // rocket body and existing painted wake remain unchanged.
   t=still?null:Math.floor(time*AMBIENT_HZ)/AMBIENT_HZ;
   changed=t!==prior;damage=changed?localToWorld(union(rocketSourceSupport(prior??null),rocketSourceSupport(t)),box,ROCKET_CROP.slice(2)):null;
   prior=t;return {time:t,changed,damage};
  },
  paint(ctx){if(t!==null){painter.paint(ctx,box,t,t);return 1;}return 0;},
  release:painter.release,snapshot:()=>({time:t,changed,damage,...painter.snapshot()})
 };
}
export function puppyPose(time,age=100){
 const jump=clamp((age-.15)/.56,0,1),hop=16*jump*jump*(1-jump)*(1-jump);
 const tuck=pulse(age,.15),land=pulse(age-.71,.20),compression=tuck*.05+land*.065;
 const rotation=.058*hop*cos(PI*jump),sx=1+compression*.38,sy=1-compression+.011*sin(2.8*time);
 return {time,age,jump,hop,land,rotation,sx,sy,dy:45-8.4*hop};
}
const transformPuppy=(p,x,y)=>{
 const dx=(x-32)*p.sx,dy=(y-45)*p.sy,c=cos(p.rotation),s=sin(p.rotation);
 return [32+dx*c-dy*s,p.dy+dx*s+dy*c];
};
export function drawNativePuppy(g,image,p){
 g.save();g.globalAlpha=1-.42*p.hop;
 paintOval(g,32,38.5,24+p.hop*1.1,4.1+.6*p.hop,'#54322d52');
 g.globalAlpha=(1-p.hop)**3;
 for(const [x,y,w]of [[9.7,41.8,4.6],[27,46.2,5.3],[41.1,34.8,3.6],[55.3,39.4,3.9]])paintOval(g,x,y,w+.7*p.land,1.25+.25*p.land,'#41273178');
 g.restore();g.translate(32,p.dy);g.rotate(p.rotation);g.scale(p.sx,p.sy);g.translate(-32,-45);
 g.drawImage(image,0,0,...PUPPY_DRAW);
}
export function puppyBodySupport(p,sourceBounds=[0,0,80,65]){
 const [x,y,w,h]=sourceBounds;
 const corners=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([u,v])=>transformPuppy(p,u*64/80,v*48.75/65));
 const l=Math.min(...corners.map(a=>a[0])),r=Math.max(...corners.map(a=>a[0])),t=Math.min(...corners.map(a=>a[1])),b=Math.max(...corners.map(a=>a[1]));
 return intersect(expand([l,t,r-l,b-t],2),[0,0,...PUPPY_RASTER]);
}
export function puppySourceSupport(p,sourceBounds){
 const body=puppyBodySupport(p,sourceBounds);
 // Conservative envelope for both original contact shadows and their AA.
 return union(body,intersect([0,31.5,64,16.5],[0,0,...PUPPY_RASTER]));
}
export function puppyDamage(old,next,box,bounds){
 if(!old)return localToWorld(puppySourceSupport(next,bounds),box,PUPPY_RASTER);
 let r=union(puppyBodySupport(old,bounds),puppyBodySupport(next,bounds));
 if(old.hop!==next.hop||old.land!==next.land)r=union(r,puppySourceSupport(next,bounds));
 return localToWorld(r,box,PUPPY_RASTER);
}
// Source raster only (64x48), after authentic authored transform and
// antialiased shadows. Browser-native sampling, exactly matching original
// room-hit-testing thresholds; no guessed geometry or global pixel read.
export function readExactSourceAlpha(ctx,w=64,h=48,reuse){
 if(w!==64||h!==48)throw Error("Unexpected dog source read extent");
 const data=ctx.getImageData(0,0,w,h).data;
 const alpha=reuse??new Uint8Array(w*h);
 for(let i=0;i<alpha.length;i++)alpha[i]=data[4*i+3];
 return alpha;
}
export function rasterAlphaAt(alpha,x,y){
 if(x<0||x>=64||y<0||y>=48)return 0;
 const u=clamp(x-.5,0,63),v=clamp(y-.5,0,47),a=Math.floor(u),b=Math.floor(v),r=Math.min(63,a+1),d=Math.min(47,b+1),f=u-a,j=v-b;
 return (alpha[b*64+a]*(1-f)+alpha[b*64+r]*f)*(1-j)+(alpha[d*64+a]*(1-f)+alpha[d*64+r]*f)*j;
}
export function puppyPointInBox(box,point){const [l,t,w,h]=box,[x,y]=point;return x>=l&&x<=l+w&&y>=t&&y<=t+h;}
export function rasterHit(alpha,box,point){
 if(!puppyPointInBox(box,point))return false;
 const [l,t,w,h]=box,[x,y]=point;
 const u=(x-l)*64/w,v=(y-t)*48/h,ix=Math.floor(u),iy=Math.floor(v);
 // Original room-hit-testing: +/-3 source pixels; alpha >20.
 for(let j=Math.max(0,iy-3);j<=Math.min(47,iy+3);j++)
  for(let i=Math.max(0,ix-3);i<=Math.min(63,ix+3);i++)
   if(alpha[j*64+i]>20)return true;
 return false;
}
export function createPuppyMotion(box,image,sourceBounds,{factory=makeSurface,sourceAccess=false}={}){
 if(!Array.isArray(sourceBounds)||sourceBounds.length!==4||!sourceBounds.every(Number.isFinite)||
    sourceBounds[0]<0||sourceBounds[1]<0||sourceBounds[2]<=0||sourceBounds[3]<=0||sourceBounds[0]+sourceBounds[2]>80||sourceBounds[1]+sourceBounds[3]>65)
  throw Error("Invalid native puppy source bounds");
 let at=-100,serial=0,pose=puppyPose(0),prior=null,key="",damage=null,lastPhase=null,lastAge=null;
 // Private registry-backed source access is opt-in; the original image path stays unchanged.
 const painter=scratchPainter(PUPPY_RASTER,(g,p)=>sourceAccess?image(g,p):drawNativePuppy(g,image,p),factory,{cpuAlpha:true});
 function update(time,still){
  if(still)at=-100;
  const age=still?100:time-at,live=!still&&age<PUPPY_RETURN;
  // Native idle prominent cadence, actual RAF clock throughout click motion.
  const phase=still?0:live?time:Math.floor(time*AMBIENT_HZ)/AMBIENT_HZ;
  const sampleAge=live?Math.max(0,age):100;
  if(phase===lastPhase&&sampleAge===lastAge){damage=null;return {pose,damage,changed:false,active:live,serial,key};}
  lastPhase=phase;lastAge=sampleAge;
  const next=puppyPose(phase,sampleAge);
  const nextKey=[next.hop,next.land,next.rotation,next.sx,next.sy,next.dy].join(":");
  const changed=key!==nextKey;
  pose=next;damage=changed?puppyDamage(prior,next,box,sourceBounds):null;prior=next;key=nextKey;
  return {pose,damage,changed,active:live,serial,key};
 }
 function hit(point){
  if(!puppyPointInBox(box,point))return false;
  return rasterHit(painter.exactAlpha(pose,key),box,point);
 }
 function click(point,time,still){if(!hit(point))return false;if(!still&&time-at>=PUPPY_RETURN){at=time;serial++;}return true;}
 function depthSampler(){
  const alpha=painter.exactAlpha(pose,key),[x,y,w,h]=box;
  return (u,v)=>rasterAlphaAt(alpha,(u-x)*64/w,(v-y)*48/h);
 }
 const sourceKey=k=>{if(!sourceAccess||k!==key)throw Error('Unowned or stale puppy source pose');};
 return {update,hit,click,depthSampler,...(sourceAccess?{sourceRaster(k){sourceKey(k);return painter.source(pose,key);},sourceAlpha(k){sourceKey(k);return painter.exactAlpha(pose,key);}}:{}),paint(ctx){painter.paint(ctx,box,pose,key);return 1;},release:painter.release,snapshot:()=>({pose,at,serial,damage,key,...painter.snapshot()})};
}

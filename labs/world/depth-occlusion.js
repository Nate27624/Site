// A small alpha-only avatar stencil. Immutable occluder planes are captured
// from the original renderer during authoring, never read from the GPU at
// runtime. Ordinary flight only: existing tree/sofa/table/stair painter
// slots and seated/prop animation ownership are intentionally unchanged.
import {frontGap} from "../../src/engine/core/scene-space.js";
import {playerBounds} from "./player-atlas.js";

const finiteBox=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[1]<b[1]+b[3]&&a[0]+a[2]>b[0]&&a[1]+a[3]>b[1];
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
export function objectLevel(alpha){return alpha<78?0:alpha<139?1:alpha<206?2:3;}
const attenuation=[0,.20,.43,.62];

export function railInFront(rail,point,unit,rear){
 const [x,y]=point,[l,t,w,h]=rear;
 // Deliberately match the native rear sill exception; it is NOT a front
 // rail. The old renderer also suppresses every nearby foreground window.
 if(x>=l-24&&x<=l+w+24&&y>=t-30&&y<=t+h+70)return false;
 return rail.segments.some(([a,b])=>{
  const dx=b[0]-a[0],f=Math.abs(dx)<.001?.5:clamp((x-a[0])/dx,0,1),
    gap=a[1]+(b[1]-a[1])*f-y;
  return Math.abs(x-a[0]-f*dx)<rail.width+11/unit&&gap>0&&gap<rail.height+14/unit;
 });
}

export function prepareDepthOcclusion(meta,bytes){
 if(meta.version!==1||!finiteBox(meta.rear)||!(bytes instanceof Uint8Array)||bytes.length!==meta.bytes||bytes.length>2000000)
  throw Error("Invalid authored depth data");
 const ids=new Set();let offset=0;
 const groups=meta.groups.map(group=>{
  if(typeof group.id!=="string"||ids.has(group.id)||!finiteBox(group.base)||!group.planes.length)
    throw Error("Invalid depth group");
  ids.add(group.id);
  if(group.kind==="object"){
   const f=group.front;
   if(!(Number.isFinite(f)||Array.isArray(f)&&f.length>=2&&f.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&(!i||p[0]>f[i-1][0]))))throw Error("Invalid contact line");
  }else if(group.kind==="rail"){
   if(group.id==="observatory-rail"||!Number.isFinite(group.width)||!Number.isFinite(group.height)||group.width<=0||group.height<=0||
      !group.segments?.length||!group.segments.every(s=>s.length===2&&s.every(p=>p.length===2&&p.every(Number.isFinite))))
     throw Error("Invalid foreground rail");
  }else throw Error("Invalid depth kind");
  return {...group,planes:group.planes.map(p=>{
   const [w,h]=p.size;
   if(!finiteBox(p.box)||!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||p.offset!==offset||offset+w*h>bytes.length)
    throw Error("Invalid depth plane");
   offset+=w*h;
   return {...p,w,h,alpha:bytes.subarray(p.offset,offset)};
  })};
 });
 if(offset!==bytes.length)throw Error("Unused depth bytes");
 return {groups,rear:meta.rear,bytes:bytes.length};
}

export function activeDepth(data,point,unit,skipDesk=false,skipBag=false,puppyDepth=null){
 const bounds=playerBounds(point),active=[];
 for(const g of data.groups){
  if(skipDesk&&g.id==="desk-chair"||skipBag&&g.id==="lounge-beanbag")continue;
  const gap=g.kind==="object"?frontGap(g.base,g.front,...point):0;
  const opacity=g.kind==="object"?Math.min(1,gap*unit/8):railInFront(g,point,unit,data.rear)?1:0;
  if(opacity<=0)continue;
  for(const plane of g.planes)if(overlap(bounds,plane.box))active.push({plane,id:g.id,rail:g.kind==="rail",opacity});
  // The native lab-bench group explicitly includes lab-puppy. Only sample
  // dynamic source alpha when actual avatar bounds overlap this source and
  // the original front contact line places the avatar behind the bench.
  if(g.id==="lab-bench"&&puppyDepth&&overlap(bounds,puppyDepth.box))
    active.push({plane:{box:puppyDepth.box},sample:puppyDepth.prepare(),id:g.id,rail:false,opacity});
 }
 return active;
}

// Bilinear alpha sampling of a stored native silhouette. Pixel centers use
// the actual backing transform; no RGB surface or texture readback is needed.
export function sampleAlpha(p,x,y){
 const [l,t,w,h]=p.box;
 if(x<l||x>=l+w||y<t||y>=t+h)return 0;
 const u=clamp((x-l)*p.w/w-.5,0,p.w-1),v=clamp((y-t)*p.h/h-.5,0,p.h-1),
  a=Math.floor(u),b=Math.floor(v),r=Math.min(a+1,p.w-1),s=Math.min(b+1,p.h-1),f=u-a,d=v-b;
 return (p.alpha[b*p.w+a]*(1-f)+p.alpha[b*p.w+r]*f)*(1-d)+(p.alpha[s*p.w+a]*(1-f)+p.alpha[s*p.w+r]*f)*d;
}

const depthBuffers=(w,h)=>({object:new Float64Array(w*h),rail:new Float64Array(w*h),
 i0:new Int32Array(w),i1:new Int32Array(w),weight:new Float64Array(w)});

export function fillDepthImage(image,active,point,projection,buffers=depthBuffers(image.width,image.height)){
 const {scaleX,scaleY,originX,originY,offsetX,offsetY,unit}=projection;
 const {object,rail,i0,i1,weight}=buffers,w=image.width,h=image.height;
 object.fill(0);rail.fill(0);
 // Accumulate only the portion of each source intersecting the tiny avatar.
 // The horizontal sample indices/weights don't vary with the scanline.
 for(const a of active){
  const p=a.plane,[l,t,bw,bh]=p.box,ax=scaleX*l+offsetX-originX-.5,ay=scaleY*t+offsetY-originY-.5,
   left=clamp(Math.ceil(ax),0,w),right=clamp(Math.ceil(ax+scaleX*bw),0,w),
   top=clamp(Math.ceil(ay),0,h),bottom=clamp(Math.ceil(ay+scaleY*bh),0,h);
  if(left>=right||top>=bottom)continue;
  if(a.sample){
   for(let py=top;py<bottom;py++)for(let px=left;px<right;px++){
    const x=(originX+px+.5-offsetX)/scaleX,y=(originY+py+.5-offsetY)/scaleY,i=py*w+px;
    const alpha=a.sample(x,y)*a.opacity;object[i]+=alpha*(1-object[i]/255);
   }
   continue;
  }
  for(let px=left;px<right;px++){
   const x=clamp((px-ax)*p.w/(scaleX*bw)-.5,0,p.w-1);
   i0[px]=Math.floor(x);i1[px]=Math.min(i0[px]+1,p.w-1);weight[px]=x-i0[px];
  }
  const dest=a.rail?rail:object;
  for(let py=top;py<bottom;py++){
   const y=clamp((py-ay)*p.h/(scaleY*bh)-.5,0,p.h-1),b0=Math.floor(y),d=y-b0,
    r0=b0*p.w,r1=Math.min(b0+1,p.h-1)*p.w;
   for(let px=left;px<right;px++){
    const f=weight[px],i=py*w+px;
    const alpha=((p.alpha[r0+i0[px]]*(1-f)+p.alpha[r0+i1[px]]*f)*(1-d)+
      (p.alpha[r1+i0[px]]*(1-f)+p.alpha[r1+i1[px]]*f)*d)*a.opacity;
    dest[i]+=alpha*(1-dest[i]/255);
   }
  }
 }
 let masked=0,covered=0;
 // Bounds of the legacy center-coverage test, normalized to its 2x CSS
 // stencil instead of confusing a high-DPR backing with more overlap.
 const cx=point[0]+1/unit,cy=point[1]-18/unit,r2=(11.5/unit)**2;
 for(let py=0;py<h;py++){
  const y=(originY+py+.5-offsetY)/scaleY;
  for(let px=0;px<w;px++){
   const x=(originX+px+.5-offsetX)/scaleX,i=py*w+px;
   const level=objectLevel(object[i]);
   if(level&&(x-cx)**2+(y-cy)**2<r2)covered+=level;
   const alpha=Math.round(255*(1-attenuation[level])*(1-rail[i]/255));
   if(alpha<255)masked++;
   image.data[4*i+3]=alpha;
  }
 }
 return {maskedPixels:masked,overlap:covered*4*unit*unit/(scaleX*scaleY)>600};
}

// The final mask draw is reset to backing-pixel coordinates, not the world
// clip affine's addition/multiplication order. Share its exact support with
// the retained-avatar damage planner. playerBounds returns a fresh array.
export function depthScratchRect(point,{scaleX,scaleY,offsetX,offsetY}){
 const bounds=playerBounds(point),[x,y,w,h]=bounds;
 bounds[0]=Math.floor(x*scaleX+offsetX);
 bounds[1]=Math.floor(y*scaleY+offsetY);
 bounds[2]=Math.ceil(w*scaleX)+2;
 bounds[3]=Math.ceil(h*scaleY)+2;
 return bounds;
}

export function createDepthPainter(data,makeScratch=()=>{
 // Bounded offscreen mask scratch (plus one for multipart poses only); no
 // mounted scene or frame loop. Allocate lazily, release on tab suspension.
 return typeof OffscreenCanvas==="function"?new OffscreenCanvas(1,1):document.createElement("canvas");
}){
 let scratch=null,g=null,mask=null,buffers=null,previousKey=null,avatarScratch=null,avatarCtx=null;
 let previousPaintKey,previousMulti=false,paintValid=false,composites=0,compositeReuses=0,epoch=0;
 const empty=()=>({groups:[],railIds:[],maskedPixels:0,scratchPixels:scratch?scratch.width*scratch.height:0,alphaBytes:data.bytes});
 let last=empty();
 function release(){epoch++;if(scratch)scratch.width=scratch.height=1;if(avatarScratch)avatarScratch.width=avatarScratch.height=1;scratch=g=mask=buffers=avatarScratch=avatarCtx=null;previousKey=null;paintValid=false;previousPaintKey=undefined;last=empty();}
 function draw(ctx,point,projection,paint,multi=false,paintKey=undefined){
  const {scaleX,scaleY,offsetX,offsetY}=projection;
  const puppy=projection.puppyDepth;
  let dynamicKey="";
  if(puppy&&overlap(playerBounds(point),puppy.box)){
   const bench=data.groups.find(g=>g.id==="lab-bench");
   if(bench&&frontGap(bench.base,bench.front,...point)>0)dynamicKey=puppy.key;
  }
  const key=[...point,scaleX,scaleY,offsetX,offsetY,projection.unit,!!projection.skipDesk,!!projection.skipBag,dynamicKey].join(":");
  const unchanged=key===previousKey;
  const active=unchanged?null:activeDepth(data,point,projection.unit,projection.skipDesk,projection.skipBag,puppy);
  if(!unchanged&&!active.length){previousKey=key;paintValid=false;last=empty();return false;}
  if(unchanged&&!last.maskedPixels)return false;
  // Round outward with a guard. Constants bound this scratch irrespective
  // of screen size; world backing itself is already limited to 2.1 MP.
  const [originX,originY,width,height]=depthScratchRect(point,projection);
  if(width<=0||height<=0||width*height*(multi?2:1)>65536)throw Error("Depth scratch exceeds bounded avatar extent");
  if(!scratch){scratch=makeScratch();g=scratch.getContext("2d",{alpha:true});if(!g)throw Error("Depth scratch context unavailable");}
  if(!mask||width!==scratch.width||height!==scratch.height){
   scratch.width=width;scratch.height=height;mask=g.createImageData(width,height);buffers=depthBuffers(width,height);
  }
  if(!unchanged){
   const report=fillDepthImage(mask,active,point,{...projection,originX,originY},buffers);
   last={groups:[...new Set(active.filter(a=>!a.rail).map(a=>a.id))],
    railIds:[...new Set(active.filter(a=>a.rail).map(a=>a.id))],...report,scratchPixels:width*height,alphaBytes:data.bytes};
   previousKey=key;paintValid=false;
  }
  if(!last.maskedPixels)return false;
  // The mask is destination alpha only. source-in discards the mask outside
  // the avatar, including compact atlas trimming, and preserves sprite RGB.
  const reuse=unchanged&&paintValid&&paintKey!==undefined&&previousPaintKey===paintKey&&previousMulti===multi;
  if(!reuse){
  g.resetTransform();g.putImageData(mask,0,0);g.save();
  try{
   g.globalCompositeOperation="source-in";g.globalAlpha=1;
   if(multi){
    // source-in consumes its destination on EACH drawing command. A vector
    // wheel/jet/body pose must first be flattened or its earlier components
    // (and portions of its mask) disappear. Only a real masked rolling pose
    // uses this second tiny, unmounted, suspend-released scratch.
    if(!avatarScratch){avatarScratch=makeScratch();avatarCtx=avatarScratch.getContext("2d",{alpha:true});if(!avatarCtx)throw Error("Avatar scratch unavailable");}
    if(avatarScratch.width!==width||avatarScratch.height!==height){avatarScratch.width=width;avatarScratch.height=height;}
    avatarCtx.resetTransform();avatarCtx.clearRect(0,0,width,height);avatarCtx.save();
    try{avatarCtx.setTransform(scaleX,0,0,scaleY,offsetX-originX,offsetY-originY);paint(avatarCtx);}
    finally{avatarCtx.restore();}
    g.drawImage(avatarScratch,0,0);
   }else{
    g.setTransform(scaleX,0,0,scaleY,offsetX-originX,offsetY-originY);paint(g);
   }
  }finally{g.restore();}
  paintValid=true;previousPaintKey=paintKey;previousMulti=multi;composites++;
  }else compositeReuses++;
  ctx.save();
  try{ctx.resetTransform();ctx.globalAlpha*=last.overlap ? .84 : 1;ctx.drawImage(scratch,originX,originY);}
  finally{ctx.restore();}
  return true;
 }
 return {draw,release,get epoch(){return epoch;},reset(){epoch++;previousKey=null;paintValid=false;previousPaintKey=undefined;last=empty();},snapshot:()=>({...last,composites,compositeReuses,avatarScratchPixels:avatarScratch?avatarScratch.width*avatarScratch.height:0})};
}

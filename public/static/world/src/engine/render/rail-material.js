import {canvas2D} from "./canvas-context.js";
// Shared source-sampled stair rail material and geometry cache.
export function createRailMaterial({stage,lookup,getContext,setContext,prepareCutout}) {
 const $=lookup;
// Material swatches sampled from the front beam of the lower stair landing
// (assets/layered/stair-rail-left.webp, original unscaled coordinates).
// Keep the existing rail profiles, posts and depth geometry independent from
// their finish, and share these same swatches with the rooftop sprite pass.
const landingRailMaterial=stage.landingRailMaterial=Object.freeze({
 outline:'#4c292e', // (56,179)
 crown:'#be7451',   // (56,175)
 light:'#da9370',   // (56,174)
 glint:'#dd9a76',   // (66,177)
 face:'#824531',    // (66,179)
 shade:'#6c392d',   // (66,180)
 edge:'#5b2b29'     // (56,177)
});
// Keep the main stair’s existing post cutouts, dimensions and registration.
// The left image retains the lower landing front beam and newels at native
// pixels; use that material only, never its larger silhouette or floor trim.
let timberMaterialRevision=0,landingStock=null;
function landingRailStock(){
 const left=$('layered-stair-rail-left'),right=$('layered-stair-rail-right');
 if(!left.complete||!right.complete||!left.naturalWidth||!right.naturalWidth)return null;
 if(landingStock?.revision===timberMaterialRevision)return landingStock;
 // Same source-sampled stock, prepared off the startup thread when
 // the canonical rail cutouts are loaded. Native source extraction handles
 // a changed or missing prepared image.
 const strip=prepareCutout('rail-strip',[left,right]),posts=prepareCutout('rail-posts',[left,right]);
 return landingStock={revision:timberMaterialRevision,strip,posts};
}
const timberCapCut=new Path2D('M132 5L140 2 148 5V17L147 19V34L149 35V43L141 46 131 43V36L132 34Z');
const timberBalusterCut=new Path2D('M92 39L99 38V59L101 61V64L97 66L91 64V61L92 60Z');
function timberPost(x,y,top,{major=false,scale=1,height}={}){
 const g=getContext();
 const timber=$('layered-stair-rail-right');
 if(!timber.complete||!timber.naturalWidth)return;
 g.save();g.translate(x,y);
 if(major){
  g.scale(scale,height===undefined?scale:height/44);
  g.translate(-140,-46);
  g.clip(timberCapCut);
 }else{
  g.scale(.72*scale,Math.max(1,y-top+1.2)/28);
  g.translate(-96,-66);
  g.clip(timberBalusterCut);
 }
 g.drawImage(landingRailStock()?.posts||timber,0,0);g.restore();
}
function paintTimberBeam(beam){
 const g=getContext();
 const stock=landingRailStock();
 if(!stock){
  for(const [profile,color] of beam.bands){g.fillStyle=color;g.fill(profile)}
  return;
 }
 if(beam.revision!==stock.revision){
  const {points,height,scale}=beam;
  const l=Math.floor(Math.min(...points.map(p=>p[0])))-1,r=Math.ceil(Math.max(...points.map(p=>p[0])))+1;
  const t=Math.floor(Math.min(...points.map(p=>p[1]))-height-4*scale)-1,b=Math.ceil(Math.max(...points.map(p=>p[1]))-height+4*scale)+1;
  const sheet=document.createElement('canvas');sheet.width=(r-l)*2;sheet.height=(b-t)*2;
  const brush=canvas2D(sheet);brush.setTransform(2,0,0,2,-2*l,-2*t);
  for(const [profile,color] of beam.bands){brush.fillStyle=color;brush.fill(profile)}
  // Apply the real grain along each existing segment. The entire ribbon
  // stays the mask: join rounding and its thin edge alpha remain intact.
  brush.globalCompositeOperation='source-atop';brush.globalAlpha=.57;
  const grain=brush.createPattern(stock.strip,'repeat-x');
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[nx,ny]=points[i],span=nx-x;
   if(span<=0)continue;
   brush.save();
   brush.transform(1,(ny-y)/span,0,7.3*scale/stock.strip.height,x,y-height-3.65*scale);
   grain.setTransform(new DOMMatrix().translate(points[0][0]-x,0));
   brush.fillStyle=grain;brush.fillRect(0,0,span+.08,stock.strip.height);
   brush.restore();
  }
  beam.revision=stock.revision;beam.canvas=sheet;beam.draw=[l,t,r-l,b-t];
 }
 g.drawImage(beam.canvas,...beam.draw);
}
// Retain the rail pixels while the lanterns and vines animate separately.
function staticTimber([x,y,w,h],paint){
 let cache,revision=-1;
 return ()=>{
  const timber=$('layered-stair-rail-right');
  if(!timber.complete||!timber.naturalWidth)return;
  if(!cache||revision!==timberMaterialRevision){
   cache=document.createElement('canvas');cache.width=w*2;cache.height=h*2;
   revision=timberMaterialRevision;
   const previous=getContext(),g=canvas2D(cache);setContext(g);
   g.setTransform(2,0,0,2,-x*2,-y*2);
   try{paint()}finally{setContext(previous)}
  }
  getContext().drawImage(cache,x,y,w,h);
 };
}
// Shape the handrail as a single ribbon. Both its outer edge and its grain
// follow the same tangent curves, so there are no seams at the landing bends.
function timberBeam(points,height,scale=1){
 function side(out,offset,reverse){
  const verts=reverse?points.slice().reverse():points;
  const yOffset=offset*scale-height;
  const start=verts[0];
  if(reverse)out.lineTo(start[0],start[1]+yOffset);
  else out.moveTo(start[0],start[1]+yOffset);
  for(let i=1;i<verts.length-1;i++){
   const [x,y]=verts[i],a=verts[i-1],b=verts[i+1];
   const before=Math.hypot(a[0]-x,a[1]-y),after=Math.hypot(b[0]-x,b[1]-y);
   const index=reverse?verts.length-1-i:i;
   const trim=Math.min(index<=2?7.5:3.5,before*.38,after*.38);
   out.lineTo(x+(a[0]-x)*trim/before,y+yOffset+(a[1]-y)*trim/before);
   out.quadraticCurveTo(x,y+yOffset,x+(b[0]-x)*trim/after,y+yOffset+(b[1]-y)*trim/after);
  }
  const end=verts.at(-1);
  out.lineTo(end[0],end[1]+yOffset);
 }
 // These bands describe geometry, not color. Keep the narrow edge glint
 // and same ribbon footprint through the mitered corners.
 const {outline,crown,light,glint,face,shade,edge}=landingRailMaterial;
 const bands=[
  [-3.65,3.65,outline],[-3.22,.76,crown],[-2.77,-.18,light],
  [-2.48,-1.9,glint],[-.26,2.24,face],[1.91,3.1,shade],
  [2.76,3.38,edge]
 ];
 return {points,height,scale,bands:bands.map(([from,to,color])=>{
  const path=new Path2D();
  side(path,from,false);side(path,to,true);path.closePath();
  return [path,color];
 })};
}
 return {timberBeam,timberPost,paintTimberBeam,staticTimber,
  invalidate:()=>{timberMaterialRevision++}};
}

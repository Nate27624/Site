// Source-only support/paint proof. No actual monitor borrow, GL upload,
// renderer command, public authority, alternate actor clock or finite atlas.
import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintInBox} from "./painter-slots.js";
import {FROG_BOX,recordFrogFlight,frogButtMiterOutline} from "./native-frog-source.js";
import {parseNativeClipPath} from "./native-shelf-clip.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD frog raster support: "+m);};
export const FROG_PROJECTED_RASTER_RESERVE=F([0,0,66,38]),FROG_PROJECTED_RASTER_MAX=1458,FROG_MAX_PROJECTION=Math.sqrt(2100000/(1344*862));
const APRON=2,eps=1e-10,plans=new WeakMap();
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const point=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
const project=(p,[x,y])=>[p[0]*x+p[2],p[1]*y+p[3]];
const corners=([x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]];
const rectOf=(pts)=>{const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];};
function boundsOf(c,p){
 if(c.kind==="native-vector-path"){
  let pts;
  if(c.paint==="fill"){const loops=parseNativeClipPath(c.svg);need(loops.length===1&&loops[0].every(e=>e.kind==="line"),"nonlinear body fill");pts=loops[0].map(e=>e.from);}
  else {need(c.paint==="stroke"&&c.lineCap==="butt"&&c.lineJoin==="miter"&&c.ops.length===3&&c.lineWidth===.6,"body stroke changed");pts=frogButtMiterOutline(c.ops.map(q=>q.args),c.lineWidth);}
  return rectOf(pts.map(x=>project(p,point(c.matrix,x))));
 }
 need(c.kind==="shape"&&["rect","ellipse"].includes(c.shape),"unknown original body primitive");
 if(c.shape==="rect"){need(c.stroke===0,"unexpected body rect stroke");return rectOf(corners(c.rect).map(x=>project(p,point(c.matrix,x))));}
 const [x,y,w,h]=c.rect,[a,b,d,e]=c.matrix,rx=w/2,ry=h/2,center=project(p,point(c.matrix,[x+rx,y+ry])),stroke=c.stroke/2;
 const hx=p[0]*(Math.hypot(a*rx,d*ry)+stroke*Math.hypot(a,d)),hy=p[1]*(Math.hypot(b*rx,e*ry)+stroke*Math.hypot(b,e));
 return [center[0]-hx,center[1]-hy,center[0]+hx,center[1]+hy];
}
function add(rows,y,l,r){if(l>=r)return;const a=rows.get(y)??[];a.push([l,r]);rows.set(y,a);}
function addRect(rows,b){const l=Math.floor(b[0]-APRON-eps),r=Math.ceil(b[2]+APRON+eps),t=Math.floor(b[1]-APRON-eps),z=Math.ceil(b[3]+APRON+eps);for(let y=t;y<z;y++)add(rows,y,l,r);}
function addEllipse(rows,c,p){
 // Post-sink source is exclusively axis-aligned original ring/droplet
 // ellipses. Filled outer ellipse conservatively covers a hollow ring.
 need(c.kind==="shape"&&c.shape==="ellipse"&&c.matrix[1]===0&&c.matrix[2]===0&&c.matrix[0]===1&&c.matrix[3]===1&&[0,.8].includes(c.stroke),"unqualified splash ellipse");
 const [x,y,w,h]=c.rect,a=w*p[0]/2,b=h*p[1]/2,[cx,cy]=project(p,point(c.matrix,[x+w/2,y+h/2])),dx=APRON+c.stroke*p[0]/2+eps,dy=APRON+c.stroke*p[1]/2+eps;
 need(a>0&&b>0,"empty splash ellipse");
 // Pixel cells intersecting the ellipse dilated by a square stroke/apron
 // have a disjoint row cover; its union lies inside the additional 1px
 // square dilation used for the analytic area bound.
 for(let row=Math.floor(cy-b-dy);row<Math.ceil(cy+b+dy);row++){
  const dist=Math.max(0,row-cy,cy-(row+1)),u=Math.max(0,dist-dy)/b;
  if(u>1+eps)continue;const hx=a*Math.sqrt(Math.max(0,1-Math.min(1,u)**2))+dx;
  add(rows,row,Math.floor(cx-hx),Math.ceil(cx+hx));
 }
}
function merge(rows){
 const result=[],active=new Map();let prev=null;
 for(const [y,list] of [...rows].sort((a,b)=>a[0]-b[0])){
  const merged=[];for(const [l,r] of list.sort((a,b)=>a[0]-b[0])){const last=merged.at(-1);if(last&&l<=last[1])last[1]=Math.max(last[1],r);else merged.push([l,r]);}
  const next=new Map();for(const [l,r] of merged){const key=l+":"+r,old=prev===y-1?active.get(key):null;if(old){old[3]++;next.set(key,old);}else{const q=[l,y,r-l,1];result.push(q);next.set(key,q);}}
  active.clear();for(const [k,v] of next)active.set(k,v);prev=y;
 }
 return result;
}
export function planFrogProjectedSupport(phase,p){
 need(finite(p)&&p.length===4&&p[0]>0&&p[1]>0&&p[0]<=FROG_MAX_PROJECTION+eps&&p[1]<=FROG_MAX_PROJECTION+eps,"projection exceeds shared backing cap");
 need(phase===null||Number.isFinite(phase)&&phase>=0&&phase<1.28,"inactive or invalid original phase");
 const rows=new Map(),original=phase===null?[]:recordFrogFlight(phase),normalized=phase===null?1:(phase-.7)/.58;
 if(original.length){
  if(phase<.7||normalized<.18){
   const bb=original.map(c=>boundsOf(c,p));addRect(rows,[Math.min(...bb.map(x=>x[0])),Math.min(...bb.map(x=>x[1])),Math.max(...bb.map(x=>x[2])),Math.max(...bb.map(x=>x[3]))]);
  }else for(const c of original)addEllipse(rows,c,p);
 }
 const parts=merge(rows),pixels=parts.reduce((n,q)=>n+q[2]*q[3],0);
 const rect=parts.length?(()=>{const l=Math.min(...parts.map(q=>q[0])),t=Math.min(...parts.map(q=>q[1]));return [l,t,Math.max(...parts.map(q=>q[0]+q[2]))-l,Math.max(...parts.map(q=>q[1]+q[3]))-t];})():null;
 need(pixels<=FROG_PROJECTED_RASTER_MAX&&(!rect||rect[2]<=66&&rect[3]<=38),"sparse cap/reserve exceeded");
 const plan=F({phase,rect:rect?F(rect):null,parts:F(parts.map(F)),pixels,bytes:pixels*4,sourceOnly:true,borrowHeld:true});
 plans.set(plan,F([...p]));return plan;
}
// Diagnostic-only operation witness, not a monitor-owner borrow. The caller
// must provide an isolated fake/recording context; no runtime calls this.
// Exact integer destination shift retains original world pixel phase.
// This models world.js direct projected Canvas, not legacy fixed-density
// 220×170 DOM flight canvas sampling. Transparent intermediate rounding
// against actual opaque art remains unqualified.
export function paintFrogRasterDiagnostic(g,plan,{Path=Path2D}={}){
 const p=plans.get(plan);need(p,"foreign diagnostic support plan");if(!plan.rect)return false;
 const [x,y]=plan.rect,[ax,ay,aw,ah]=FROG_PROJECTED_RASTER_RESERVE;
 g.save();try{
  g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(ax,ay,aw,ah);g.clip();g.clearRect(ax,ay,aw,ah);
  g.globalAlpha=1;g.globalCompositeOperation="source-over";g.lineCap="butt";g.lineJoin="miter";g.miterLimit=10;
  g.setTransform(p[0],0,0,p[1],p[2]-x+ax,p[3]-y+ay);
  paintInBox(g,FROG_BOX,110,85,()=>drawPondFrogFlight(g,plan.phase,{...worldPaintHelpers(g),Path}));
 }finally{g.restore();}
 return true;
}

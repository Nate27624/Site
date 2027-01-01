// Original legacy 220×170 (2×) frog surface is distinct from world.js
// direct projected Canvas. This diagnostic proves conditional geometric
// support for a 1-source-pixel AA allowance + bilinear resampling ONLY.
// CSS image-rendering:auto does not guarantee that filter or exact color.
// No runtime, scratch allocation, monitor borrowing, writer or rendering.
import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {createNativePath,createNativeVectorRecorder} from "./native-vector-recorder.js";
import {FROG_BOX,recordFrogFlight,frogButtMiterOutline} from "./native-frog-source.js";
import {FROG_MAX_PROJECTION,FROG_PROJECTED_RASTER_MAX,FROG_PROJECTED_RASTER_RESERVE} from "./native-frog-projected-raster-source.js";
import {parseNativeClipPath} from "./native-shelf-clip.js";
const F=Object.freeze,need=(v,s)=>{if(!v)throw Error("HOLD fixed frog source: "+s);},EPS=1e-10,AA=1,APRON=2;
export const FROG_FIXED_SIZE=F([220,170]),FROG_FIXED_SCALE=2;
const point=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]],src=([x,y])=>[2*(x-FROG_BOX[0]),2*(y-FROG_BOX[1])];
const corners=([x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]];
const rectOf=pts=>[Math.min(...pts.map(q=>q[0])),Math.min(...pts.map(q=>q[1])),Math.max(...pts.map(q=>q[0])),Math.max(...pts.map(q=>q[1]))];
export function recordFixedFrogFlight(phase){
 need(Number.isFinite(phase)&&phase>=0&&phase<=1.28,"invalid literal phase");
 // Original registerPondFrog paintFrogFlight uses this initial transform
 // and transparent full canvas clear. The source recorder measures paint
 // ops; it does not allocate/clear a real 37,400px canvas.
 const g=createNativeVectorRecorder();g.lineCap="butt";g.lineJoin="miter";
 g.scale(2,2);drawPondFrogFlight(g,phase,{...worldPaintHelpers(g),Path:createNativePath});return g.finish();
}
function bounds(c){
 if(c.kind==="native-vector-path"){
  const pts=c.paint==="fill"?parseNativeClipPath(c.svg)[0].map(e=>e.from):frogButtMiterOutline(c.ops.map(z=>z.args),c.lineWidth);
  return rectOf(pts.map(v=>src(point(c.matrix,v))));
 }
 if(c.shape==="rect")return rectOf(corners(c.rect).map(v=>src(point(c.matrix,v))));
 need(c.kind==="shape"&&c.shape==="ellipse","unknown literal primitive");
 const [x,y,w,h]=c.rect,[a,b,d,e]=c.matrix,rx=w/2,ry=h/2,center=src(point(c.matrix,[x+rx,y+ry])),stroke=c.stroke/2;
 const hx=2*(Math.hypot(a*rx,d*ry)+stroke*Math.hypot(a,d)),hy=2*(Math.hypot(b*rx,e*ry)+stroke*Math.hypot(b,e));
 return [center[0]-hx,center[1]-hy,center[0]+hx,center[1]+hy];
}
function add(rows,y,l,r){if(l>=r)return;const a=rows.get(y)??[];a.push([l,r]);rows.set(y,a);}
function sourceRow(rows,y,l,r){if(y<0||y>=170)return;add(rows,y,Math.max(0,l),Math.min(220,r));}
function addSrcRect(rows,b){
 const l=Math.floor(b[0]-AA-EPS),r=Math.ceil(b[2]+AA+EPS);
 for(let y=Math.max(0,Math.floor(b[1]-AA-EPS));y<Math.min(170,Math.ceil(b[3]+AA+EPS));y++)sourceRow(rows,y,l,r);
}
function addSrcEllipse(rows,c){
 need(c.kind==="shape"&&c.shape==="ellipse"&&c.matrix[1]===0&&c.matrix[2]===0&&c.matrix[0]===1&&c.matrix[3]===1&&[0,.8].includes(c.stroke),"unknown splash source");
 const [x,y,w,h]=c.rect,a=w,b=h,[cx,cy]=src(point(c.matrix,[x+w/2,y+h/2])),d=AA+c.stroke+EPS;
 for(let row=Math.max(0,Math.floor(cy-b-d));row<Math.min(170,Math.ceil(cy+b+d));row++){
  const dist=Math.max(0,row-cy,cy-(row+1)),u=Math.max(0,dist-d)/b;
  if(u>1+EPS)continue;const hx=a*Math.sqrt(Math.max(0,1-Math.min(1,u)**2))+d;
  sourceRow(rows,row,Math.floor(cx-hx),Math.ceil(cx+hx));
 }
}
function rowUnion(list){
 const out=[];for(const [l,r] of list.sort((a,b)=>a[0]-b[0])){const last=out.at(-1);if(last&&l<=last[1])last[1]=Math.max(last[1],r);else out.push([l,r]);}return out;
}
function mergedParts(rows){
 const result=[],active=new Map();let prev=null;
 for(const [y,list] of [...rows].sort((a,b)=>a[0]-b[0])){
  const next=new Map();for(const [l,r] of rowUnion(list)){const key=l+":"+r,old=prev===y-1?active.get(key):null;if(old){old[3]++;next.set(key,old);}else{const q=[l,y,r-l,1];result.push(q);next.set(key,q);}}
  active.clear();for(const [k,v] of next)active.set(k,v);prev=y;
 }
 return result;
}
function summarize(parts){
 if(!parts.length)return {rect:null,pixels:0};
 const l=Math.min(...parts.map(q=>q[0])),t=Math.min(...parts.map(q=>q[1]));
 return {rect:[l,t,Math.max(...parts.map(q=>q[0]+q[2]))-l,Math.max(...parts.map(q=>q[1]+q[3]))-t],pixels:parts.reduce((n,q)=>n+q[2]*q[3],0)};
}
export function planFixedFrogConditionalSupport(phase,p){
 need(phase===null||Number.isFinite(phase)&&phase>=0&&phase<1.28,"invalid original phase");
 need(Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0&&p[0]<=FROG_MAX_PROJECTION+EPS&&p[1]<=FROG_MAX_PROJECTION+EPS,"projection exceeds cap");
 const original=phase===null?[]:recordFrogFlight(phase),sourceRows=new Map(),projectedRows=new Map(),body=phase!==null&&(phase<.7||(phase-.7)/.58<.18);
 if(original.length){
  if(body){const bb=original.map(bounds);addSrcRect(sourceRows,[Math.min(...bb.map(x=>x[0])),Math.min(...bb.map(x=>x[1])),Math.max(...bb.map(x=>x[2])),Math.max(...bb.map(x=>x[3]))]);}
  else for(const c of original)addSrcEllipse(sourceRows,c);
 }
 // A source texel centered at i+.5 influences only centers within one
 // source texel for bilinear. Thus a span [l,r) can reach [l-.5,r+.5].
 // Original CSS source→world maps u/2 + box origin. Use exact global
 // device pixel centers (i+.5), then conservative 2px destination apron.
 const fx=u=>p[0]*(FROG_BOX[0]+u/2)+p[2],fy=v=>p[1]*(FROG_BOX[1]+v/2)+p[3];
 const low=x=>Math.ceil(x-.5-EPS),high=x=>Math.floor(x-.5+EPS)+1;
 for(const [row,a] of sourceRows)for(const [l,r] of rowUnion(a)){
  const x0=low(fx(l-.5)-APRON),x1=high(fx(r+.5)+APRON),y0=low(fy(row-.5)-APRON),y1=high(fy(row+1.5)+APRON);
  for(let y=y0;y<y1;y++)add(projectedRows,y,x0,x1);
 }
 const sourceParts=mergedParts(sourceRows),parts=mergedParts(projectedRows),source=summarize(sourceParts),projected=summarize(parts);
 // Conservative general bound: one rectangle for body/sink; for splash,
 // at most two concentric nested rings (one interval) and seven droplets
 // per projected row, no more than 34 rows from continuous 17.9-world
 // maximum height + 2.5-world fixed-grid/filter expansion + 6 device.
 const partsBound=body?1:272;
 need(parts.length<=partsBound,"conditional region count exceeds proof");
 const fit=projected.pixels<=FROG_PROJECTED_RASTER_MAX&&(!projected.rect||projected.rect[2]<=FROG_PROJECTED_RASTER_RESERVE[2]&&projected.rect[3]<=FROG_PROJECTED_RASTER_RESERVE[3]);
 return F({phase,sourceRect:source.rect?F(source.rect):null,sourcePixels:source.pixels,sourceParts:F(sourceParts.map(F)),rect:projected.rect?F(projected.rect):null,pixels:projected.pixels,parts:F(parts.map(F)),bytes:projected.pixels*4,partsBound,fitsExistingCap:fit,conditionalBilinear:true,exactOriginalCSSColor:false,sourceOnly:true});
}

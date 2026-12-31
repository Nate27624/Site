// Exact c75 river ribbon source, shared GPU renderer descriptor producers.
// Pure module: no Canvas, DOM, new clocks, texture uploads, or pixel reads.
export const WATER_FLOW_BOX=Object.freeze([38.390625,484,179.984375,333.59375]);
export const WATERFALL_TILES=Object.freeze([
 Object.freeze({key:'waterfall-veil',width:225,height:186,period:2.84,delay:0,alpha:.72}),
 Object.freeze({key:'waterfall-streaks',width:225,height:142,period:1.64,delay:.546,alpha:.86}),
]);
export function waterfallSourcePolygon(box=WATER_FLOW_BOX){
 const h=225*box[3]/box[2];
 return [[6,80],[56,98],[112.5,119],[169,140],[218,160],[216,h],[6,h]];
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0)*.5;
// The native near-collinear crest vertices have mixed turn signs. Use ear clipping,
// not an unchecked convex polygon assumption; preserve every original vertex.
export function triangulateWaterfall(p){
 const orient=Math.sign(area(p)),indices=p.map((_,i)=>i),out=[];
 const inside=(q,a,b,c)=>orient*cross(a,b,q)>=-1e-10&&orient*cross(b,c,q)>=-1e-10&&orient*cross(c,a,q)>=-1e-10;
 while(indices.length>3){
  let found=false;
  for(let i=0;i<indices.length;i++){
   const a=indices[(i+indices.length-1)%indices.length],b=indices[i],c=indices[(i+1)%indices.length];
   if(orient*cross(p[a],p[b],p[c])<=1e-10)continue;
   if(indices.some(q=>q!==a&&q!==b&&q!==c&&inside(p[q],p[a],p[b],p[c])))continue;
   out.push([p[a],p[b],p[c]]);indices.splice(i,1);found=true;break;
  }
  if(!found)throw Error('Unsupported authored waterfall polygon');
 }
 out.push(indices.map(i=>p[i]));return out;
}
function clipY(poly,edge,keep){
 const out=[];for(let i=0;i<poly.length;i++){
  const a=poly[(i+poly.length-1)%poly.length],b=poly[i],A=keep(a[1],edge),B=keep(b[1],edge);
  if(A!==B){const f=(edge-a[1])/(b[1]-a[1]);out.push([a[0]+(b[0]-a[0])*f,edge])}
  if(B)out.push(b);
 }return out;
}
function rectQuad(x,y,w,h){return [x,y,x+w,y,x,y+h,x+w,y+h]}
export function waterfallCommands(time,{box=WATER_FLOW_BOX,still=false}={}){
 if(!Number.isFinite(time)||time<0||box.length!==4||!box.every(Number.isFinite)||box[2]<=0||box[3]*225/box[2]<=160)throw Error('Invalid native waterfall geometry');
 const t=still?0:time,[x,y,w,h]=box,s=w/225,depth=h/s,poly=waterfallSourcePolygon(box);
 const clipPolygon=poly.map(([u,v])=>[x+u*s,y+v*s]);
 const faces=triangulateWaterfall(poly),out=[];
 for(const tile of WATERFALL_TILES){
  // Preserve native separate source-clamped drawImage tile repeats. No UV interpolation
  // across opposite repeat edges or into atlas neighbor; source is full immutable texture.
  for(let v=((((t+tile.delay)/tile.period)%1)-1)*tile.height;v<depth;v+=tile.height){
   const mesh=[];
   for(const face of faces){
    const clipped=clipY(clipY(face,v,(a,b)=>a>=b),v+tile.height,(a,b)=>a<=b);
    for(let i=1;i+1<clipped.length;i++){
     const tri=[clipped[0],clipped[i],clipped[i+1]];
     if(Math.abs(area(tri))<1e-9)continue;
     for(const [u,q] of tri)mesh.push(x+u*s,y+q*s,u,q-v);
    }
   }
   // Source quads reflect exactly each native drawImage, including fully clipped
   // first tile. Mesh contains triangle-list vertices [world x,y,source u,v].
   out.push({kind:'repeat-sprite',key:tile.key,source:[0,0,tile.width,tile.height],
    quad:rectQuad(x,y+v*s,w,tile.height*s),alpha:tile.alpha,parentLocal:null,
    clipPolygon,mesh,uvClamp:'source-edge',nativeTileTop:v,repeatAxis:'y'});
  }
 }
 return out;
}
// Update once in common engine tick; paint is pure, hidden parks no commands.
export function createWaterfallGpuActor(box=WATER_FLOW_BOX){
 let priorTime=null,commands=null;
 return {update({time,visible=true,reduced=false}){
  if(!visible){priorTime=null;commands=null;return null}
  const t=reduced?0:time;
  if(t!==priorTime){commands=waterfallCommands(t,{box});priorTime=t}
  return commands;
 },get commands(){return commands}}
}

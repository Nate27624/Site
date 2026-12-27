// Pure local presentation planning. Rectangles are output backing pixels,
// not viewport CSS coordinates; callers project source dirty rectangles once.
// Static plates and moving commands use the same original painter order.
const valid=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0;
const intersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const area=b=>b[2]*b[3];
function union(a,b){
 const l=Math.min(a[0],b[0]),t=Math.min(a[1],b[1]);
 return [l,t,Math.max(a[0]+a[2],b[0]+b[2])-l,Math.max(a[1]+a[3],b[1]+b[3])-t];
}
function clip(b,full,pad){
 const l=Math.max(0,Math.floor(b[0]-pad)),t=Math.max(0,Math.floor(b[1]-pad));
 const r=Math.min(full[2],Math.ceil(b[0]+b[2]+pad)),d=Math.min(full[3],Math.ceil(b[1]+b[3]+pad));
 return r>l&&d>t?[l,t,r-l,d-t]:null;
}
// Null dirty regions request the full command. Rectangles outside a source
// are conservative (not clipped to a guessed alpha mask). A source which
// moves must invalidate both the former and new output footprint.
export function projectPlaneDirty(sourceBox,sourceSize,regions=null){
 if(!valid(sourceBox)||!Array.isArray(sourceSize)||sourceSize.length!==2||!sourceSize.every(n=>Number.isFinite(n)&&n>0))return null;
 if(!Array.isArray(regions)||!regions.length||regions.some(b=>!valid(b)))return [sourceBox.slice()];
 const [x,y,w,h]=sourceBox,[sw,sh]=sourceSize;
 return regions.map(([l,t,rw,rh])=>[x+l*w/sw,y+t*h/sh,rw*w/sw,rh*h/sh]);
}
// Redraw every intersecting painter command, including any fixed foreground
// art. A clip around each region prevents double-alpha at its edges. The
// rectangles are disjoint after merging; distinct moving effects stay local.
export function planStaticPlaneFrame({width,height,commands,dirty,pad=1,maxRegions=12,maxAreaRatio=.65}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||!Array.isArray(commands)||commands.some(c=>!valid(c.box)))throw new TypeError('Invalid plane surface or painter command');
 const full=[0,0,width,height];
 const make=regions=>regions.map(rect=>({rect,indices:commands.flatMap((c,i)=>intersects(c.box,rect)?[i]:[])}));
 if(!Array.isArray(dirty)||dirty.some(b=>!valid(b)))return make([full]);
 if(!dirty.length)return [];
 const regions=[];
 for(const b of dirty){
  let rect=clip(b,full,pad);if(!rect)continue;
  // Merging can create a new overlap with an earlier rectangle.
  for(let i=0;i<regions.length;){
   if(intersects(rect,regions[i])){rect=union(rect,regions.splice(i,1)[0]);i=0;}
   else i++;
  }
  regions.push(rect);
 }
 if(regions.length>maxRegions||regions.reduce((n,b)=>n+area(b),0)>area(full)*maxAreaRatio)return make([full]);
 return make(regions);
}

// One union clip replays each intersecting command exactly once. With many
// small disjoint lights, the prior per-rectangle plan may draw the same
// image repeatedly or fall back to a full surface solely on region count.
// The rects are already disjoint and backing-pixel aligned, so the union
// clip plus a single clear has the same coverage and source-over order.
export function planStaticPlanePass({width,height,commands,dirty,pad=1,maxRegions=64,maxAreaRatio=.65}){
 const regions=planStaticPlaneFrame({width,height,commands,dirty,pad,maxRegions,maxAreaRatio});
 if(!regions.length)return {rects:[],indices:[],pixels:0,full:false};
 const touched=new Uint8Array(commands.length);
 let pixels=0;
 for(const {rect,indices} of regions){
  pixels+=rect[2]*rect[3];for(const i of indices)touched[i]=1;
 }
 return {rects:regions.map(r=>r.rect),indices:commands.flatMap((_,i)=>touched[i]?[i]:[]),pixels,
  full:regions.length===1&&regions[0].rect[2]===width&&regions[0].rect[3]===height};
}

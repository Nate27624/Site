// Source cropping keeps the original image-to-world affine mapping. The
// existing device-space dirty clip remains authoritative; a sampling guard
// ensures the clipped pixels see the same neighboring source texels.
export function plateSubrect(rect,width,height,dirty,guard=4){
 if(!dirty)return {source:[0,0,width,height],dest:rect,full:true};
 const [x,y,w,h]=rect;let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
 for(const [dx,dy,dw,dh] of dirty){
  const a=Math.max(x,dx),c=Math.max(y,dy),e=Math.min(x+w,dx+dw),f=Math.min(y+h,dy+dh);
  if(e<=a||f<=c)continue;l=Math.min(l,a);t=Math.min(t,c);r=Math.max(r,e);b=Math.max(b,f);
 }
 if(!(l<r&&t<b))return null;
 const a=Math.max(0,Math.floor((l-x)*width/w)-guard),c=Math.max(0,Math.floor((t-y)*height/h)-guard);
 const e=Math.min(width,Math.ceil((r-x)*width/w)+guard),f=Math.min(height,Math.ceil((b-y)*height/h)+guard);
 const area=(e-a)*(f-c);
 if(area>=width*height*.9)return {source:[0,0,width,height],dest:rect,full:true};
 return {source:[a,c,e-a,f-c],dest:[x+a*w/width,y+c*h/height,(e-a)*w/width,(f-c)*h/height],full:false};
}

// A painter that consumes already-updated pose state can be skipped only
// when its complete visual support lies outside every dirty rectangle.
export function dirtyIntersects(rect,dirty,guard=2){
 if(!dirty)return true;
 const [x,y,w,h]=rect;return dirty.some(([l,t,dw,dh])=>x-guard<l+dw&&x+w+guard>l&&y-guard<t+dh&&y+h+guard>t);
}

// The union can span the full world even when the moving islands are far
// apart. Keep at most three disjoint source rectangles with the same affine
// mapping. Coalesce touching guards before drawing translucent plates, so
// no painted pixel is sampled twice. A small draw penalty prevents tiny
// savings from manufacturing excessive API calls.
export function plateSubrects(rect,width,height,dirty,{guard=4,maxRegions=3,drawPenalty=40000,reserveCachedMerge=null}={}){
 const full={source:[0,0,width,height],dest:rect,full:true};
 if(!dirty)return [full];
 const [x,y,w,h]=rect,areas=[];
 const area=b=>(b[2]-b[0])*(b[3]-b[1]);
 const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
 const touches=(a,b)=>a[0]<=b[2]+1&&b[0]<=a[2]+1&&a[1]<=b[3]+1&&b[1]<=a[3]+1;
 function insert(box){
  for(let i=0;i<areas.length;i++){
   if(!touches(box,areas[i]))continue;
   box=union(box,areas[i]);areas.splice(i,1);i=-1;
  }
  areas.push(box);
 }
 for(const [dx,dy,dw,dh] of dirty){
  const l=Math.max(x,dx),t=Math.max(y,dy),r=Math.min(x+w,dx+dw),b=Math.min(y+h,dy+dh);
  if(l>=r||t>=b)continue;
  insert([Math.max(0,Math.floor((l-x)*width/w)-guard),Math.max(0,Math.floor((t-y)*height/h)-guard),
   Math.min(width,Math.ceil((r-x)*width/w)+guard),Math.min(height,Math.ceil((b-y)*height/h)+guard)]);
 }
 if(!areas.length)return [];
 while(areas.length>1){
  let ai=0,bi=1,best=Infinity;
  for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++){
   const extra=area(union(areas[i],areas[j]))-area(areas[i])-area(areas[j]);
   if(extra<best){ai=i;bi=j;best=extra;}
  }
  if(areas.length<=maxRegions&&best>drawPenalty)break;
  const box=union(areas[ai],areas[bi]);areas.splice(bi,1);areas.splice(ai,1);insert(box);
 }
 const cost=areas.reduce((n,b)=>n+area(b),0)+drawPenalty*(areas.length-1);
 if(cost>=width*height*.9)return [full];
 // Experimental cached integer copies only: merge at most one pair after
 // the original policy, when the extra transfer is bounded and no third
 // crop can overlap. Original dirty clip remains authoritative.
 if(reserveCachedMerge&&areas.length>1){
  const budget=80000;
  let pair=null,best=Infinity;
  for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++){
   const box=union(areas[i],areas[j]),extra=area(box)-area(areas[i])-area(areas[j]);
   if(extra>budget||extra>=best||areas.some((other,k)=>k!==i&&k!==j&&touches(box,other)))continue;
   pair=[i,j,box];best=extra;
  }
  if(pair&&reserveCachedMerge(best)){const [i,j,box]=pair;areas.splice(j,1);areas.splice(i,1,box);}
 }
 return areas.map(([a,c,e,f])=>({source:[a,c,e-a,f-c],dest:[x+a*w/width,y+c*h/height,(e-a)*w/width,(f-c)*h/height],full:false}));
}

// Conservative authored world rectangles, in scene units. The old blanket
// rectangle included stationary roof/stone and unused space below the map.
const pad=([x,y,w,h],n=4)=>[x-n,y-n,w+2*n,h+2*n];
export function fixedMotionDamage(map){
 const [x,y,w,h]=map.boxes['water-flow'];
 const s=w/225;
 return [pad(map.boxes['blossom-sway']),pad([x+6*s,y+80*s,212*s,h-80*s]),
  pad(map.boxes['pond-petals']),pad(map.boxes['reading-lamp'])];
}
export function intersectsDamage(box,regions){
 if(!regions)return true;
 const [x,y,w,h]=pad(box,3);
 return regions.some(([a,b,c,d])=>x<a+c&&x+w>a&&y<b+d&&y+h>b);
}
// Exact union for diagnostics only, not on the render hot path.
export function unionArea(rects){
 const xs=[...new Set(rects.flatMap(([x,y,w,h])=>[x,x+w]))].sort((a,b)=>a-b);
 let area=0;
 for(let i=1;i<xs.length;i++){
  const l=xs[i-1],r=xs[i],ys=rects.filter(([x,y,w,h])=>x<r&&x+w>l).map(([x,y,w,h])=>[y,y+h]).sort((a,b)=>a[0]-b[0]);
  let end=-Infinity,len=0;
  for(const [a,b] of ys){if(b>end){len+=b-Math.max(a,end);end=b;}}
  area+=(r-l)*len;
 }
 return area;
}

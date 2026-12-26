// Canonical registration of the layered master artwork.
export const SCENE_WIDTH = 1344;
export const SCENE_HEIGHT = 756;
export function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/d)):0;return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)}
export function inside(x,y,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes}return yes}
export function contactY(front,u){
 if(typeof front==='number')return front;
 for(let i=1;i<front.length;i++){
  const [x0,y0]=front[i-1],[x1,y1]=front[i];
  if(u<=x1)return y0+(y1-y0)*Math.max(0,(u-x0)/(x1-x0));
 }
 return front[front.length-1][1];
}
export function frontGap(box,front,x,y){
 const [l,t,w,h]=box;
 return t+h*contactY(front,100*(x-l)/w)/100-y;
}
// Projection from an authored art box to its edited placement. Retain the
// same rotation origin and formula for footprints and segmented rail contacts.
export function createBoxProjection(source,target,angle=0){
 const [x0,y0,w0,h0]=source,[x1,y1,w1,h1]=target;
 const sx=w1/w0,sy=h1/h0,cx=x1+w1/2,cy=y1+h1/2;
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return {sx,sy,project:([x,y])=>{
  const u=x1+(x-x0)*sx-cx,v=y1+(y-y0)*sy-cy;
  return [cx+c*u-s*v,cy+s*u+c*v];
 }};
}

export function placeSceneBox(el,x,y,w,h){
 Object.assign(el.style,{position:'absolute',left:x/SCENE_WIDTH*100+'%',top:y/SCENE_HEIGHT*100+'%',width:w/SCENE_WIDTH*100+'%',height:h/SCENE_HEIGHT*100+'%'});
}

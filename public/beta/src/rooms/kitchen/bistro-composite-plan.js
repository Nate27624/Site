// Art-space bounds/rotation math is independent of the browser. A retained
// run cannot cross a moving layer or change the authored back-to-front order.
export function unionBoxes(boxes){
 const left=Math.floor(Math.min(...boxes.map(b=>b[0]))),top=Math.floor(Math.min(...boxes.map(b=>b[1])));
 return [left,top,Math.ceil(Math.max(...boxes.map(b=>b[0]+b[2])))-left,Math.ceil(Math.max(...boxes.map(b=>b[1]+b[3])))-top];
}
export function planBistroRuns(sources,dynamic){
 const runs=[];let pending=[];
 const flush=()=>{if(pending.length){runs.push({sources:pending,retained:true});pending=[];}};
 for(const source of sources){if(dynamic.has(source)){flush();runs.push({sources:[source],retained:false});}else pending.push(source);}
 flush();return runs;
}
export function artRotation(angleDegrees,scaleX,scaleY,px,py){
 // CSS rotates in display pixels, not anisotropically projected atlas units.
 const r=angleDegrees*Math.PI/180,a=Math.cos(r),b=Math.sin(r)*scaleX/scaleY,c=-Math.sin(r)*scaleY/scaleX,d=a;
 return [a,b,c,d,px-a*px-c*py,py-b*px-d*py];
}
export function rotationEnvelope(box,pivot,scaleX,scaleY){
 const [x,y,w,h]=box,[px,py]=pivot;
 const radius=Math.max(...[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([u,v])=>Math.hypot((u-px)*scaleX,(v-py)*scaleY)));
 return [px-radius/scaleX,py-radius/scaleY,2*radius/scaleX,2*radius/scaleY];
}

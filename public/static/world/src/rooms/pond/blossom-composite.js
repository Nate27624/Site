import {canvas2D} from '../../engine/render/canvas-context.js';
// Alpha bounds of the actual branch atlas with its existing sampling guard.
// Shared by the native Canvas2D painter and the direct retained GPU nodes.
export const branchBounds=Object.freeze([[0,83,69,63],[39,122,41,34],[16,37,78,69],[53,14,69,63],[81,1,73,54],[118,0,94,49],[168,0,62,55],[200,35,59,54],[210,69,50,49],[161,98,65,37],[136,61,54,50],[62,74,50,40]].map(Object.freeze));
export const blossomWidth=260,blossomHeight=241;
export function blossomBranchQuad([x,y,w,h],[px,py],angle){
 const c=Math.cos(angle),s=Math.sin(angle);
 return [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>{const dx=u-px,dy=v-py;return [(px+dx*c-dy*s)/blossomWidth,(py+dx*s+dy*c)/blossomHeight];});
}
export function createBlossomCompositeParts(sheet,branches,makeCanvas=()=>document.createElement('canvas')){
 function texture(sx,sy,w,h){const canvas=makeCanvas();canvas.width=w;canvas.height=h;const ctx=canvas2D(canvas);if(!ctx)throw Error('Blossom texture unavailable');ctx.drawImage(sheet,sx,sy,w,h,0,0,w,h);return canvas;}
 const base={id:'base',source:texture(0,0,blossomWidth,blossomHeight),quad:()=>[0,0,1,0,0,1,1,1]};
 return [base,...branches.map(([px,py,angles],i)=>{
  const [x,y,w,h]=branchBounds[i],sx=(i+1)%4*blossomWidth+x,sy=Math.floor((i+1)/4)*blossomHeight+y;
  return {id:'branch-'+i,source:texture(sx,sy,w,h),quad:frame=>blossomBranchQuad(branchBounds[i],[px,py],angles[frame])};
 })];
}

// The native painter remains authoritative for fallback and alpha/depth
// sampling. This exact same routine is used when a retained tree is
// sampled on demand rather than every animation tick.
export function paintBlossomFrame(brush,sheet,branches,index){
 brush.clearRect(0,0,blossomWidth,blossomHeight);
 brush.drawImage(sheet,0,0,blossomWidth,blossomHeight,0,0,blossomWidth,blossomHeight);
 branches.forEach(([px,py,angles],i)=>{
  brush.save();brush.translate(px,py);brush.rotate(angles[index]);
  const [x,y,w,h]=branchBounds[i];
  brush.drawImage(sheet,(i+1)%4*blossomWidth+x,Math.floor((i+1)/4)*blossomHeight+y,w,h,x-px,y-py,w,h);
  brush.restore();
 });
}

// Registered source tangents and crop. The yoke and chain remain part of the
// independent art draw; this is only the continuous glass/brass extrapolation.
const inset=606,axis=754,rise=38,density=2,spanW=620,spanH=104;
const edges=[
 [606,1.98],[632,2.02],[652,1.90],[666,1.82],[686,1.51],
 [726,1.02],[742,.32],[756,-.13],[799,-.91],[839,-1.32],
 [856,-1.86],[878,-1.96],[894,-1.78],[916,-1.74]
];
const base=edges.map(([x])=>x);
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

// Premultiplied alpha interpolation, then return straight RGB to ImageData.
// Limit traversal to the projected span of the crown rather than scanning
// a full transparent row. Preserve the original sampling coordinates.
export function warpDomeCrown(source,output=new Uint8ClampedArray(spanW*spanH*4)){
 if(source.length!==spanW*24*4||output.length!==spanW*spanH*4)throw new Error('Dome warp buffers have incorrect dimensions');
 for(let iy=0;iy<spanH;iy++){
  const y=(iy+.5)/density-42;
  if(y< -rise||y>=6)continue;
  const u=Math.max(0,-y/rise),span=Math.sqrt(1-u),bend=rise*u*(1-u)**2;
  const anchors=y>=0?base:edges.map(([x,slope])=>axis+(x-axis)*span+(slope-(axis-x)/(2*rise))*bend);
  const sy=Math.max(0,iy-84),sourceRow=sy*spanW*4,destRow=iy*spanW*4;
  const opacity=y<0?1:(1-y/6)**1.6;
  // Include a conservative one-pixel margin for floating-point boundaries;
  // the same explicit anchor guard establishes the exact original coverage.
  const start=Math.max(0,Math.floor((anchors[0]-inset)*density-.5));
  const end=Math.min(spanW,Math.ceil((anchors.at(-1)-inset)*density-.5)+1);
  let seg=0;
  for(let ix=start;ix<end;ix++){
   const x=inset+(ix+.5)/density;
   while(seg+1<anchors.length&&x>=anchors[seg+1])seg++;
   if(seg+1>=anchors.length||x<anchors[seg])continue;
   const u=(x-anchors[seg])/(anchors[seg+1]-anchors[seg]);
   const sx=(base[seg]+(base[seg+1]-base[seg])*u-inset)*2-.5;
   const l=clamp(Math.floor(sx),0,spanW-1),r=Math.min(l+1,spanW-1);
   const f=clamp(sx-l,0,1),i=sourceRow+l*4,j=sourceRow+r*4,o=destRow+ix*4;
   const a=source[i+3]*(1-f),b=source[j+3]*f,total=a+b;
   if(total<=0)continue;
   output[o]=(source[i]*a+source[j]*b)/total;
   output[o+1]=(source[i+1]*a+source[j+1]*b)/total;
   output[o+2]=(source[i+2]*a+source[j+2]*b)/total;
   output[o+3]=total*opacity;
  }
 }
 return output;
}

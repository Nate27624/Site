import {canvas2D} from './canvas-context.js';

// Source-local original art extraction. A single prepared atlas stores these
// exact deterministic pixels. The native algorithms remain the fallback.
export const gardenTrailPath='M216 244L232 243 239 248 254 248 260 253 273 251 288 258 302 254 322 262 320 269 313 265 317 279 313 276 309 306 305 302 303 282 299 273 294 268 285 272 278 263 273 273 277 284 271 298 274 310 268 322 263 305 266 282 260 277 257 294 250 310 246 294 249 275 239 266 232 277 231 291 225 312 220 295 224 272 216 267Z';
export const mediaConsolePath='M269 576L279 572V524L304 517V493L387 475L406 478V504L421 497L427 501V550L440 554V565L435 567V603L425 605V601L324 629L319 634H310L308 605L283 599V617L272 614V591L269 589Z';
export const gardenTrailRect=Object.freeze([206,236,124,91]);
export const mediaConsoleRect=Object.freeze([264,473,181,171]);
export const preparedCutoutSize=[512,464];
export const preparedCutoutSpecs=Object.freeze({
 chart:{box:[352,0,114,54],sources:['layered/realm-concept.webp']},
 canopy:{box:[0,0,350,240],sources:['layered/realm-concept.webp']},
 'garden-trail':{box:[352,56,...gardenTrailRect.slice(2)],sources:['layered/accent-atlas.webp']},
 'garden-middle':{box:[352,149,101,71],sources:['layered/realm-concept.webp']},
 'garden-corner':{box:[352,222,68,90],sources:['layered/realm-concept.webp']},
 'media-console':{box:[0,242,...mediaConsoleRect.slice(2)],sources:['layered/accent-atlas.webp']},
 'rail-strip':{box:[183,242,46,8],sources:['layered/prepared-furniture/stair-rail-left.png','layered/stair-rail-right.webp']},
 'rail-posts':{box:[183,252,150,211],sources:['layered/prepared-furniture/stair-rail-left.png','layered/stair-rail-right.webp']}
});
const clamp=v=>Math.min(1,Math.max(0,v));
function target(name,canvas){
 const [, ,w,h]=preparedCutoutSpecs[name].box,c=canvas??document.createElement('canvas');
 c.width=w;c.height=h;return c;
}
export function trimVine(tile){
 const ctx=canvas2D(tile),pixels=ctx.getImageData(0,0,tile.width,tile.height),rgba=pixels.data;
 for(let i=0;i<rgba.length;i+=4){
  const r=rgba[i],green=rgba[i+1],b=rgba[i+2];
  rgba[i+3]*=clamp((green-r*.72+3)/11)*clamp((green-b+1)/15);
 }
 ctx.putImageData(pixels,0,0);
}
export function paintPreparedCutout(name,images,canvas=null){
 const c=target(name,canvas),g=canvas2D(c),source=images[0],w=c.width,h=c.height;
 if(name==='chart'){
  g.drawImage(source,906,272,114,54,0,0,114,54);
  const im=g.getImageData(0,0,114,54),p=im.data;
  for(let i=0;i<p.length;i+=4){p[i+3]=Math.min(225,Math.max(0,(p[i+1]-126)*1.8));p[i]=Math.min(197,p[i]);p[i+1]=240;p[i+2]=255;}
  g.putImageData(im,0,0);
 }else if(name==='canopy'){
  g.drawImage(source,1210,110,350,240,0,0,350,240);
  const im=g.getImageData(0,0,350,240),p=im.data;
  for(let x=0;x<350;x++){
   const roof=103-73*Math.sqrt(Math.max(0,1-((x-175)/165)**2));
   for(let y=0;y<roof-1;y++){const i=(y*350+x)*4;p[i+3]*=clamp((10+Math.max(p[i],p[i+1])-p[i+2])/20);}
  }
  g.putImageData(im,0,0);
 }else if(name==='garden-trail'){
  const [x,y]=gardenTrailRect;g.translate(-x,-y);g.clip(new Path2D(gardenTrailPath),'evenodd');
  g.filter='saturate(79%) brightness(102%)';g.drawImage(source,x+1040,y+80,w,h,x,y,w,h);trimVine(c);
 }else if(name==='garden-middle'){
  g.drawImage(source,1327,311,101,71,0,0,101,71);trimVine(c);
 }else if(name==='garden-corner'){
  g.translate(-1518,-263);
  g.clip(new Path2D('M1522 303L1528 287 1542 278 1546 268 1558 274 1564 266 1578 278 1583 302 1574 308 1566 343 1556 316 1545 350 1542 324 1533 331Z'));
  g.drawImage(source,0,0);const im=g.getImageData(0,40,68,50),rgba=im.data;
  for(let j=0;j<rgba.length;j+=4){const r=rgba[j],v=rgba[j+1],b=rgba[j+2],tone=v-.77*r;rgba[j+3]*=clamp((tone+2)/13)*clamp((v-b+2)/10);}
  g.putImageData(im,0,40);
 }else if(name==='media-console'){
  const [x,y]=mediaConsoleRect;g.translate(-x,-y);g.clip(new Path2D(mediaConsolePath),'evenodd');g.filter='saturate(80%) brightness(104%)';g.drawImage(source,x,y,w,h,x,y,w,h);
  const feet=g.getImageData(0,128,70,43),data=feet.data;
  for(let j=0;j<data.length;j+=4)if(data[j]>155&&data[j+2]>113&&data[j+1]>80){data[j]=94;data[j+1]=51;data[j+2]=41;}
  g.putImageData(feet,0,128);
 }else if(name==='rail-strip'){
  let u=0;for(const [a,b] of [[27,42],[54,71],[87,101]])for(let x=a;x<b;x++,u++)g.drawImage(source,x,157.05+.28*x,1,8,u,0,1,8);
  const samples=g.getImageData(0,0,w,h),pixels=samples.data;
  for(let i=0;i<pixels.length;i+=4){if(pixels[i+1]<=158)continue;const gain=158/pixels[i+1];pixels[i]*=gain;pixels[i+1]=158;pixels[i+2]*=gain;}
  g.putImageData(samples,0,0);
 }else if(name==='rail-posts'){
  if(c.width!==images[1].naturalWidth||c.height!==images[1].naturalHeight){c.width=images[1].naturalWidth;c.height=images[1].naturalHeight;}
  g.drawImage(images[1],0,0);g.globalCompositeOperation='source-atop';g.globalAlpha=.72;
  g.drawImage(source,74,178,10,30,90,37,12,30);g.drawImage(source,128,191,20,45,130,1,20,46);
 }else throw Error('Unknown prepared cutout '+name);
 return c;
}
export function copyPreparedCutout(name,image,canvas=null){
 const c=target(name,canvas),[x,y,w,h]=preparedCutoutSpecs[name].box;
 // These small immutable tiles are consumed by CPU-friendly scene sources
 // as well as native ones. Test deliberate CPU backing for the prepared
 // copies to avoid GPU-to-CPU synchronization during repeated drawImage.
 canvas2D(c,{willReadFrequently:true}).drawImage(image,x,y,w,h,0,0,w,h);return c;
}

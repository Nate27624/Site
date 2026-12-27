// CSS object-fit: cover, centered. The authored RGB sky is the only
// visible native artwork behind the shared world at full-scene readiness.
export function coverCrop(iw,ih,vw,vh){
 const fit=Math.max(vw/iw,vh/ih),w=vw/fit,h=vh/fit;
 return {x:(iw-w)/2,y:(ih-h)/2,w,h};
}
export function skyBackground(stage){
 const image=stage.querySelector('#layered-sky');
 if(!image||image.hidden||!image.complete||!image.naturalWidth||!image.naturalHeight)return null;
 // Only the existing, verified opaque RGB asset may replace this target.
 const source=image.currentSrc||image.src;
 if(!new URL(source,location.href).pathname.endsWith('/assets/layered/sky.webp'))return null;
 return {
  valid:()=>!image.hidden&&image.complete&&image.naturalWidth>0&&(image.currentSrc||image.src)===source,
  paint(ctx,width,height){
   const r=coverCrop(image.naturalWidth,image.naturalHeight,innerWidth,innerHeight);
   ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';
   ctx.drawImage(image,r.x,r.y,r.w,r.h,0,0,width,height);
  }
 };
}

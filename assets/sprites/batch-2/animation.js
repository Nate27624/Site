// Coordinates and anchors are local to each atlas cell.
// timeMs must be the active scene clock (freeze on pause or hidden tab).
export function sampleLoop(sprite,timeMs,reducedMotion=false){
  const loop=sprite.loop;
  if(reducedMotion || !loop.durationMs) return {angle:0,compression:0};
  const t=Math.floor(Math.max(0,timeMs)*loop.fps/1000)*1000/loop.fps;
  const phase=2*Math.PI*(t%loop.durationMs)/loop.durationMs;
  return {angle:loop.type==="pivot"?Math.round(loop.amplitudeDeg*Math.sin(phase))*Math.PI/180:0,
    compression:loop.type==="compress"?Math.round(loop.amplitudePx*(1-Math.cos(phase))/2):0};
}
export function drawSprite(ctx,atlas,sprite,x,y,timeMs=0,scale=1,reducedMotion=false){
  const [sx,sy,w,h]=sprite.rect,[ax,ay]=sprite.anchor;
  const pose=sampleLoop(sprite,timeMs,reducedMotion);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.translate(Math.round(x),Math.round(y));
  ctx.scale(scale,scale);
  if(pose.angle) ctx.rotate(pose.angle);
  const compression=pose.compression;
  ctx.drawImage(atlas,sx,sy,w,h,-ax,-ay+compression,w,h-compression);
  ctx.restore();
}
export function drawTelescope(ctx,atlas,sprites,x,y,timeMs=0,scale=1,reducedMotion=false){
  const mount=sprites["telescope-mount"],tube=sprites["telescope-tube"];
  drawSprite(ctx,atlas,mount,x,y,timeMs,scale,reducedMotion);
  const [ax,ay]=mount.anchor,[mx,my]=mount.mount;
  drawSprite(ctx,atlas,tube,x+(mx-ax)*scale,y+(my-ay)*scale,timeMs,scale,reducedMotion);
}

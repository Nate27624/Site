// Draw a sprite at its local anchor, using a common active-time clock in milliseconds.
// Coordinates and scale are supplied by the scene; no shadows are baked.
export function drawBatchSprite(ctx, atlas, sprite, x, y, timeMs=0, scale=1, reducedMotion=false) {
  const [sx,sy,w,h]=sprite.rect, [ax,ay]=sprite.anchor, loop=sprite.loop;
  const t=reducedMotion?0:Math.max(0,timeMs);
  const phase=loop.durationMs?2*Math.PI*Math.floor((t%loop.durationMs)*loop.fps/1000)*1000/(loop.fps*loop.durationMs):0;
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale,scale);
  if(loop.type==="rotate")ctx.rotate(phase);
  if(loop.type==="sway"){
    for(let row=0;row<h;row++){
      const factor=Math.max(0,1-row/loop.fixedBelowY);
      const offset=Math.round(loop.amplitudePx*Math.sin(phase)*factor*factor);
      ctx.drawImage(atlas,sx,sy+row,w,1,-ax+offset,row-ay,w,1);
    }
  } else ctx.drawImage(atlas,sx,sy,w,h,-ax,-ay,w,h);
  ctx.restore();
}
export function drawBatchWindmill(ctx,atlas,sprites,x,y,timeMs=0,scale=1,reducedMotion=false){
  const mast=sprites["windmill-mast"], rotor=sprites["windmill-rotor"];
  drawBatchSprite(ctx,atlas,mast,x,y,timeMs,scale,reducedMotion);
  drawBatchSprite(ctx,atlas,rotor,x+(mast.mount[0]-mast.anchor[0])*scale,y+(mast.mount[1]-mast.anchor[1])*scale,timeMs,scale,reducedMotion);
}

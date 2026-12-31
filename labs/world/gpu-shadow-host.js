// Generic destination-shadow host for existing ordered native drawFlat.
// Caller owns framebuffer/stencil state; no hot GL queries.
// Do not enable actual scene shadow until a canonical native browser kernel
// has qualified; explicit fixtureOnly permits synthetic source diagnostics.
export function createDestinationShadowHost({gl,shadow,drawFlat,bindParent,restoreStencil,activeClip,parentWidth,parentHeight,projection,rect,fixtureOnly=false}){
 if(!shadow||typeof drawFlat!=='function'||typeof bindParent!=='function'||typeof restoreStencil!=='function'||typeof activeClip!=='function')throw Error('Native shadow parent contract unavailable');
 if(shadow.snapshot().kernelQualified!==true&&!fixtureOnly)throw Error('HOLD native source shadow kernel unqualified');
 const [l,t,r,b]=rect;
 if(!rect.every(Number.isInteger)||l<0||t<0||r>parentWidth||b>parentHeight||l>=r||t>=b)throw Error('Invalid native shadow strip');
 function restoreParent(){
  bindParent();gl.viewport(0,0,parentWidth,parentHeight);gl.enable(gl.SCISSOR_TEST);gl.scissor(l,parentHeight-b,r-l,b-t);
  gl.colorMask(true,true,true,true);gl.disable(gl.DEPTH_TEST);
  // Existing compound clip owner must reapply parent stencil read-only mask,
  // without clearing any bits. No nested scope is pushed for shadow input FBO.
  restoreStencil();
 }
 return function drawShadow(command){
  if(JSON.stringify(command.clip??null)!==JSON.stringify(activeClip()??null))throw Error('HOLD native shadow clip ownership mismatch');
  const accepted=shadow.render(command,projection,{parentWidth,parentHeight,restoreParent,
   drawSource:(sprite,localProject,rects,w,h)=>drawFlat([sprite],localProject,rects,w,h,false)});
  if(!accepted)throw Error('Native GPU shadow pass rejected');
  return 3; // original source draw + horizontal pass + vertical composite; no timing claim
 };
}
// A native shadow descriptor is paired with the exact following clipped sprite.
// Validate source ownership before any draw, not after partial scene submission.
export function validateShadowPairs(commands){
 for(let i=0;i<commands.length;i++){
  const c=commands[i];if(c.kind!=='native-sprite-shadow')continue;
  const b=commands[i+1];
  if(c.sourceSpriteFollows!==true||!b||!['clipped-sprite','sprite',undefined].includes(b.kind)||
   !['key','source','quad','alpha','parentLocal'].every(k=>JSON.stringify(c[k])===JSON.stringify(b[k]))||
   JSON.stringify(c.clip??null)!==JSON.stringify(b.clip??null))throw Error('HOLD native shadow/sprite ownership mismatch');
 }
 return true;
}

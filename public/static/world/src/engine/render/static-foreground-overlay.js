// Authoring-time ordered static plate plus dynamic effect plan. A fixed
// foreground can cross over a moving effect without forcing the fixed
// artwork to be repainted. The effect's alpha is unchanged; source-atop
// replaces the portion covered by the fixed foreground in one operation.
//
// Premultiplied source-over: D over B = D + (1-D.a)B.
// If F is the composite of all fixed art in front of D, the corrected
// effect C = F*D.a + D*(1-F.a). This is Canvas2D source-atop with F as
// source and D as destination. Applying C over the baked fixed scene
// reproduces F over (D over B), even at translucent foreground edges.
// Multiple corrected effects are composed in the original painter order.
const validBox=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0;
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
export function planStaticForegroundOverlays(entries){
 if(!Array.isArray(entries)||entries.some(e=>!e||!validBox(e.box)||!['static','dynamic'].includes(e.kind)||typeof e.id!=='string')||new Set(entries.map(e=>e.id)).size!==entries.length)throw new TypeError('Invalid static overlay commands');
 return {
  base:entries.filter(e=>e.kind==='static'),
  effects:entries.flatMap((e,i)=>e.kind==='dynamic'?[{...e,foreground:entries.slice(i+1).filter(f=>f.kind==='static'&&overlaps(e.box,f.box))}]:[])
 };
}
// A diagnostic/pure reference for authoring verification. Production canvas
// uses source-atop; never use a JS per-pixel loop in the frame path.
export function premultipliedOver(src,dst){return src.map((v,i)=>v+dst[i]*(1-src[3]));}
export function correctedEffect(effect,foreground){return effect.map((v,i)=>v*(1-foreground[3])+foreground[i]*effect[3]);}
// Source and front are already registered at the same local destination
// backing coordinates. The caller owns a reusable scratch for this effect,
// then paints the corrected result onto the transparent moving plane.
export function paintCorrectedEffect(ctx,source,front,width,height){
 ctx.save();
 try{
  ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.clearRect(0,0,width,height);ctx.drawImage(source,0,0,width,height);
  if(front){ctx.globalCompositeOperation='source-atop';ctx.drawImage(front,0,0,width,height);}
 }finally{ctx.restore();}
}

// A static body is not a presentation surface. An effect-only native source
// may require its original full alpha silhouette for a click or depth mask.
// Materialize the silhouette lazily, once per changed effect, only when an
// actual hit/depth query intersects the authored source. The normal route
// retains the existing source and never allocates a scratch canvas.
const providers=new WeakMap();
// Immutable atlas views share the decoded source image instead of allocating
// a separate ImageBitmap for every fixed/split body. The logical body keeps
// its authored dimensions; only the draw command knows its source rectangle.
const atlasViews=new WeakMap();
export function createStaticAtlasBodyView(image,rect){
 if(!image||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isInteger))throw new TypeError('Invalid static atlas body');
 const [x,y,w,h]=rect,iw=image.naturalWidth??image.width,ih=image.naturalHeight??image.height;
 if(x<0||y<0||w<=0||h<=0||!Number.isFinite(iw)||!Number.isFinite(ih)||x+w>iw||y+h>ih)throw new Error('Static atlas body outside decoded image');
 const view=Object.freeze({width:w,height:h});
 atlasViews.set(view,{image,rect:rect.slice()});return view;
}
export function drawStaticBody(ctx,body,...dest){
 const view=atlasViews.get(body);
 if(!view){ctx.drawImage(body,...dest);return;}
 if(dest.length===2)dest.push(body.width,body.height);
 if(dest.length!==4)throw new TypeError('Invalid static body draw destination');
 ctx.drawImage(view.image,...view.rect,...dest);
}

export function registerEffectHitSurface(source,provider){
 if(!source||typeof provider?.current!=='function')throw new TypeError('Invalid effect hit surface');
 if(providers.has(source))throw new Error('Effect hit surface already registered');
 providers.set(source,provider);
 return ()=>{if(providers.get(source)===provider)providers.delete(source);provider.dispose?.();};
}
export function visualHitSurface(source){return providers.get(source)?.current()??source;}

export function createLazyEffectHitSurface({body,effect,createCanvas,context,onError=()=>{}}){
 if(!body||!effect||typeof createCanvas!=='function'||typeof context!=='function')throw new TypeError('Invalid alpha sources');
 let canvas=null,ctx=null,dirty=true,disposed=false;
 function dispose(){disposed=true;if(canvas){canvas.width=canvas.height=0;}canvas=null;ctx=null;}
 function current(){
  if(disposed)throw Error('Disposed effect hit surface');
  try{
   if(!canvas){
    canvas=createCanvas();canvas.width=effect.width;canvas.height=effect.height;ctx=context(canvas);
    if(!ctx)throw Error('Hit surface context unavailable');
   }
   if(canvas.width!==effect.width||canvas.height!==effect.height){canvas.width=effect.width;canvas.height=effect.height;dirty=true;}
   if(dirty){
    ctx.save();
    try{
     ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
     ctx.clearRect(0,0,canvas.width,canvas.height);
     drawStaticBody(ctx,body,0,0,canvas.width,canvas.height);
     ctx.drawImage(effect,0,0,canvas.width,canvas.height);
    }finally{ctx.restore();}
    dirty=false;
   }
   return canvas;
  }catch(error){
   // The caller must restore its authoritative native source synchronously.
   // Never quietly substitute effect-only alpha for a fixed object body.
   const restored=onError(error);if(restored)return restored;throw error;
  }
 }
 return {current,invalidate(){dirty=true;},dispose};
}

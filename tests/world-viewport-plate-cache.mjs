import assert from 'node:assert/strict';
import {createViewportPlateCache, viewportPlateBounds} from '../labs/world/viewport-plate-cache.js';
const surfaces=[], bitmaps=[];
globalThis.OffscreenCanvas=class {
 constructor(width,height){Object.assign(this,{width,height});this.commands=[];surfaces.push(this)}
 getContext(){return {setTransform:(...args)=>this.commands.push(['transform',...args]),drawImage:(...args)=>this.commands.push(['draw',...args])}}
 transferToImageBitmap(){const bitmap={surface:this,closed:false,close(){this.closed=true}};bitmaps.push(bitmap);return bitmap}
};
const image={id:'plate'},rect=[10,20,800,700],m=[1.35,1.5,8.7,10.1],view=[1100,1100],support=[[.05,.05,.05,.05],[.8,.8,.04,.03]];
const drawCommands=[],transforms=[];
const ctx={drawImage:(...a)=>drawCommands.push(a),setTransform:(...a)=>transforms.push(a)};
const cache=createViewportPlateCache({enabled:true});
const result=cache.draw(ctx,image,rect,m,view,null,support);
assert(result.sparse);assert.equal(surfaces.length,2);
const bounds=viewportPlateBounds(rect,m,view);
assert(surfaces.reduce((n,s)=>n+s.width*s.height,0)<bounds[2]*bounds[3]/2);
assert.equal(surfaces.reduce((n,s)=>n+s.width*s.height,0),cache.snapshot().pixels);
assert.equal(drawCommands.length,2);
for(const draw of drawCommands){
 const [bitmap,x,y]=draw;
 assert.equal(draw.length,3);
 const tile=bitmap.surface;
 assert.deepEqual(tile.commands,[['transform',m[0],0,0,m[1],m[2]-x,m[3]-y],['draw',image,...rect]]);
}
assert.deepEqual(transforms.at(-1),[m[0],0,0,m[1],m[2],m[3]]);
const oldBitmaps=bitmaps.slice();
cache.draw(ctx,image,rect,m,view,[[40,40,5,5]],support);
assert.equal(surfaces.length,2,'warm frames must not allocate new tiles');
cache.reset();
assert(oldBitmaps.every(b=>b.closed));
assert.equal(cache.snapshot().pixels,0);
cache.draw(ctx,image,rect,m,view,null,support);
assert.equal(surfaces.length,4,'foreground return can rebuild cache after release');
cache.reset();
assert(bitmaps.every(b=>b.closed));
const ordinary=createViewportPlateCache({enabled:true});
const ordinaryResult=ordinary.draw(ctx,image,rect,m,view,null);
assert(!ordinaryResult.sparse);
assert.equal(surfaces.length,5);
assert.equal(surfaces.at(-1).width,bounds[2]);
assert.equal(surfaces.at(-1).height,bounds[3]);
ordinary.reset();
console.log('Sparse cache direct tile transforms, retained pixel budget, reuse and release PASS (mock; no real browser claims)');

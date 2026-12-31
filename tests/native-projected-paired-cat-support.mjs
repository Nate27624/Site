// Exact source support proof only. Requires @napi-rs/canvas 0.1.100.
// Optional NAPI_CANVAS_PATH points to an already-installed pinned package.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import crypto from 'node:crypto';
const require=createRequire(import.meta.url),dep=process.env.NAPI_CANVAS_PATH??'@napi-rs/canvas',{createCanvas,Path2D}=require(dep);assert.equal(require(dep+'/package.json').version,'0.1.100');
globalThis.Path2D=Path2D;const mapRoot=process.argv[2]?path.join(process.argv[2],'test'):'labs/world/art/frozen-c75';const asset=f=>fs.readFileSync(path.join(mapRoot,f));
const {petGeometry,paintPetArm,createLoungeCat}=await import('../labs/world/lounge-cat.js'),{projectedPetArmBounds,projectedPetGloveBounds}=await import('../labs/world/native-projected-cat.js'),{planProjectedTarget}=await import('../labs/world/native-projected-actor-owner.js'),{cushionAt}=await import('../src/player/interactions/seats.js');
const b=asset('world.json');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0');const box=JSON.parse(b).boxes.cat;assert.deepEqual(box,[429,365,57.984375,30]);
const upper=Math.sqrt(2100000/(1344*862)),spec={maxWorldWidth:64,maxWorldHeight:40,apron:2};
const views=[[upper,upper,.37,.61],[1.0440835267,1.0440835267,.2,-.3],[1.252900232,1.252900232,.91,.13],[.556547619,.556547619,.85,-.23],[1.2064910818,1.2064965197,.11,.87]];
let maxW=0,maxH=0,outside=0,minGutter=1000,total=0,controller=0,per=[];
function pose(pos,age){const side=pos.x<box[0]+box[2]/2?'left':'right';return {point:[pos.x,pos.y+4],heading:pos.dir,side,kind:'petting',petAge:age}}
for(const x of [406,412,457.99,458,486,494,507])for(const y of [-1e6,1e6])for(const reduced of [false,true]){
 const pos=cushionAt(x,y),seat=createLoungeCat(box);seat.sitAt(pos,[x,pos.y],0,1,reduced);
 const got=seat.update(2);assert.equal(got.kind,'petting');assert.equal(got.point[0],pos.x);assert.equal(got.point[1],pos.y+4);assert.equal(got.heading,pos.dir);assert.equal(got.side,pose(pos,0).side);
 for(let j=0;j<5;j++){let t=2+j*.231,q=seat.update(t),expected=petGeometry(pose(pos,reduced?q.petAge:t-2),box,reduced),actual=petGeometry(q,box,reduced);assert.equal(JSON.stringify(actual),JSON.stringify(expected));controller++}
}
for(let vi=0;vi<views.length;vi++){
 const pr0=views[vi],Xs=vi===0?[...Array.from({length:102},(_,i)=>406+i),457.99,458.01]:[406,412,430,450,457.99,458,458.01,470,486,494,507],ages=vi===0?Array.from({length:82},(_,i)=>i*.04):Array.from({length:42},(_,i)=>i*.08);
 let count=0,gut=1000,nonzero=0;const pad=5,w=Math.ceil(64*pr0[0])+5+2*pad,h=Math.ceil(40*pr0[1])+5+2*pad,c=createCanvas(w,h),g=c.getContext('2d');
 for(const x of Xs)for(const Y of [-1e6,399,1e6])for(const reduced of [false,true])for(const age of reduced?[0]:ages){
  const pos=cushionAt(x,Y),p=petGeometry(pose(pos,age),box,reduced);if(!p.reach)continue;
  const bound=projectedPetArmBounds(p);maxW=Math.max(maxW,bound[2]-bound[0]);maxH=Math.max(maxH,bound[3]-bound[1]);
  const pr=[pr0[0],pr0[1],pr0[2]+(x*.137+age*.27)%1,pr0[3]+(x*.211+age*.37)%1],plan=planProjectedTarget(bound,pr,spec);assert.equal(plan.rect[2]+2*pad,w);assert.equal(plan.rect[3]+2*pad,h);
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.setTransform(pr[0],0,0,pr[1],plan.local[2]+pad,plan.local[3]+pad);paintPetArm(g,p);
  const d=g.getImageData(0,0,w,h).data;let any=false;for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(d[(yy*w+xx)*4+3]){any=true;nonzero++;const dist=Math.min(xx-pad,yy-pad,w-pad-1-xx,h-pad-1-yy);if(dist<0)outside++;gut=Math.min(gut,dist)}
  assert(any);count++;
 }
 minGutter=Math.min(minGutter,gut);total+=count;per.push({projection:pr0,count,gutter:gut,nonzero});
}
assert.equal(outside,0);assert(minGutter>=1);assert(maxH<40);console.log(JSON.stringify({controller,total,per,maxW,maxH,minGutter,outside,upper,sourceOnly:true,physicalQualified:false}));

import assert from "node:assert/strict";
import {createNativeStencilScopes,nativeStrokeSupport,packStrokeUnion} from "../labs/world/gpu-native-stencil-scopes.js";
import {STROKE_BATCH_SEGMENTS,STROKE_BATCH_GROUPS,STROKE_BATCH_STRIDE,STROKE_BATCH_ATTRIBS,packStrokeBatchInstance} from "../labs/world/gpu-native-stroke-batch.js";
import {drawScopedCommands,validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
const stroke=(segments,width=1,premul=[.12,.18,.2,.4],sourceToWorld=[1,1,0,0])=>({kind:"native-stroke-union",segments,width,premul,sourceToWorld});
const A=stroke([[4.25,4.25,13.75,8],[13.75,8,13.75,8]],1.7),B=stroke([[7,8,15,11],[15,11,23,9]],2,[.2,.1,.05,.4]),C=stroke(Array.from({length:10},(_,i)=>[i,i,i+1,i+1])),D=stroke([[1e5,1e5,1e5+1,1e5+1]]);
export function comparePacked(c,pr,dirty,row){
 const before=nativeStrokeSupport(c.segments,c.width,pr,c.sourceToWorld,dirty);
 const packed=packStrokeBatchInstance(c,pr,dirty,nativeStrokeSupport,row);
 if(c.segments.length>STROKE_BATCH_SEGMENTS){assert.equal(packed,false);return false;}
 if(!before){assert.equal(packed,null);return null;}
 assert.deepEqual(packed,before);assert.deepEqual([...row.subarray(0,4)],before);
 const [sx,sy,ox,oy]=pr,[a,b,x,y]=c.sourceToWorld,old=packStrokeUnion(c.segments,c.width);
 assert.deepEqual([...row.subarray(4,8)],[sx*a,sy*b,sx*x+ox,sy*y+oy].map(Math.fround));
 assert.deepEqual([...row.subarray(8,12)],c.premul.map(Math.fround));
 assert.deepEqual([...row.subarray(12,16)],[old.count,Math.fround(old.radius),0,0]);
 assert.deepEqual([...row.subarray(16,16+old.count*4)],[...old.buffer.subarray(0,old.count*4)]);
 return packed;
}
// Independent float32 binary coverage on both old uniform data and new packed
// attribute data; include overlap, degenerate segment, signed source transform,
// fractional backing projection and clipped damage. No source-AA parity claim.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b),dot=(x,y,a,b)=>add(mul(x,a),mul(y,b));
function member(x,y,m,segments,r){const px=div(sub(f(x+.5),m[2]),m[0]),py=div(sub(f(y+.5),m[3]),m[1]);
 for(let i=0;i<segments.length;i+=4){const [ax,ay,bx,by]=segments.slice(i,i+4),dx=sub(bx,ax),dy=sub(by,ay),dd=dot(dx,dy,dx,dy),t=dd>0?Math.max(0,Math.min(1,div(dot(sub(px,ax),sub(py,ay),dx,dy),dd))):0;
  const ex=sub(px,add(ax,mul(t,dx))),ey=sub(py,add(ay,mul(t,dy)));if(f(Math.sqrt(dot(ex,ey,ex,ey)))<=r)return true;}
 return false;
}
let checks=0,overlapChecks=0;
for(const pr of [[1,1,.25,.125],[.27,.28,1.3,3.6],[2.1,1.8,.1,.4],[-1.1,1.3,40,2]]){
 const dirty=[3,3,34,27],commands=[A,B,stroke([[8,5,12,15]],2,[.2,.1,.2,.5],[-1,1,18,1]),D];
 for(const c of commands){
  const row=new Float32Array(STROKE_BATCH_STRIDE),support=comparePacked(c,pr,dirty,row);if(!support)continue;
  const [sx,sy,ox,oy]=pr,[a,b,x,y]=c.sourceToWorld,m=[sx*a,sy*b,sx*x+ox,sy*y+oy].map(f),old=packStrokeUnion(c.segments,c.width),os=[...old.buffer.subarray(0,old.count*4)],ns=[...row.subarray(16,16+old.count*4)];
  for(let y=dirty[1];y<dirty[3];y++)for(let x=dirty[0];x<dirty[2];x++){
   const inside=x>=support[0]&&x<support[2]&&y>=support[1]&&y<support[3],oldPixel=inside&&member(x,y,m,os,f(old.radius)),newPixel=inside&&member(x,y,[...row.subarray(4,8)],ns,row[13]);assert.equal(oldPixel,newPixel);checks++;
  }
 }
 for(let y=dirty[1];y<dirty[3];y++)for(let x=dirty[0];x<dirty[2];x++){
  let oldColor=[.2,.3,.4,1],newColor=oldColor.slice(),hits=0;
  for(const c of commands){const row=new Float32Array(STROKE_BATCH_STRIDE),r=comparePacked(c,pr,dirty,row);if(!r)continue;
   const inside=x>=r[0]&&x<r[2]&&y>=r[1]&&y<r[3],old=packStrokeUnion(c.segments,c.width);
   const [sx,sy,ox,oy]=pr,[a,b,q,z]=c.sourceToWorld,m=[sx*a,sy*b,sx*q+ox,sy*z+oy].map(f);
   if(inside&&member(x,y,m,[...old.buffer.subarray(0,old.count*4)],f(old.radius))){oldColor=oldColor.map((v,i)=>add(f(c.premul[i]),mul(v,sub(1,f(c.premul[3])))));hits++;}
   if(inside&&member(x,y,[...row.subarray(4,8)],[...row.subarray(16,16+old.count*4)],row[13]))newColor=newColor.map((v,i)=>add(row[8+i],mul(v,sub(1,row[11]))));
  }assert.deepEqual(oldColor,newColor);if(hits>1)overlapChecks++;
 }
}
assert(checks>1000&&overlapChecks>0);assert.equal(comparePacked(C,[1,1,0,0],[0,0,40,40],new Float32Array(STROKE_BATCH_STRIDE)),false);
assert.throws(()=>validateScopedCommands([{...A,segments:[[NaN,0,0,0]]}]),/Invalid source segment/);
function glWitness(commandList,enabled,maxAttrib=16){
 let id=0,attribute=0,depthMask=0,colorMask=true,stencilEnabled=false,stencilTest=null,clear=[],draws=[],instances=[],flat=[],payload=null;
 const pr=[1.3,1.2,.2,.4],dirty=[2,3,39,35],width=44,height=40,constants=new Map();
 const gl=new Proxy({getParameter(k){return k===gl.MAX_VERTEX_ATTRIBS?maxAttrib:k===gl.MAX_VARYING_VECTORS?15:8;},createProgram:()=>({}),createShader:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:()=>({}),getAttribLocation:()=>attribute++,
  stencilMask(v){depthMask=v;},stencilFunc(...a){stencilTest=a;},colorMask(...a){colorMask=a.every(Boolean);},enable(k){if(k===gl.STENCIL_TEST)stencilEnabled=true;},disable(k){if(k===gl.STENCIL_TEST)stencilEnabled=false;},
  clear(){clear.push(depthMask);},drawArrays(){draws.push({colorMask,stencilEnabled,stencilTest});},bufferSubData(target,offset,data,src,count){payload=[...data.subarray(src,src+count)];},drawArraysInstanced(mode,first,count,n){assert.equal(depthMask,0);assert(colorMask&&stencilEnabled);instances.push({n,stencilTest:[...stencilTest],payload});}},
 {get:(o,k)=>k in o?o[k]:typeof k==="string"&&k===k.toUpperCase()?(constants.has(k)?constants.get(k):(constants.set(k,++id),id)):()=>{}});
 const scopes=createNativeStencilScopes(gl,{batchedNativeStrokes:enabled});
 const report=drawScopedCommands(commandList,{gl,scopes,width,height,projection:pr,rect:dirty,drawFlat:batch=>{flat.push(structuredClone(batch));return 1;}});
 assert.equal(scopes.depth,0);const snapshot=scopes.strokeBatchSnapshot?.();scopes.dispose();return {pr,dirty,clear,draws,instances,flat,report,snapshot};
}
const push={kind:"clip-push",scope:{rect:[0,0,40,40]}},pop={kind:"clip-pop"},separator={kind:"sprite",key:"test"};
const cmds=[push,A,B,D,separator,C,A,push,B,A,pop,B,pop];
const old=glWitness(cmds,false),candidate=glWitness(cmds,true),low=glWitness(cmds,true,12);
assert.deepEqual(old.flat,candidate.flat);assert.deepEqual(old.flat,low.flat);assert.deepEqual(old.draws,low.draws);assert.deepEqual(old.clear,low.clear);assert.equal(low.snapshot.enabled,false);
assert.deepEqual(candidate.instances.map(r=>r.n),[2,1,2,1]);assert.equal(candidate.snapshot.groups,6);assert.equal(candidate.snapshot.fallbackGroups,1);assert.equal(candidate.snapshot.culledGroups,1);
assert.equal(old.report.stencilCalls-candidate.report.stencilCalls,8);assert.equal(old.clear.length-candidate.clear.length,6);
// Same parent bit(s) and original ordered color+source rows, not just count.
for(const [i,run] of [[0,[A,B]],[1,[A]],[2,[B,A]],[3,[B]]]){const witness=candidate.instances[i];assert.equal(witness.stencilTest[1],i===2?3:1);for(let k=0;k<run.length;k++){const row=new Float32Array(STROKE_BATCH_STRIDE);comparePacked(run[k],candidate.pr,candidate.dirty,row);const n=16+run[k].segments.length*4;assert.deepEqual(witness.payload.slice(k*STROKE_BATCH_STRIDE,k*STROKE_BATCH_STRIDE+n),[...row.subarray(0,n)]);}}
const many=glWitness([push,...Array.from({length:STROKE_BATCH_GROUPS+1},()=>A),pop],true);assert.deepEqual(many.instances.map(r=>r.n),[STROKE_BATCH_GROUPS,1]);assert.equal(many.snapshot.bufferBytes,STROKE_BATCH_GROUPS*STROKE_BATCH_STRIDE*4);assert.equal(many.snapshot.attributeCap,STROKE_BATCH_ATTRIBS);
console.log(JSON.stringify({sourceOnly:true,coverageChecks:checks,orderedOverlapChecks:overlapChecks,oldCalls:old.report.stencilCalls,newCalls:candidate.report.stencilCalls,oldClears:old.clear.length,newClears:candidate.clear.length,attributeFallback:!low.snapshot.enabled,boundedGroups:many.instances.map(r=>r.n),bufferBytes:many.snapshot.bufferBytes}));

import assert from 'node:assert/strict';
import {createGpuWorldLiveCache,splitGpuWorldBuildJobs} from '../src/engine/render/scene-v2/gpu-world-live-cache.js';
const sourceProgram={id:'source'},sourceVao={id:'original-va'},sourceBuffer={id:'original-vb'},sourceTexture={id:'source-tex'};
let resource=0,fb=null,vao=null,buffer=null,program=null,textureUnit=null,waits=0,draws=[],deletions=[],reads=0;
const noop=()=>{},item=()=>({id:++resource});
const gl={MAX_TEXTURE_SIZE:1,TEXTURE0:2,TEXTURE1:3,FRAMEBUFFER:4,ARRAY_BUFFER:5,TEXTURE_2D:6,FRAMEBUFFER_COMPLETE:7,NO_ERROR:0,TIMEOUT_EXPIRED:8,WAIT_FAILED:9,
 getParameter:()=>4096,getUniformLocation:()=>0,getAttribLocation:()=>0,
 createBuffer:item,createVertexArray:item,createTexture:item,createFramebuffer:item,fenceSync:item,
 bindFramebuffer:(_,v)=>{fb=v},bindVertexArray:v=>{vao=v},bindBuffer:(_,v)=>{buffer=v},useProgram:v=>{program=v},activeTexture:v=>{textureUnit=v},
 checkFramebufferStatus:()=>7,clientWaitSync:()=>++waits%2?8:10,getError:()=>0,
 deleteSync:v=>deletions.push(v),deleteFramebuffer:v=>deletions.push(v),deleteTexture:v=>deletions.push(v),deleteBuffer:v=>deletions.push(v),deleteVertexArray:v=>deletions.push(v),deleteProgram:v=>deletions.push(v),
 viewport:noop,bindTexture:noop,uniform2f:noop,uniform1i:noop,enableVertexAttribArray:noop,vertexAttribPointer:noop,vertexAttribDivisor:noop,texParameteri:noop,texImage2D:noop,framebufferTexture2D:noop,clear:noop,flush:noop,bufferData:noop,bufferSubData:noop,
 drawArraysInstanced:(_,start,count,instances)=>draws.push({fb,vao,buffer,program,textureUnit,instances}),readPixels:()=>reads++};
const records=Array.from({length:90},(_,i)=>({id:'r'+i,visible:true,revision:0,geometryRevision:0,geometry:[0,0,100,0,0,100],element:{}}));
const dynamic=records.at(-1),shadows=new Map();
const writeNode=(data,offset,r)=>{if(!r.visible)return offset;data[offset]=r.geometry[0];return offset+34;};
const writeInstances=rs=>new Float32Array(rs.length*34);
const cache=createGpuWorldLiveCache({gl,sourceTexture,sourceProgram,sourceVao,sourceBuffer,vertex:'',fragment:'',makeProgram:item,packed:{},writeInstances,writeNode,stride:34});
function tick(now,bypass=false){
 dynamic.geometryRevision++;
 const result=cache.render(records,shadows,100,100,0,now,bypass);
 assert.equal(fb,null);assert.equal(vao,sourceVao);assert.equal(buffer,sourceBuffer);assert.equal(program,sourceProgram);assert.equal(textureUnit,gl.TEXTURE0);
 return result;
}
for(let i=0;i<24;i++)assert(!tick(i*100),'original remains visible while observing/building');
assert(cache.stats().building);
assert(draws.every(d=>d.vao!==sourceVao&&d.buffer!==sourceBuffer),'cache builds never overwrite original buffers');
let activated=false;
for(let i=24;i<40;i++){if(tick(i*100)){activated=true;break;}}
assert(activated);assert(cache.stats().active);assert.equal(cache.stats().activations,1);assert.equal(cache.stats().staticMembers,89);
assert(draws.some(d=>!d.fb&&d.program!==sourceProgram));
assert(cache.drawProof(records,shadows,100,100));assert.equal(reads,0);
assert(!tick(4100,true));assert(cache.stats().active);assert.equal(cache.stats().bypassFrames,1);assert(tick(4200));
records[0].revision++;
assert(!tick(5000),'mutation immediately chooses original renderer');assert(!cache.stats().active);assert.match(cache.stats().lastFailure,/static source changed/);
assert(deletions.length>0);cache.dispose();
const book={slots:new Map([['base',{x:50,y:60,width:10,height:10}]])};
const tiled=splitGpuWorldBuildJobs({jobs:[{id:'base',bounds:[2,3,12,13],records:records.slice(0,1)}],book,proposal:{width:100,height:100}},40);
assert.deepEqual(tiled.map(j=>j.slot),[{x:50,y:66,width:10,height:4},{x:50,y:62,width:10,height:4},{x:50,y:60,width:10,height:2}]);
assert.deepEqual(tiled.map(j=>j.bounds),[[2,3,12,7],[2,7,12,11],[2,11,12,13]]);
console.log('Tiled atlas preserves bottom-up framebuffer slot placement with bounded submissions.');
console.log('Live GPU cache waits for fences, preserves original bindings, promotes only complete atlas and falls back synchronously on mutation.');

// The integration must compile the extended shader instead of silently
// linking a second copy of the original program, which has no cache attrs.
const {createSceneProgram}=await import('../src/engine/render/scene-v2/gpu-backend.js');
const supplied=[];
const fakeGL={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,
 createShader:type=>({type}),shaderSource:(s,text)=>supplied.push([s.type,text]),compileShader:noop,getShaderParameter:()=>true,createProgram:item,attachShader:noop,linkProgram:noop,deleteShader:noop,getProgramParameter:()=>true};
createSceneProgram(fakeGL,'custom-cache-vertex','custom-cache-fragment');
assert.deepEqual(supplied,[[1,'custom-cache-vertex'],[2,'custom-cache-fragment']]);
const failure=createGpuWorldLiveCache({gl,sourceTexture,sourceProgram,sourceVao,sourceBuffer,vertex:'',fragment:'',makeProgram:()=>{throw Error('injected compilation failure');},packed:{},writeInstances,writeNode,stride:34});
for(let i=0;i<40;i++){dynamic.geometryRevision++;assert(!failure.render(records,shadows,100,100,0,i*100));}
assert(failure.stats().disabled);assert.match(failure.stats().lastFailure,/injected compilation failure/);
failure.dispose();
console.log('Extended shader source is honored; failed cache initialization reports reason and keeps original.');

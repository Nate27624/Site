// Run against actual owner and local coverage helper, with a GL resource/state mock.
// No Canvas or actual browser claims from these tests.
import assert from "node:assert/strict";
import {planLocalCoverage,LOCAL_AA_DEFAULT_BYTES} from "../labs/world/gpu-local-target-coverage.js";
import {planNativeTargets,createNativeTargetOwner} from "../labs/world/gpu-native-target-owner.js";
function mock({samples=[4,2],incomplete=false,resolveError=false}={}){
 let ids=0,resources=new Map(),calls=[],constants=new Map(),state={};
 const create=k=>{const v={kind:k,id:++ids};resources.set(v,k);calls.push(["create",k,v.id]);return v;};
 const del=(k,v)=>{assert.equal(resources.get(v),k,"double or wrong delete");resources.delete(v);calls.push(["delete",k,v.id]);};
 const funcs={getParameter(p){if(p===gl.MAX_TEXTURE_SIZE||p===gl.MAX_RENDERBUFFER_SIZE)return 4096;if(p===gl.MAX_SAMPLES)return 4;throw Error("unexpected GL parameter")},
  getInternalformatParameter(){return samples},getUniformLocation(_,n){return n},checkFramebufferStatus(){return incomplete?999:gl.FRAMEBUFFER_COMPLETE},getError(){return state.bad?999:gl.NO_ERROR},
  createTexture:()=>create("texture"),deleteTexture:v=>del("texture",v),createFramebuffer:()=>create("fbo"),deleteFramebuffer:v=>del("fbo",v),
  createRenderbuffer:()=>create("rbo"),deleteRenderbuffer:v=>del("rbo",v),
  createVertexArray:()=>create("vao"),deleteVertexArray:v=>del("vao",v),createProgram:()=>create("program"),deleteProgram:v=>del("program",v),createShader:()=>create("shader"),deleteShader:v=>del("shader",v),getShaderParameter:()=>true,getProgramParameter:()=>true,
  bindFramebuffer(t,v){calls.push(["bindFramebuffer",t,v]);state.fbo=v;},drawArrays(...a){calls.push(["drawArrays",...a]);if(resolveError)state.bad=true},
  blitFramebuffer(...a){calls.push(["blitFramebuffer",...a]);if(resolveError)state.bad=true},
 };
 const gl=new Proxy({}, {get(_,k){if(k in funcs)return funcs[k];if(k==="NO_ERROR")return 0;if(/^[A-Z0-9_]+$/.test(String(k))){if(!constants.has(k))constants.set(k,constants.size+1);return constants.get(k)}return (...args)=>calls.push([k,...args])}});
 return {gl,calls,resources,state};
}
const monitor={width:514,height:191,stencil:true};
assert.equal(planLocalCoverage(monitor),null);
const x2=planLocalCoverage({...monitor,coverage:{mode:"supersample",factor:2}});
const x4=planLocalCoverage({...monitor,coverage:{mode:"supersample",factor:4}});
assert.deepEqual([x2.width,x2.height,x2.totalBytes],[1028,382,2356176]);
assert.deepEqual([x4.width,x4.height,x4.totalBytes],[2056,764,8246616]);
assert.ok(x4.totalBytes<LOCAL_AA_DEFAULT_BYTES);
assert.throws(()=>planLocalCoverage({...monitor,coverage:{mode:"supersample",factor:8}}),/diagnostic only/);
assert.throws(()=>planNativeTargets({a:{...monitor,coverage:{mode:"supersample",factor:4}},b:{width:8,height:8,stencil:true,coverage:{mode:"supersample",factor:4}}},{maxAABytes:8000000}),/byte budget/);
assert.throws(()=>planLocalCoverage({...monitor,coverage:{mode:"supersample",factor:4}},{maxEdge:2048}),/edge budget/);
assert.throws(()=>planLocalCoverage({...monitor,coverage:{mode:"msaa",samples:3}}),/sample count/);
assert.equal(planNativeTargets({a:monitor}).coverageBytes,undefined,"default shape unchanged");
const commands=Object.freeze([{kind:"clip-push"},{kind:"clip-pop"}]);const makeGroup=(revision=1)=>({kind:"native-target-group",key:"a",revision,commands,size:[16,12],source:[0,0,16,12],quad:[0,0,16,0,0,12,16,12],alpha:1,parentLocal:null});
for(const mode of [null,{mode:"supersample",factor:2},{mode:"supersample",factor:4},{mode:"msaa",samples:4}]){
 const m=mock(),spec={width:16,height:12,stencil:true,...(mode?{coverage:mode}:{})};let hidden=false,restores=0,localCalls=[];
 const owner=createNativeTargetOwner(m.gl,{a:spec},{hidden:()=>hidden});
 const ctx={renderLocal(c,v){assert.equal(c,commands);localCalls.push(v);},restoreParent(){restores++}};
 const g=makeGroup();assert(owner.prepare([g,g],ctx));assert.equal(localCalls.length,1);assert.equal(restores,1);
 const factor=mode?.factor??1;assert.deepEqual(localCalls[0],{width:16*factor,height:12*factor,stencil:true,projection:[factor,factor,0,0],rect:[0,0,16*factor,12*factor]});
 const b=owner.borrow("a",1);assert.equal(b.width,16);assert.equal(b.height,12);assert.equal(b.origin,"bottom-left");assert.equal(b.premultiplied,true);
 let s=owner.snapshot();assert.equal(s.builds,1);assert.equal(s.residentPixels,192);assert.equal(s.cpuPixelUploads,0);assert.equal(s.cpuReadbacks,0);
 if(mode){assert.equal(s.aaResolves,1);assert.equal(s.aaAllocations,1);assert.equal(s.aaResidentBytes,planLocalCoverage(spec).totalBytes);assert(owner.capabilities.includes("native-target-local-aa-experiment"));}
 else{assert.equal(s.aaResolves,undefined);assert.equal(s.aaResidentBytes,undefined);assert(!owner.capabilities.includes("native-target-local-aa-experiment"));}
 assert(owner.prepare([g],ctx));assert.equal(localCalls.length,1);assert.equal(owner.snapshot().builds,1);assert.equal(owner.snapshot().reuses,1);
 assert(owner.prepare([makeGroup(2)],ctx));assert.equal(localCalls.length,2);assert.equal(owner.snapshot().builds,2);if(mode)assert.equal(owner.snapshot().aaResolves,2);
 hidden=true;assert.equal(owner.prepare([makeGroup(3)],ctx),false);s=owner.snapshot();assert.equal(s.targetCount,0);assert.equal(s.residentPixels,0);assert.equal(localCalls.length,2);if(mode)assert.equal(s.aaResidentBytes,0);
 owner.dispose();owner.dispose();assert.equal(m.resources.size,0,"GL objects leaked");
}
{
 const m=mock({samples:[2]});const owner=createNativeTargetOwner(m.gl,{a:{width:16,height:12,stencil:true,coverage:{mode:"msaa",samples:4}}});let restored=0;
 assert.throws(()=>owner.prepare([makeGroup()],{renderLocal(){assert.fail("Unsupported MSAA rendered")},restoreParent(){restored++}}),/sample count unsupported/);
 assert.equal(restored,1);assert.equal(owner.snapshot().targetCount,0);owner.dispose();assert.equal(m.resources.size,0);
}
{
 const m=mock({resolveError:true});const owner=createNativeTargetOwner(m.gl,{a:{width:16,height:12,stencil:true,coverage:{mode:"supersample",factor:2}}});let restored=0;
 assert.throws(()=>owner.prepare([makeGroup()],{renderLocal(){},restoreParent(){restored++}}),/resolve GL error/);
 assert.equal(restored,1);assert.equal(owner.snapshot().builds,0);assert.equal(owner.snapshot().aaResidentBytes,0);owner.dispose();assert.equal(m.resources.size,0);
}
console.log("PASS default owner unchanged, 2x/4x local coverage and MSAA mock paths, diagnostic/budget/unsupported/failure guards, exact resolve cadence and resource cleanup");

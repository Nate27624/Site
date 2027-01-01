// Source-only independent fake GL model. Persist full VAO state, including
// attached ARRAY_BUFFER, element binding, per-location enable/divisor/type/
// stride/offset. At every actual main draw compare effective state, not
// merely the setter call list; other owner operations retain ordered digest.
import assert from "node:assert/strict";import crypto from "node:crypto";
export function observeMainSetup(gl,{tupleCache=false}={}){
 const ops=["useProgram","bindVertexArray","bindBuffer","vertexAttribPointer","enableVertexAttribArray","disableVertexAttribArray","vertexAttribDivisor","vertexAttribIPointer","uniform2f","uniform1i","uniform4fv","bindTexture","bufferSubData","drawArraysInstanced","drawArrays","clear","stencilFunc","stencilMask","scissor","colorMask","enable","disable","viewport","blendFunc","activeTexture","bindFramebuffer","texSubImage2D","getUniformLocation","getAttribLocation"];
 const orig=Object.fromEntries(ops.map(k=>[k,gl[k].bind(gl)])),ids=new WeakMap(),attribs=new WeakMap(),vaoStates=new WeakMap(),defaultVao={element:null,attrs:new Map()};
 const digest=crypto.createHash("sha256"),commands=crypto.createHash("sha256");let seq=0,program=null,vao=null,vbo=null,mainProgram=null,mainVao=null,mainVbo=null,frame=false,mainAttrs=[],lastTuple=null,frames=0,mutations=0,faultNext=false,forcedReset=false,aborted=0;
 const counts={flatFlushes:0,mainProgramBinds:0,mainVaoBinds:0,mainVboBinds:0,sizeLookupInit:0,sizeLookupDraw:0,mainUniformWrites:0,attributeWrites:0,repeatOffsetRuns:0,changedOffsetRuns:0,spriteRuns:0,spriteTextureBinds:0,spriteBufferUploads:0,spriteBufferBytes:0,spriteInstancedDraws:0,skippedAttributeRuns:0,forcedAttributeRuns:0,attributeEnableWrites:0,attributeDivisorWrites:0,elementResetWrites:0,attributeDetachBinds:0};
 const shapeSizes=[4,2,4,4,4,4,2,4,4,2],offsets=[0,4,6,10,14,18,22,24,28,32];
 function state(v=vao){if(v===null)return defaultVao;let s=vaoStates.get(v);if(!s){s={element:null,attrs:new Map()};vaoStates.set(v,s);}return s;}
 function attr(loc,v=vao){const st=state(v);let a=st.attrs.get(loc);if(!a){a={enabled:false,divisor:0,pointer:null};st.attrs.set(loc,a);}return a;}
 function key(x){if(x===null||typeof x!=="object")return x;if(Array.isArray(x))return x.map(key);if(ArrayBuffer.isView(x))return ["view",x.constructor.name,x.byteLength,crypto.createHash("sha256").update(Buffer.from(x.buffer,x.byteOffset,x.byteLength)).digest("hex")];if(!ids.has(x))ids.set(x,++seq);return ["object",ids.get(x)];}
 function record(k,args){if(frame){let a=args;if(k==="bufferSubData"&&ArrayBuffer.isView(a[2])&&a.length>=5)a=[a[0],a[1],a[2].subarray(a[3],a[3]+a[4]),a[3],a[4]];digest.update(JSON.stringify([k,...a.map(key)])+"\n");}}
 function corruptMain(){if(!mainVao||!mainProgram)return;const first=[...attribs.get(mainProgram).values()][0],a=attr(first,mainVao);a.enabled=false;a.divisor=0;a.pointer={buffer:{},args:[first,1,gl.FLOAT,true,4,0]};state(mainVao).element={};mutations++;}
 for(const k of ops)gl[k]=(...a)=>{
  if(k==="getAttribLocation"){let m=attribs.get(a[0]);if(!m){m=new Map();attribs.set(a[0],m);}if(!m.has(a[1]))m.set(a[1],m.size);return m.get(a[1]);}
  if(k==="getUniformLocation"){if(a[1]==="uAtlas"&&!mainProgram){mainProgram=a[0];mainVao=vao;mainVbo=vbo;assert(mainVao&&mainVbo);}if(a[0]===mainProgram&&a[1]==="uSize")counts[frame?"sizeLookupDraw":"sizeLookupInit"]++;return orig[k](...a);}
  let omit=false;
  if(k==="useProgram"){program=a[0];if(frame&&program===mainProgram)counts.mainProgramBinds++;}
  if(k==="bindVertexArray"){vao=a[0];if(frame&&vao===mainVao)counts.mainVaoBinds++;if(frame&&tupleCache&&vao===null){counts.attributeDetachBinds++;omit=true;}}
  if(k==="bindBuffer"){
   if(a[0]===gl.ARRAY_BUFFER){vbo=a[1];if(frame&&vao===mainVao&&vbo===mainVbo)counts.mainVboBinds++;}
   if(a[0]===gl.ELEMENT_ARRAY_BUFFER){state().element=a[1];if(frame&&vao===mainVao){assert(program===mainProgram&&tupleCache&&a[1]===null);counts.elementResetWrites++;forcedReset=true;omit=true;}}
  }
  if(["enableVertexAttribArray","disableVertexAttribArray","vertexAttribDivisor"].includes(k)){
   const st=attr(a[0]);if(k==="vertexAttribDivisor")st.divisor=a[1];else st.enabled=k==="enableVertexAttribArray";
   if(frame&&vao===mainVao){assert(program===mainProgram&&tupleCache);assert(k!=="disableVertexAttribArray");if(k==="vertexAttribDivisor"){assert.equal(a[1],1);counts.attributeDivisorWrites++;}else counts.attributeEnableWrites++;omit=true;}
  }
  if(k==="vertexAttribPointer"||k==="vertexAttribIPointer"){
   const st=attr(a[0]);st.pointer={buffer:vbo,args:a.slice()};
   if(frame&&vao===mainVao){assert.equal(vbo,mainVbo);assert.equal(program,mainProgram);assert.equal(k,"vertexAttribPointer");counts.attributeWrites++;mainAttrs.push(a);omit=true;if(faultNext&&mainAttrs.length===3){faultNext=false;throw Error("Injected main pointer call failure");}}
  }
  if(frame&&program===mainProgram&&["uniform1i","uniform2f","uniform4fv"].includes(k)){counts.mainUniformWrites++;if(k==="uniform2f"&&a[0]==="uSize")counts.flatFlushes++;}
  if(frame&&k==="bufferSubData"&&vao===mainVao&&vbo===mainVbo){counts.spriteBufferUploads++;counts.spriteBufferBytes+=a.length>=5?a[4]*a[2].BYTES_PER_ELEMENT:a[2].byteLength;}
  if(frame&&k==="drawArraysInstanced"&&program===mainProgram){
   assert.equal(vao,mainVao);assert.equal(vbo,mainVbo);assert.equal(state().element,null);const locs=[...attribs.get(mainProgram).values()];assert.equal(locs.length,10);assert.equal(new Set(locs).size,10);
   const base=attr(locs[0]).pointer?.args[5],effective=locs.map((l,i)=>{const x=attr(l);assert(x.enabled&&x.divisor===1&&x.pointer&&x.pointer.buffer===mainVbo);assert.deepEqual(x.pointer.args,[l,shapeSizes[i],gl.FLOAT,false,136,base+offsets[i]*4]);return [x.enabled,x.divisor,x.pointer.buffer,...x.pointer.args];});
   const tuple=JSON.stringify(effective.map(x=>[x[0],x[1],...x.slice(3)]));if(tuple===lastTuple)counts.repeatOffsetRuns++;else counts.changedOffsetRuns++;
   if(!mainAttrs.length){assert(tupleCache&&tuple===lastTuple&&!forcedReset,"Skipped a changed/incomplete tuple");counts.skippedAttributeRuns++;}else assert.equal(mainAttrs.length,10);
   if(forcedReset){counts.forcedAttributeRuns++;assert.equal(mainAttrs.length,10);}
   lastTuple=tuple;mainAttrs=[];forcedReset=false;counts.spriteRuns++;counts.spriteTextureBinds++;counts.spriteInstancedDraws++;
   record("effective-main-vao",[vao,vbo,state().element,...effective]);
  }
  if(!omit)record(k,a);return orig[k](...a);
 };
 return Object.freeze({
  begin(cmds){assert(!frame);if(tupleCache&&mainVao){assert.notEqual(vao,mainVao);corruptMain();}frame=true;commands.update(JSON.stringify(cmds)+"\n");},
  externalBoundary(){if(tupleCache&&frame&&mainVao){assert.notEqual(vao,mainVao,"External callback saw main VAO");corruptMain();}},
  faultOnNextPointer(){faultNext=true;},
  finish(){assert(frame);assert.equal(mainAttrs.length,0);if(tupleCache)assert.notEqual(vao,mainVao);frame=false;frames++;},
  abort(){assert(frame);if(tupleCache)assert.notEqual(vao,mainVao);frame=false;mainAttrs=[];forcedReset=false;aborted++;},
  snapshot(){return {frames,aborted,mutations,counts:{...counts},drawDigest:digest.copy().digest("hex"),commandDigest:commands.copy().digest("hex")};}});
}

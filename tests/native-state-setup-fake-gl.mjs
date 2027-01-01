// Source test only: independent fake GL call witness for the exclusive main
// packed VAO/program/VBO. All other program/texture/framebuffer/stencil
// operations form an ordered digest too; only getUniformLocation is excluded
// from that digest because the optional experiment removes those queries.
import assert from "node:assert/strict";
import crypto from "node:crypto";
export function observeMainSetup(gl){
 const ops=["useProgram","bindVertexArray","bindBuffer","vertexAttribPointer","uniform2f","uniform1i","uniform4fv","bindTexture","bufferSubData","drawArraysInstanced","drawArrays","clear","stencilFunc","stencilMask","scissor","colorMask","enable","disable","viewport","blendFunc","activeTexture","bindFramebuffer","texSubImage2D","getUniformLocation","getAttribLocation"];
 const orig=Object.fromEntries(ops.map(k=>[k,gl[k].bind(gl)])),ids=new WeakMap(),attribs=new WeakMap();
 const digest=crypto.createHash("sha256"),commands=crypto.createHash("sha256");let seq=0,program=null,vao=null,vbo=null,mainProgram=null,mainVao=null,mainVbo=null,frame=false,mainAttrs=[],lastTuple=null,frames=0;
 const counts={flatFlushes:0,mainProgramBinds:0,mainVaoBinds:0,mainVboBinds:0,sizeLookupInit:0,sizeLookupDraw:0,mainUniformWrites:0,attributeWrites:0,repeatOffsetRuns:0,changedOffsetRuns:0,spriteRuns:0,spriteTextureBinds:0,spriteBufferUploads:0,spriteBufferBytes:0,spriteInstancedDraws:0};
 function key(x){if(x===null||typeof x!=="object")return x;if(Array.isArray(x))return x.map(key);if(ArrayBuffer.isView(x))return ["view",x.constructor.name,x.byteLength,crypto.createHash("sha256").update(Buffer.from(x.buffer,x.byteOffset,x.byteLength)).digest("hex")];if(!ids.has(x))ids.set(x,++seq);return ["object",ids.get(x)];}
 function record(k,args){if(frame){let a=args;if(k==="bufferSubData"&&ArrayBuffer.isView(a[2])&&a.length>=5)a=[a[0],a[1],a[2].subarray(a[3],a[3]+a[4]),a[3],a[4]];digest.update(JSON.stringify([k,...a.map(key)])+"\n");}}
 for(const k of ops)gl[k]=(...a)=>{
  if(k==="getAttribLocation"){let m=attribs.get(a[0]);if(!m){m=new Map();attribs.set(a[0],m);}if(!m.has(a[1]))m.set(a[1],m.size);return m.get(a[1]);}
  if(k==="getUniformLocation"){
   if(a[1]==="uAtlas"&&!mainProgram){mainProgram=a[0];mainVao=vao;mainVbo=vbo;assert(mainVao&&mainVbo);}
   if(a[0]===mainProgram&&a[1]==="uSize")counts[frame?"sizeLookupDraw":"sizeLookupInit"]++;
   return orig[k](...a);
  }
  if(k==="useProgram"){program=a[0];if(frame&&program===mainProgram)counts.mainProgramBinds++;}
  if(k==="bindVertexArray"){vao=a[0];if(frame&&vao===mainVao)counts.mainVaoBinds++;}
  if(k==="bindBuffer"&&a[0]===gl.ARRAY_BUFFER){vbo=a[1];if(frame&&vao===mainVao&&vbo===mainVbo)counts.mainVboBinds++;}
  if(frame&&program===mainProgram&&["uniform1i","uniform2f","uniform4fv"].includes(k)){counts.mainUniformWrites++;if(k==="uniform2f"&&a[0]==="uSize")counts.flatFlushes++;}
  if(frame&&k==="vertexAttribPointer"&&vao===mainVao){assert.equal(vbo,mainVbo);assert.equal(program,mainProgram);counts.attributeWrites++;mainAttrs.push(a);}
  if(frame&&k==="bufferSubData"&&vao===mainVao&&vbo===mainVbo){counts.spriteBufferUploads++;counts.spriteBufferBytes+=a.length>=5?a[4]*a[2].BYTES_PER_ELEMENT:a[2].byteLength;}
  if(frame&&k==="drawArraysInstanced"&&program===mainProgram){assert.equal(vao,mainVao);assert.equal(vbo,mainVbo);assert.equal(mainAttrs.length,10);assert.equal(new Set(mainAttrs.map(a=>a[0])).size,10);const tuple=JSON.stringify(mainAttrs);if(tuple===lastTuple)counts.repeatOffsetRuns++;else counts.changedOffsetRuns++;lastTuple=tuple;mainAttrs=[];counts.spriteRuns++;counts.spriteTextureBinds++;counts.spriteInstancedDraws++;}
  record(k,a);return orig[k](...a);
 };
 return Object.freeze({begin(cmds){assert(!frame);frame=true;commands.update(JSON.stringify(cmds)+"\n");},finish(){assert(frame);assert.equal(mainAttrs.length,0);frame=false;frames++;},snapshot(){return {frames,counts:{...counts},drawDigest:digest.copy().digest("hex"),commandDigest:commands.copy().digest("hex")};}});
}

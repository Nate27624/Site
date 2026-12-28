import {packAtlas} from './atlas-pack.js';
import {gpuRecordBounds} from './gpu-static-runs.js';
const union=(a,b)=>a?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]:b.slice();
const intersection=(a,b)=>{const l=Math.max(a[0],b[0]),t=Math.max(a[1],b[1]),r=Math.min(a[2],b[2]),d=Math.min(a[3],b[3]);return r>l&&d>t?[l,t,r,d]:null;};
const area=b=>(b[2]-b[0])*(b[3]-b[1]);

// Diagnostic GPU-only composition. No normal presentation code invokes
// this routine; every texture, program and framebuffer is temporary.
// Render exact static art once and correct each later dynamic fragment
// under the original painter order using premultiplied source-atop.
export function gpuStaticWorldOracle({gl,texture,program,vao,buffer,vertex,fragment,makeProgram,packed,records,shadows,width,height,stableIds,writeInstances,writeNode,restoreData,stride}){
 const fixed=new Set(stableIds),rows=records.flatMap(r=>{const bounds=gpuRecordBounds(r,width,height);return bounds?[{r,bounds,fixed:fixed.has(r.id)}]:[];});
 const statics=rows.filter(r=>r.fixed),base=statics.reduce((a,r)=>union(a,r.bounds),null);
 if(!base||statics.length<2)return null;
 const groups=new Map(),corrections=new Map();
 for(let i=0;i<rows.length;i++){
  const n=rows[i];if(n.fixed&&!shadows?.has(n.r.element))continue;
  let bounds=null;const above=[];
  for(let j=i+1;j<rows.length;j++){
   const f=rows[j];if(!f.fixed)continue;const c=intersection(n.bounds,f.bounds);if(!c)continue;
   bounds=union(bounds,c);above.push(f.r);
  }
  if(!bounds)continue;
  const key=above.map(r=>r.id).join('|');
  let group=groups.get(key);
  if(group)group.bounds=union(group.bounds,bounds);
  else{group={id:'correction-'+groups.size,bounds,records:above};groups.set(key,group);}
  corrections.set(n.r.id,group);
 }
 const jobs=[{id:'base',bounds:base,records:statics.map(r=>r.r)},...groups.values()];
 const limit=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
 const book=packAtlas(jobs.map(j=>({id:j.id,width:j.bounds[2]-j.bounds[0],height:j.bounds[3]-j.bounds[1]})),{maxWidth:limit,maxHeight:limit,maxArea:8*1024*1024});
 if(!book)return {supported:false,reason:'static atlas exceeds bounded allocation',sources:statics.length,jobs:jobs.length};
 let tex=null,fbo=null,prog=null,vbo=null,staticVao=null;
 const begin=performance.now();
 const count=width*height,a=new Uint8Array(count*4),b=new Uint8Array(count*4);
 function drawOriginal(data,out=null){
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.uniform2f(gl.getUniformLocation(program,'uSize'),width,height);gl.viewport(0,0,width,height);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLES,0,6,data.length/stride);
  if(out)gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,out);
 }
 try{
  drawOriginal(writeInstances(records,packed,shadows),a);
  tex=gl.createTexture();fbo=gl.createFramebuffer();
  if(!tex||!fbo)throw Error('Static world diagnostic GPU allocation');
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,book.width,book.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Static world framebuffer incomplete');
  gl.viewport(0,0,book.width,book.height);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const job of jobs){
   const slot=book.slots.get(job.id),[l,t]=job.bounds,data=writeInstances(job.records,packed,null);
   for(let i=0;i<data.length;i+=stride){data[i]-=l;data[i+1]-=t;}
   gl.uniform2f(gl.getUniformLocation(program,'uSize'),slot.width,slot.height);
   gl.viewport(slot.x,slot.y,slot.width,slot.height);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
   gl.drawArraysInstanced(gl.TRIANGLES,0,6,data.length/stride);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);
  const extendedVertex=vertex.replace('uniform vec2 uSize;',`uniform vec2 uSize;
in vec4 iCorrectionRect;
in vec4 iCorrectionSlot;
in float iMode;
out vec2 vWorld;
flat out vec4 vCorrectionRect;
flat out vec4 vCorrectionSlot;
flat out float vMode;`).replace(' gl_Position=',' vWorld=pos;vCorrectionRect=iCorrectionRect;vCorrectionSlot=iCorrectionSlot;vMode=iMode;\n gl_Position=');
  const extendedFragment=fragment.replace('uniform sampler2D uAtlas;',`uniform sampler2D uAtlas;
uniform sampler2D uStaticAtlas;
uniform vec2 uStaticSize;
in vec2 vWorld;
flat in vec4 vCorrectionRect;
flat in vec4 vCorrectionSlot;
flat in float vMode;`).replace('void main(){',`vec4 corrected(vec4 d){
 if(vMode<1.5||vWorld.x<vCorrectionRect.x||vWorld.y<vCorrectionRect.y||vWorld.x>=vCorrectionRect.z||vWorld.y>=vCorrectionRect.w)return d;
 vec2 uv=vec2(vCorrectionSlot.x+vWorld.x-vCorrectionRect.x,vCorrectionSlot.y+vCorrectionSlot.w-(vWorld.y-vCorrectionRect.y))/uStaticSize;
 vec4 f=texture(uStaticAtlas,uv);
 return vec4(f.rgb*d.a+(1.0-f.a)*d.rgb,d.a);
}
void main(){
 if(vMode>0.5&&vMode<1.5){color=texture(uStaticAtlas,clamp(vUv,vMin,vMax));return;}`).replace('color=shade*t.a;return;','color=corrected(shade*t.a);return;').replace('color=t*vAlpha*(vRamp.y>vRamp.x?clamp((vLocal.x-vRamp.x)/(vRamp.y-vRamp.x),0.0,1.0):1.0);','color=corrected(t*vAlpha*(vRamp.y>vRamp.x?clamp((vLocal.x-vRamp.x)/(vRamp.y-vRamp.x),0.0,1.0):1.0));');
  prog=makeProgram(gl,extendedVertex,extendedFragment);vbo=gl.createBuffer();staticVao=gl.createVertexArray();
  if(!vbo||!staticVao)throw Error('Static world diagnostic program allocation');
  const extStride=stride+9,instances=[];
  const baseSlot=book.slots.get('base'),[l,t,r,bottom]=base;
  const plate={id:'base',visible:true,w:r-l,h:bottom-t,geometry:[l,t,r,t,l,bottom],alpha:1};
  const data=new Float32Array(stride);
  writeNode(data,0,plate,{width:book.width,height:book.height,slots:new Map([['base',baseSlot]])});
  // Framebuffer storage has the inverse vertical origin of DOM uploads.
  [data[7],data[9]]=[data[9],data[7]];
  instances.push(...data,0,0,0,0,0,0,0,0,1);
  let dynamicInstances=0;
  for(const n of rows){
   const group=corrections.get(n.r.id),slot=group&&book.slots.get(group.id),parts=writeInstances([n.r],packed,shadows);
   for(let i=n.fixed?stride:0;i<parts.length;i+=stride){
    instances.push(...parts.subarray(i,i+stride),...(group?group.bounds:[0,0,0,0]),...(slot?[slot.x,slot.y,slot.width,slot.height]:[0,0,0,0]),group?2:0);
    dynamicInstances++;
   }
  }
  gl.useProgram(prog);gl.bindVertexArray(staticVao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(instances),gl.STATIC_DRAW);
  for(const [name,size,offset] of [['iWorldX',4,0],['iWorldY',2,4],['iUv',4,6],['iClamp',4,10],['iLocal',4,14],['iMeta',4,18],['iRamp',2,22],['iShadow',4,24],['iParentX',4,28],['iParentY',2,32],['iCorrectionRect',4,34],['iCorrectionSlot',4,38],['iMode',1,42]]){
   const loc=gl.getAttribLocation(prog,name);if(loc<0)throw Error('Static world missing attribute '+name);
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,extStride*4,offset*4);gl.vertexAttribDivisor(loc,1);
  }
  gl.uniform2f(gl.getUniformLocation(prog,'uSize'),width,height);gl.uniform2f(gl.getUniformLocation(prog,'uStaticSize'),book.width,book.height);
  gl.uniform1i(gl.getUniformLocation(prog,'uAtlas'),0);gl.uniform1i(gl.getUniformLocation(prog,'uStaticAtlas'),1);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.clear(gl.COLOR_BUFFER_BIT);const submit=performance.now();gl.drawArraysInstanced(gl.TRIANGLES,0,6,instances.length/extStride);const submitMs=performance.now()-submit;
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,b);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Static world diagnostic GL error');
  let total=0,max=0,alpha=0,changed=0,above10=0,box=null;
  for(let i=0;i<a.length;i+=4){let peak=Math.abs(a[i+3]-b[i+3]);alpha=Math.max(alpha,peak);for(let j=0;j<3;j++)peak=Math.max(peak,Math.abs(a[i+j]-b[i+j]));total+=peak;max=Math.max(max,peak);changed+=Number(peak>0);above10+=Number(peak>10);if(peak>10){const px=(i/4)%width,py=height-1-Math.floor(i/4/width);box=union(box,[px,py,px+1,py+1]);}}
  return {supported:true,pixels:count,mean:total/count,max,alpha,changed,fractionAbove10:above10/count,above10Bounds:box,staticMembers:statics.length,dynamicInstances,staticAtlasPixels:book.area,actualBasePixels:area(base),correctionJobs:groups.size,correctedRecords:corrections.size,estimatedCorrectionPixels:jobs.slice(1).reduce((s,j)=>s+area(j.bounds),0),diagnosticWallMs:performance.now()-begin,submitMs};
 }finally{
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
  if(tex)gl.deleteTexture(tex);if(fbo)gl.deleteFramebuffer(fbo);if(vbo)gl.deleteBuffer(vbo);if(staticVao)gl.deleteVertexArray(staticVao);if(prog)gl.deleteProgram(prog);
  drawOriginal(restoreData());
 }
}

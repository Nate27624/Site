import {createGpuWorldRetentionTracker} from './gpu-world-retention.js';
import {planGpuWorldCache,gpuPotentialShadowReceivers} from './gpu-world-cache-layout.js';
import {gpuRecordBounds} from './gpu-static-runs.js';
import {staticWorldShaders,staticWorldAttributes,staticWorldInstances} from './gpu-world-cache-shader.js';

const area=j=>(j.bounds[2]-j.bounds[0])*(j.bounds[3]-j.bounds[1]);
const overlaps=(a,b)=>a&&a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];

// The large base would otherwise add another full world raster to one
// animation frame. Tile it into bounded independent FBO viewports, keeping
// authored world coordinates and the original bottom-up framebuffer UV.
export function splitGpuWorldBuildJobs(plan,maxPixels=300000){
 const output=[],{width,height}=plan.proposal;
 const sourceBounds=new Map();
 for(const job of plan.jobs){
  const slot=plan.book.slots.get(job.id),[l,t,r,b]=job.bounds;
  const tileWidth=Math.min(r-l,maxPixels),tileHeight=Math.max(1,Math.floor(maxPixels/tileWidth));
  for(let y=t;y<b;y+=tileHeight)for(let x=l;x<r;x+=tileWidth){
   const rect=[x,y,Math.min(x+tileWidth,r),Math.min(y+tileHeight,b)],w=rect[2]-x,h=rect[3]-y;
   const records=area(job)<=maxPixels?job.records:job.records.filter(rec=>{
    if(!sourceBounds.has(rec))sourceBounds.set(rec,gpuRecordBounds(rec,width,height));
    return overlaps(sourceBounds.get(rec),rect);
   });
   output.push({id:job.id,bounds:rect,records,slot:{x:slot.x+x-l,y:slot.y+b-rect[3],width:w,height:h}});
  }
 }
 return output;
}

// A retained world is only a presentation optimization. Its own resources
// never overwrite the renderer's normal atlas or retained instance buffer.
// A failed, stale, or not-yet-finished cache always draws the original scene.
export function createGpuWorldLiveCache({gl,sourceTexture,sourceProgram,sourceVao,sourceBuffer,vertex,fragment,makeProgram,packed,writeInstances,writeNode,stride}){
 const tracker=createGpuWorldRetentionTracker(),limit=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));
 const sourceSize=gl.getUniformLocation(sourceProgram,'uSize');
 let buildVbo=null,buildVao=null,drawVbo=null,drawVao=null,drawProgram=null,drawSize=null,atlasSize=null;
 let pending=null,active=null,disabled=false,nextAttempt=0;
 const stats={attempts:0,plansRejected:0,activations:0,deopts:0,cacheFrames:0,originalFrames:0,batches:0,submittedPixels:0,maxBatchMs:0,lastFailure:null};
 function restore(width,height){
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sourceTexture);
  gl.useProgram(sourceProgram);gl.uniform2f(sourceSize,width,height);
  gl.bindVertexArray(sourceVao);gl.bindBuffer(gl.ARRAY_BUFFER,sourceBuffer);
 }
 function bindAttributes(program,buffer,vao,attributes,n){
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,size,offset] of attributes){
   const loc=gl.getAttribLocation(program,name);if(loc<0)throw Error('Missing world cache attribute '+name);
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,n*4,offset*4);gl.vertexAttribDivisor(loc,1);
  }
 }
 function initialize(){
  if(drawProgram)return;
  const shaders=staticWorldShaders(vertex,fragment);
  drawProgram=makeProgram(gl,shaders.vertex,shaders.fragment);
  buildVbo=gl.createBuffer();buildVao=gl.createVertexArray();drawVbo=gl.createBuffer();drawVao=gl.createVertexArray();
  if(!drawProgram||!buildVbo||!buildVao||!drawVbo||!drawVao)throw Error('World cache binding allocation');
  bindAttributes(sourceProgram,buildVbo,buildVao,staticWorldAttributes.slice(0,10),stride);
  bindAttributes(drawProgram,drawVbo,drawVao,staticWorldAttributes,stride+9);
  drawSize=gl.getUniformLocation(drawProgram,'uSize');atlasSize=gl.getUniformLocation(drawProgram,'uStaticSize');
  gl.useProgram(drawProgram);gl.uniform1i(gl.getUniformLocation(drawProgram,'uAtlas'),0);gl.uniform1i(gl.getUniformLocation(drawProgram,'uStaticAtlas'),1);
 }
 function drop(cache){
  if(!cache)return;
  if(cache.fence)gl.deleteSync(cache.fence);
  if(cache.fbo)gl.deleteFramebuffer(cache.fbo);
  if(cache.texture)gl.deleteTexture(cache.texture);
 }
 function clear(now,reason){
  if(pending||active){stats.deopts++;stats.lastFailure=reason;}
  drop(pending);drop(active);pending=active=null;tracker.reject(now);nextAttempt=now+900;
 }
 function releaseBindings(){
  if(buildVbo)gl.deleteBuffer(buildVbo);if(drawVbo)gl.deleteBuffer(drawVbo);
  if(buildVao)gl.deleteVertexArray(buildVao);if(drawVao)gl.deleteVertexArray(drawVao);
  if(drawProgram)gl.deleteProgram(drawProgram);
  buildVbo=drawVbo=buildVao=drawVao=drawProgram=null;
 }
 function checkGl(){if(gl.getError()!==gl.NO_ERROR)throw Error('World cache GL failed');}
 function start(plan){
  initialize();
  const texture=gl.createTexture(),fbo=gl.createFramebuffer();
  pending={plan,texture,fbo,index:0,fence:null,jobs:splitGpuWorldBuildJobs(plan)};
  if(!texture||!fbo)throw Error('World cache texture allocation');
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,plan.book.width,plan.book.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('World cache framebuffer incomplete');
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sourceTexture);
  // Clear once, then fill disjoint slots in bounded batches.
  gl.viewport(0,0,plan.book.width,plan.book.height);gl.clear(gl.COLOR_BUFFER_BIT);
  pending.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!pending.fence)throw Error('World cache fence allocation');gl.flush();checkGl();
 }
 function advance(records,now){
  const c=pending,{plan}=c;
  if(c.fence){
   const status=gl.clientWaitSync(c.fence,0,0);
   if(status===gl.TIMEOUT_EXPIRED)return;
   if(status===gl.WAIT_FAILED)throw Error('World cache fence failed');
   gl.deleteSync(c.fence);c.fence=null;
  }
  if(c.index===c.jobs.length){
   if(!tracker.validate(plan.proposal,records).valid||!tracker.activate(plan.proposal,now))throw Error('World cache became stale before promotion');
   gl.deleteFramebuffer(c.fbo);c.fbo=null;c.rows=records.map(r=>({r,fixed:plan.proposal.fixed.has(r.id)}));c.workspace={};active=c;pending=null;stats.activations++;return;
  }
  const begin=performance.now();let pixels=0,jobs=0;
  gl.bindFramebuffer(gl.FRAMEBUFFER,c.fbo);gl.useProgram(sourceProgram);gl.bindVertexArray(buildVao);gl.bindBuffer(gl.ARRAY_BUFFER,buildVbo);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sourceTexture);
  while(c.index<c.jobs.length&&jobs<4){
   const job=c.jobs[c.index],work=area(job);
   if(jobs&&pixels+work>300000)break;
   const slot=job.slot,[l,t]=job.bounds,data=writeInstances(job.records,packed,null);
   for(let i=0;i<data.length;i+=stride){data[i]-=l;data[i+1]-=t;}
   gl.uniform2f(sourceSize,slot.width,slot.height);gl.viewport(slot.x,slot.y,slot.width,slot.height);
   gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,6,data.length/stride);
   c.index++;jobs++;pixels+=work;if(performance.now()-begin>2)break;
  }
  c.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!c.fence)throw Error('World cache fence allocation');gl.flush();
  checkGl();stats.batches++;stats.submittedPixels+=pixels;stats.maxBatchMs=Math.max(stats.maxBatchMs,performance.now()-begin);
 }
 function draw(records,shadows,width,height){
  if(!active)return false;
  const {plan,texture,rows,workspace}=active;
  for(let i=0;i<records.length;i++)rows[i].r=records[i];
  const assembled=staticWorldInstances({rows,base:plan.base,book:plan.book,corrections:plan.corrections,packed,shadows,writeNode,stride,workspace});
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.useProgram(drawProgram);
  gl.bindVertexArray(drawVao);gl.bindBuffer(gl.ARRAY_BUFFER,drawVbo);
  if(!active.drawAllocated){gl.bufferData(gl.ARRAY_BUFFER,workspace.output.byteLength,gl.DYNAMIC_DRAW);active.drawAllocated=true;}
  gl.bufferSubData(gl.ARRAY_BUFFER,0,assembled.data);
  gl.uniform2f(drawSize,width,height);gl.uniform2f(atlasSize,plan.book.width,plan.book.height);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sourceTexture);
  gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLES,0,6,assembled.instances);
  stats.dynamicInstances=assembled.dynamicInstances;return true;
 }
 return {
  render(records,shadows,width,height,orderVersion,now,bypass=false){
   if(disabled){stats.originalFrames++;return false;}
   try{
    const tracked=tracker.update(records,{width,height,orderVersion,now});
    const cache=active??pending;
    if(cache){
     const status=active&&tracked.valid?tracked:tracker.validate(cache.plan.proposal,records);
     if(!status.valid)clear(now,status.reason);
     else if(records.some(r=>cache.plan.proposal.fixed.has(r.id)&&shadows.has(r.element)&&!gpuPotentialShadowReceivers.has(r.element?.id)))clear(now,'unexpected static shadow receiver');
    }
    if(bypass){stats.originalFrames++;stats.bypassFrames=(stats.bypassFrames??0)+1;return false;}
    if(active){
     draw(records,shadows,width,height);stats.cacheFrames++;return true;
    }
    if(pending)advance(records,now);
    else if(now>=nextAttempt){
     const proposal=tracker.propose(records,now);
     if(proposal){
      stats.attempts++;
      const broad={},tight={};
      let plan=planGpuWorldCache(records,proposal,{maxEdge:limit,shadows,diagnostic:broad});
      if(!plan&&proposal.tightEnvelopes){
       const compact={...proposal,envelopes:proposal.tightEnvelopes};
       plan=planGpuWorldCache(records,compact,{maxEdge:limit,shadows,diagnostic:tight});
      }
      stats.lastPlan={broad,tight,mode:plan?(plan.proposal===proposal?'broad':'tight'):null};
      if(plan)start(plan);else{stats.plansRejected++;tracker.reject(now);nextAttempt=now+1500;}
     }
    }
    if(active){draw(records,shadows,width,height);checkGl();stats.cacheFrames++;return true;}
   }catch(error){const reason=String(error);clear(now,reason);stats.lastFailure=reason;disabled=true;releaseBindings();}
   finally{restore(width,height);}
   stats.originalFrames++;return false;
  },
  drawProof(records,shadows,width,height){
   try{return draw(records,shadows,width,height);}finally{restore(width,height);}
  },
  stats:()=>({...stats,...tracker.stats(),disabled,building:!!pending,staticMembers:active?.plan.staticMembers??0,atlasPixels:active?.plan.book.area??0,savedPixels:active?.plan.saved??0}),
  dispose(){drop(pending);drop(active);pending=active=null;releaseBindings();}
 };
}

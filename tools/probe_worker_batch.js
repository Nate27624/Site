// Dev-only benchmark: same atlas backend, representative source update
// sizes and one frame in flight. Compare main submission vs worker transfer.
import {createGpuSceneBackend} from '../src/engine/render/scene-v2/gpu-backend.js';
import {createRetainedScene} from '../src/engine/render/scene-v2/retained-scene.js';
const W=2203,H=1134;
const specs=[
 ['pond',470,130],['monitor',514,191,[[50,54,79,91],[205,24,86,85],[373,36,85,88]]],['portal',185,300,[[36,44,111,239]]],['dial',238,112],
 ['projector',304,240,[[20,6,100,60]]],['projector-halo',152,120,[[43,20,64,62]]],['wisteria-a',105,155],['wisteria-b',105,155],['petals',123,186],['sky',220,112],['ivy',85,183],['table',160,180],['thruster',240,110],['pond-flight',200,180],['ambient',200,120]
].map(([id,w,h,regions],i)=>({id,w,h,regions:regions??[[0,0,w,h]],z:i+1,localZ:0,nestedZ:0,order:i+1,alpha:.94,visible:true,revision:0,geometry:[50+(i%5)*410,40+Math.floor(i/5)*350,50+(i%5)*410+w*1.5,40+Math.floor(i/5)*350,50+(i%5)*410,40+Math.floor(i/5)*350+h*1.5,50+(i%5)*410+w*1.5,40+Math.floor(i/5)*350+h*1.5]}));
const background={id:'background',w:W,h:H,regions:[],z:0,localZ:0,nestedZ:0,order:0,alpha:1,visible:true,revision:0,geometry:[0,0,W,0,0,H,W,H]};
const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const clock=()=>performance.now();
function checkFence(gl,fence){const status=gl.clientWaitSync(fence,0,0);if(status===gl.WAIT_FAILED)throw Error('GPU fence wait failed');return status===gl.ALREADY_SIGNALED||status===gl.CONDITION_SATISFIED;}
function issueFence(gl){const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!fence)throw Error('GPU fence unavailable');gl.flush();return fence;}
async function waitFence(gl,fence){while(!checkFence(gl,fence))await new Promise(r=>setTimeout(r,1));gl.deleteSync(fence);}

function prepareGraph(sources,kind){const graph=createRetainedScene(),records=sources.map(v=>({...v,sourceKind:kind,registered:true,root:null,element:v.element}));for(const r of records)graph.add(r);return {graph,records,registry:{retained:graph,records,geometrySerial:0,shadowSerial:0,shadows:new Map()}};}
async function prime(renderer,wait){while(!renderer.prime())await wait();renderer.render();}
function stats(values){if(!values.length)return null;const s=[...values].sort((a,b)=>a-b);return {median:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1],max:s.at(-1),count:s.length};}
function buildSources(){return [background,...specs].map((s,i)=>{const element=document.createElement('canvas');element.width=s.w;element.height=s.h;const g=element.getContext('2d'),grad=g.createLinearGradient(0,0,s.w,s.h);grad.addColorStop(0,`hsl(${i*31%360} 30% 27%)`);grad.addColorStop(1,`hsl(${(i*31+90)%360} 65% 65%)`);g.fillStyle=grad;g.fillRect(0,0,s.w,s.h);return {...s,element,g};});}
const transferOptions={premultiplyAlpha:'premultiply'};
export async function runBatch(mode,duration=6000){
 const output=document.createElement('canvas');output.width=W;output.height=H;output.style.cssText='position:absolute;inset:0;width:100%;height:100%';document.body.append(output);
 const pointer=document.createElement('div');pointer.style.cssText='position:absolute;left:0;top:0;width:14px;height:14px;border-radius:50%;background:white;pointer-events:none';document.body.append(pointer);
 const sources=buildSources(),activeSources=sources.slice(1),useWorker=mode.startsWith('worker'),useFence=mode.endsWith('-fence');let running=true,phase='setup',last=0,started=clock(),result=null;
 const setupGaps=[],runGaps=[],inputDelay=[],longs=[],syncTimes=[],snapshotTimes=[],workerTimes=[],gpuWaitTimes=[];let observer;
 try{observer=new PerformanceObserver(l=>longs.push(...l.getEntries().map(e=>({start:e.startTime,duration:e.duration}))));observer.observe({type:'longtask',buffered:true});}catch{}
 const onMove=e=>{if(phase==='run'){pointer.style.transform=`translate(${e.clientX}px,${e.clientY}px)`;inputDelay.push(Math.max(0,clock()-e.timeStamp));}};window.addEventListener('pointermove',onMove);
 function monitor(ms){if(!running)return;if(last)(phase==='setup'?setupGaps:runGaps).push(ms-last);last=ms;requestAnimationFrame(monitor);}requestAnimationFrame(monitor);await waitFrame();await waitFrame();
 let renderer,graph,records,worker,gl,pendingFence=null,completed=0,inFlight=false,applied=0,attempted=0,dropped=0,pixels=0,workerError=null;const initStart=clock();
 if(!useWorker){
  ({graph,records,registry:result}=prepareGraph(sources,'CANVAS'));renderer=createGpuSceneBackend(output,result,()=>{workerError='main GL lost';},{sharpGpu:true,allowSoftwareGpu:true});if(!renderer)throw Error('No main backend');await prime(renderer,waitFrame);gl=output.getContext('webgl2');
 }else{
  const off=output.transferControlToOffscreen(),images=await Promise.all(sources.map(s=>createImageBitmap(s.element,transferOptions)));worker=new Worker('/tools/probe_worker_batch.js',{type:'module'});const ready=new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);worker.onerror=e=>reject(Error(e.message));});
  const descriptions=sources.map(({element,g,...s},i)=>({...s,bitmap:images[i]}));worker.postMessage({type:'init',canvas:off,sources:descriptions,useFence},[off,...images]);const initialized=await ready;if(!initialized.ready)throw Error('Worker did not initialize');
  worker.onmessage=e=>{const msg=e.data;if(msg.error){workerError=msg.error;inFlight=false;return;}if(msg.frame){applied++;pixels+=msg.pixels;workerTimes.push(msg.submitMs);if(msg.gpuWaitMs!==undefined)gpuWaitTimes.push(msg.gpuWaitMs);completed++;inFlight=false;}};
 }
 const setupMs=clock()-initStart,runStart=clock();phase='run';last=0;
 function updateSources(frame){for(const [i,s] of activeSources.entries()){const [x,y,w,h]=s.regions[0];s.g.fillStyle=`hsl(${(frame*11+i*19)%360} 65% 45%)`;s.g.fillRect(x+1,y+1,Math.min(8,w-1),Math.min(8,h-1));}}
 await new Promise(resolve=>{function tick(){if(workerError||clock()-runStart>=duration){resolve();return;}attempted++;updateSources(attempted);
  if(!useWorker){if(useFence&&pendingFence){if(!checkFence(gl,pendingFence.fence)){dropped++;requestAnimationFrame(tick);return;}gl.deleteSync(pendingFence.fence);gpuWaitTimes.push(clock()-pendingFence.at);completed++;pendingFence=null;}const start=clock();for(const r of records.slice(1)){r.revision++;graph.textureChanged(r,r.regions);}const r=renderer.render();if(useFence)pendingFence={fence:issueFence(gl),at:clock()};else completed++;applied++;pixels+=r.uploadPixels;syncTimes.push(clock()-start);}
  else if(!inFlight){inFlight=true;const start=clock();const frame=attempted;Promise.all(activeSources.map(async s=>({id:s.id,patches:await Promise.all(s.regions.map(async rect=>({rect,source:await createImageBitmap(s.element,...rect,transferOptions)})))}))).then(updates=>{snapshotTimes.push(clock()-start);const list=updates.flatMap(u=>u.patches.map(p=>p.source));worker.postMessage({type:'frame',frame,updates},list);}).catch(e=>{workerError=String(e);inFlight=false;});}
  else dropped++;requestAnimationFrame(tick);}
  requestAnimationFrame(tick);});
 // Count the accepted in-flight work, but distinguish elapsed display window.
 const runElapsed=clock()-runStart;for(let i=0;i<100&&inFlight;i++)await new Promise(r=>setTimeout(r,20));if(pendingFence){await waitFence(gl,pendingFence.fence);gpuWaitTimes.push(clock()-pendingFence.at);completed++;}running=false;observer?.disconnect();window.removeEventListener('pointermove',onMove);renderer?.dispose();worker?.terminate();
 const expectedPixels=activeSources.reduce((n,s)=>n+s.regions.reduce((a,r)=>a+r[2]*r[3],0),0);
 return {mode,setupMs,setupGaps:stats(setupGaps),runElapsed,attempted,applied,completed,dropped,expectedPixels,pixelsPerApplied:applied?pixels/applied:0,callbacks:stats(runGaps),mainSubmit:stats(syncTimes),snapshot:stats(snapshotTimes),workerSubmit:stats(workerTimes),gpuWait:stats(gpuWaitTimes),inputDelay:stats(inputDelay),longTasks:longs.filter(e=>e.start>=started),error:workerError};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){let renderer,records,gl,useFence=false;
 self.onmessage=async e=>{const m=e.data;try{
  if(m.type==='init'){const sources=m.sources.map(({bitmap,...s})=>({...s,element:bitmap}));let registry;({records,registry}=prepareGraph(sources,'BITMAP'));renderer=createGpuSceneBackend(m.canvas,registry,()=>self.postMessage({error:'worker GL lost'}),{sharpGpu:true,allowSoftwareGpu:true});if(!renderer)throw Error('No worker backend');await prime(renderer,()=>new Promise(r=>setTimeout(r,0)));gl=m.canvas.getContext('webgl2');useFence=m.useFence===true;self.postMessage({ready:true});}
  if(m.type==='frame'){const start=clock();let pixels=0;for(const update of m.updates){const r=records.find(r=>r.id===update.id);r.revision++;const result=renderer.publishExternalPatches(r,update.patches);pixels+=result.uploadPixels;for(const p of update.patches)p.source.close();}renderer.render();const submitMs=clock()-start;let gpuWaitMs;if(useFence){const wait=clock(),fence=issueFence(gl);await waitFence(gl,fence);gpuWaitMs=clock()-wait;}self.postMessage({frame:m.frame,pixels,submitMs,gpuWaitMs});}
 }catch(error){self.postMessage({error:String(error?.stack||error)});}};
}

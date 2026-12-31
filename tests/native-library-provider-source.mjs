import fs from 'node:fs';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
const repo=process.cwd(),root=repo+'/labs/world/',BASE='78cb399f973b9b276a76cbe9a8eedb6a003dd97e';
const rawMap=fs.readFileSync(root+'art/frozen-c75/world.json');assert.equal(createHash('sha256').update(rawMap).digest('hex'),'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0');const map=JSON.parse(rawMap);
const pinned=(path,blob)=>{assert.equal(execFileSync('git',['rev-parse',BASE+':'+path],{encoding:'utf8'}).trim(),blob);return execFileSync('git',['show',BASE+':'+path],{encoding:'utf8'});};
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const reference=(filename,source)=>url(source.replace(/from ["'](\.\.?\/[^"']+)["']/g,(_,p)=>'from "'+new URL(p,pathToFileURL(root+filename)).href+'"'));
const oldActor=pinned('labs/world/gpu-atlas-actors.js','4d3ca9a594932c19126b7ef1ff545a1679d42db0');
const oldShapes=pinned('labs/world/gpu-native-shapes.js','6427a82366f8892d589a5e2ba2d9cac066f70de9');
const refmod=await import(reference('gpu-atlas-actors.js',oldActor)),priorShape=await import(reference('gpu-native-shapes.js',oldShapes));
const p=await import(pathToFileURL(root+'gpu-library-provider.js').href),vmod=await import(pathToFileURL(root+'gpu-native-vector-witness.js').href),sc=await import(pathToFileURL(root+'gpu-native-shapes.js').href),st=await import(pathToFileURL(root+'gpu-native-stencil-scopes.js').href),cl=await import(pathToFileURL(root+'native-shelf-clip.js').href),a=await import(pathToFileURL(root+'gpu-simple-atlas.js').href),monitor=await import(pathToFileURL(root+'native-monitor-provider.js').href);
const shape=fs.readFileSync(root+'gpu-native-shapes.js','utf8');
const defaultFragment=s=>s.slice(s.indexOf('const FRAG='),s.indexOf('export function colorPremultiplied'));
assert.equal(defaultFragment(shape),defaultFragment(oldShapes),'default GPU shader bytes changed');let monitorChecks=0;for(const t of [0,.3,1.1,3.4,7.2]){const shapes=monitor.monitorTargetCommands(t).filter(c=>c.kind==='shape');const n=shapes.length*sc.SHAPE_STRIDE,b1=new Float32Array(n),b2=new Float32Array(n),e1=new Float32Array(sc.MAX_CLIP_EDGES*4),e2=new Float32Array(sc.MAX_CLIP_EDGES*4);const p=[1,1,0,0];assert.equal(priorShape.compileShapeCommands(shapes,p,b1,e1,{allowLinear:true}),sc.compileShapeCommands(shapes,p,b2,e2,{allowLinear:true}));assert.deepEqual(b1,b2);assert.deepEqual(e1,e2);monitorChecks+=shapes.length;}
const hit=(d,x,y)=>st.compoundContains({paths:[{op:'intersect',rule:'nonzero',segments:cl.parseNativeClipPath(d)}]},[x,y]);
const sys=p.createGpuLibrarySystem(map,{pathHit:hit}),ref=refmod.createAtlasActorSystem(map,{capabilities:['bounded-actor','shelf-foreground-mask',...vmod.NATIVE_VECTOR_OPS],makeRecorder:vmod.createNativeVectorRecorder,Path:vmod.NativePath,pathHit:hit});
const require=createRequire(import.meta.url);const canvas=require('@napi-rs/canvas');assert.equal(require('@napi-rs/canvas/package.json').version,'0.1.100');
const ctx=canvas.createCanvas(200,200).getContext('2d');
const pathSamples=[
 ['observatory-library','M673 246.3L731.5 233.7V339.1L679 353.8L673 352Z',[673,232,60,125]],
 ['library-east','M674.2 248L730.5 234V339.4L679 353.7L674.2 352.3Z',[673,232,60,125]],
 ['open-journal','M109 266L115 263 115 258 137 252Q142 251 147 257Q148 252 153 252L170 248 175 249 199 269 203 277 204 281 169 290 141 297 138 295Z',[94,217,120,130]]
];let hitSamples=0;
for(const [id,svg,[x,y,w,h]] of pathSamples){const path=new canvas.Path2D(svg);for(let py=y+.371;py<y+h;py+=1.17)for(let px=x+.423;px<x+w;px+=1.39){assert.equal(hit(svg,px,py),ctx.isPointInPath(path,px,py),'source hit parity '+id);hitSamples++;}}
let sampleLinear=null;let counts={},max={},active=0,rest=0,compiled=0,geometryPass=0,clips=0,stops=new Set,sourceDraws=0;
for(let i=0;i<120;i++){
 const t=i*.075,still=i>=85&&i<95;
 for(const s of [sys,ref]){
  if([2,12,40,85,96].includes(i))s.action(i%2?'library-east':'observatory-library',t,still);
  if([3,34,79,86,97].includes(i))s.action('open-journal',t,still);
  s.pointer(i>=55&&i<65?554:-1,i>=55&&i<65?244:-1);
 }
 const f=sys.advance(i,t,1700000000000+i*75,still),r=ref.advance(i,t,1700000000000+i*75,still);
 assert.deepEqual(f.shelfState,r.shelfState);
 for(const b of f.batches){
  const original=r.batches.find(z=>z.id===b.id);
  assert.equal(b.index,original.index);assert.equal(b.band,original.band);assert.deepEqual(b.stateEvents,original.stateEvents);
  const output=sys.providers[b.id].emit({library:f});const cmd=output.commands??output;
  assert.equal(cmd.length,b.commands.length);max[b.id]=Math.max(max[b.id]??0,cmd.length);
  if(!cmd.length){assert.equal(b.id,'open-journal');assert(b.inactive);continue}
  if(original.clipRect)active++;else rest++;
  assert.equal(b.authoredDraws,original.commands.length);sourceDraws+=b.authoredDraws;
  let d=0;for(const c of cmd){if(c.kind==='clip-push'){st.packCompoundClip(c.scope);clips++;d++}else if(c.kind==='clip-pop')d--;else{counts[c.shape??'sprite']=(counts[c.shape??'sprite']??0)+1;assert(d>=1);if(c.shape==='linear'){stops.add(c.gradient.stops.length);if(c.gradient.stops.length===3)sampleLinear=c}}assert(d>=0&&d<=6)}assert.equal(d,0);
  const origShapes=cmd.filter(c=>c.kind==='shape'&&c.shape!=='native-analytic'),analytic=cmd.filter(c=>c.shape==='native-analytic');
  for(const proj of [[1,1,0,0],[.514857,.514857,20,100],[1.5,1.5,0,0]]){
   const arr=new Float32Array(Math.max(1,origShapes.length)*sc.SHAPE_STRIDE),edges=new Float32Array(sc.MAX_CLIP_EDGES*4);
   sc.compileShapeCommands(origShapes,proj,arr,edges,{allowLinear:true});assert(arr.every(Number.isFinite));
   const arr2=new Float32Array(Math.max(1,analytic.length)*a.ANALYTIC_STRIDE);a.compileAnalyticCommands(analytic,proj,arr2);assert(arr2.every(Number.isFinite));compiled++;
  }
  geometryPass++;
 }
}
assert(stops.has(2)&&stops.has(3)&&sampleLinear);const buf=new Float32Array(sc.SHAPE_STRIDE),edges=new Float32Array(sc.MAX_CLIP_EDGES*4);assert.throws(()=>sc.compileShapeCommands([sampleLinear],[1,1,0,0],buf,edges),/Unsupported shape/);sc.compileShapeCommands([sampleLinear],[1,1,0,0],buf,edges,{allowLinear:true});assert.equal(buf[15],.5);assert.throws(()=>sc.compileShapeCommands([{...sampleLinear,gradient:{...sampleLinear.gradient,stops:[[0,'#000000'],[1,'#111111'],[1,'#222222']]}}],[1,1,0,0],buf,edges,{allowLinear:true}),/Unsupported native linear gradient/);assert(clips>100&&active>100&&rest>0);
assert.throws(()=>p.createGpuLibrarySystem(map,{pathHit:hit,capabilities:['sprite']}),/Missing native library capability/);
const f=ref.advance(500,9.02,1700000010000,false),batch=f.batches.find(x=>x.id==='observatory-library');
assert.throws(()=>p.lowerLibraryBatch({...batch,stateEvents:[['call','clip',{nativePath:'M0 0C1 2 3 4 5 6Z',ops:[]}],...batch.stateEvents]},map.boxes[batch.id]),/Unsupported|Source/);
console.log(JSON.stringify({frames:120,geometryPass,compiled,sourceDraws,counts,max,clips,active,rest,gradientStops:[...stops],hitSamples,monitorChecks,defaultShaderBytesEqual:true}));

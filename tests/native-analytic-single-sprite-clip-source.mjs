// Source-only gate: original library state, full ordered IR, identical
// sprite ABI, literal winding operands, and exact parent stencil semantics.
// No browser, no GPU timings, no physical raster or release claim.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createGpuLibrarySystem} from "../labs/world/gpu-library-provider.js";
import {singleSpriteClip} from "../labs/world/gpu-native-single-sprite-clip.js";
import {drawScopedCommands,validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
import {packCompoundClip,STENCIL_CLIP_FRAGMENT,createNativeStencilScopes} from "../labs/world/gpu-native-stencil-scopes.js";
import {createSceneProgram,createAnalyticClipSceneProgram,SCENE_ANALYTIC_CLIP_FRAGMENT} from "../src/engine/render/scene-v2/gpu-backend.js";
import {NATIVE_LINE_WIND_GLSL,NATIVE_WORLD_POINT_GLSL} from "../src/engine/render/scene-v2/native-line-membership.js";

const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json"));
const row=manifest.files.find(r=>r.destination==="test/world.json");
assert(row);const raw=fs.readFileSync(row.source);assert.equal(crypto.createHash("sha256").update(raw).digest("hex"),row.sha256);
const map=JSON.parse(raw),sys=createGpuLibrarySystem(map,{pathHit:()=>false,onlySelectedControllers:true});
const compile=(fn)=>{const sources=[];let shader=0;const gl={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,
 createShader:()=>++shader,shaderSource:(id,src)=>sources.push(src),compileShader(){},getShaderParameter:()=>true,
 createProgram:()=>1,attachShader(){},linkProgram(){},deleteShader(){},getProgramParameter:()=>true,deleteProgram(){}};
 fn(gl);return sources;};
const stock=compile(createSceneProgram),analytic=compile(createAnalyticClipSceneProgram);
assert.equal(stock[0],analytic[0]);assert.equal(analytic[1],SCENE_ANALYTIC_CLIP_FRAGMENT);
for(const literal of [NATIVE_LINE_WIND_GLSL,NATIVE_WORLD_POINT_GLSL]){
 assert(STENCIL_CLIP_FRAGMENT.includes(literal));assert(SCENE_ANALYTIC_CLIP_FRAGMENT.includes(literal));
}
const back=analytic[1].replace("precision highp float;\nprecision highp int;\nuniform int uClipEnabled;\nuniform vec2 uSize;\nuniform vec4 uProj;\nuniform vec4 uClipEdges[4];","precision highp float;")
 .replace(/void main\(\)\{\n if\(uClipEnabled!=0\)\{[\s\S]*?  if\(wind==0\)discard;\n \}\n/,"void main(){");
assert.equal(back,stock[1],"Original sample/clamp/parent shader bytes preserved");
const f=Math.fround;
function wind(edges,point){let w=0;for(let i=0;i<16;i+=4){const [a,b,c,d]=edges.subarray(i,i+4),[x,y]=point;
 const side=f(f(f(c-a)*f(y-b))-f(f(d-b)*f(x-a)));
 if(b<=y){if(d>y&&side>0)w++;}else if(d<=y&&side<0)w--;
}return w!==0;}
function predicate(edges,projection,screen){const [sx,sy,ox,oy]=projection.map(f);
 return wind(edges,[f(f(screen[0]-ox)/sx),f(f(screen[1]-oy)/sy)]);}
const serialScope=s=>{const p=packCompoundClip(s);return p.edgeCount===4&&p.pathCount===1&&p.rect===null&&p.paths[2]===0&&p.paths[3]===0&&Array.from(p.curves.subarray(0,16)).every(v=>v===0)?
 ["quad",...p.edges.subarray(0,16)]:["scope",s];};
const gl={SCISSOR_TEST:1,viewport(){},enable(){},disable(){},scissor(){}};
const views=[[.8714285714285714,.8714285714285714,14.4,70.6],[1,1,0,0],[.33,.4,3.25,4.75],[1.83,1.47,12.2,18.1]];
function simulate(commands,projection,fold){
 let stack=[],leaves=[],marks=0,clears=0,pops=0,folded=0;
 const scopes={get depth(){return stack.length;},begin(){assert.equal(stack.length,0);clears++;},
 push(s){marks++;clears++;stack.push(serialScope(s));return 1;},
 pop(){assert(stack.length);pops++;stack.pop();},
 end(){assert.equal(stack.length,0);}};
 const emit=(c,extra=[])=>leaves.push([c,[...stack,...extra]]);
 const result=drawScopedCommands(commands,{gl,scopes,width:2048,height:2048,projection,rect:[0,0,2048,2048],
  boundedLibraryStencilMarks:true,drawFlat:batch=>{for(const c of batch)emit(c);return batch.length;},
  drawAnalyticSprite:fold?(sprite,edges)=>{assert(stack.length>0);folded++;emit(sprite,[["quad",...edges]]);return 1;}:null});
 assert.equal(stack.length,0);return {leaves,marks,clears,pops,folded,result};
}
function realStencilWitness(commands,fold){
 let serial=0,scissor=null,mask=0,stencil=null,clear=[],marks=[],leaves=[],folds=0,constants=new Map();
 const width=1200,height=800,dirty=[0,0,width,height],projection=views[0];
 const g=new Proxy({getParameter:()=>8,createProgram:()=>({}),createShader:()=>({}),createVertexArray:()=>({}),getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:()=>({}),
  scissor:(x,y,w,h)=>{scissor=[x,height-y-h,x+w,height-y];},stencilMask:v=>{mask=v;},stencilFunc:(fn,ref,m)=>{stencil=[fn,ref,m];},clear:()=>clear.push({mask,rect:scissor.slice()}),drawArrays:()=>marks.push(scissor.slice())},
  {get:(o,k)=>k in o?o[k]:typeof k==="string"&&k===k.toUpperCase()?(constants.has(k)?constants.get(k):(constants.set(k,++serial),serial)):()=>{}});
 const scopes=createNativeStencilScopes(g);
 const emit=c=>{assert.deepEqual(scissor,dirty);assert.equal(mask,0);leaves.push(c);};
 const report=drawScopedCommands(commands,{gl:g,scopes,width,height,projection,rect:dirty,boundedLibraryStencilMarks:true,
   drawFlat:batch=>{for(const c of batch)emit(c);return batch.length;},
   drawAnalyticSprite:fold?(c,edges)=>{assert(scopes.depth>0);assert.deepEqual(stencil,[g.EQUAL,(1<<scopes.depth)-1,(1<<scopes.depth)-1]);assert.equal(edges.length,16);folds++;emit(c);return 1;}:null});
 assert.equal(scopes.depth,0);scopes.dispose();return {clear,marks,leaves,folds,report};
}
let saved=null,revision=0,total=0,fallbacks=0,frames=0,reducedFrames=0,cohorts=new Set();
function frame(t,point=null,reduced=false){
 if(point)sys.pointer(...point);else sys.pointer(-100,-100);
 const result=sys.advance(++revision,t,0,reduced);assert(result.complete);
 const commands=result.batches.flatMap(b=>b.commands);validateScopedCommands(commands);
 const before=JSON.stringify(commands);
 let depth=0,admitted=0;const positions=[];
 for(let i=0;i<commands.length;i++){
  const c=commands[i];if(c.kind==="clip-push"){
   const m=singleSpriteClip(commands,i,depth);
   if(m){
    admitted++;positions.push(i);const original=packCompoundClip(c.scope).edges.subarray(0,16);assert.deepEqual(m.edges,original);
    assert.equal(m.sprite,commands[i+1]);assert.equal(m.sprite.parentLocal,commands[i+1].parentLocal);
    for(const projection of views){
     const pts=m.edges;
     for(let j=0;j<16;j+=4){const [x,y]=pts.subarray(j,j+2),px=x*projection[0]+projection[2],py=y*projection[1]+projection[3];
      for(const xx of [-.5,0,.5])for(const yy of [-.5,0,.5]){
       const p=[Math.floor(px)+.5+xx,Math.floor(py)+.5+yy];
       assert.equal(predicate(original,projection,p),predicate(m.edges,projection,p));
      }
     }
    }
   }else fallbacks++;
   depth++;
  }else if(c.kind==="clip-pop")depth--;
 }
 for(const projection of views){
  const a=simulate(commands,projection,false),b=simulate(commands,projection,true);
  assert.deepEqual(b.leaves,a.leaves,"All original leaves and effective clip stack unchanged");
  assert.equal(b.folded,admitted);assert.equal(b.marks,a.marks-admitted);assert.equal(b.clears,a.clears-admitted);assert.equal(b.pops,a.pops-admitted);
  assert.equal(b.result.stencilCalls,a.result.stencilCalls-admitted);
 }
 if(positions.length){
  saved??=commands;
  const i=positions[0],bad=structuredClone(commands),p=bad[i+1];p.key="journalAtlas";assert.equal(singleSpriteClip(bad,i,2),null);
  assert.equal(singleSpriteClip(commands,i,0),null);assert.equal(singleSpriteClip(commands,i,6),null);
  const rect=structuredClone(commands);rect[i].scope.rect=[0,0,1,1];assert.equal(singleSpriteClip(rect,i,2),null);
  const altered=structuredClone(commands);altered[i+1].nativeArgs[0]++;assert.equal(singleSpriteClip(altered,i,2),null);
  const extra=commands.slice();extra.splice(i+2,0,commands[i+1]);assert.equal(singleSpriteClip(extra,i,2),null);
 }
 assert.equal(JSON.stringify(commands),before,"Authoritative IR unchanged");
 total+=admitted;frames++;if(reduced){reducedFrames++;assert.equal(admitted,0);}
 return admitted;
}
assert.equal(frame(0),0);cohorts.add("rest");
const center=id=>{const [x,y,w,h]=map.boxes[id];return [x+w*.42,y+h*.41];};
assert(frame(.1,center("library-east"))>0);cohorts.add("east-hover");
for(let i=0;i<18;i++)frame(.12+i*.035,center(i%2?"library-east":"observatory-library"));cohorts.add("hover-decay");
sys.action("observatory-library",1);
for(let i=0;i<37;i++)frame(1+i*.02);cohorts.add("tip");
sys.action("library-east",1.75);
for(let i=0;i<38;i++)frame(1.75+i*.03,center("library-east"));cohorts.add("reverse");
sys.action("library-east",3);
for(let i=0;i<25;i++)frame(3+i*.055);cohorts.add("tip-settle");
sys.action("open-journal",4.5);
for(let i=0;i<10;i++)frame(4.5+i*.055,center("library-east"));cohorts.add("journal-overlap");
frame(5.1,null,true);frame(5.2,center("library-east"),true);cohorts.add("reduced");
assert(saved);const old=realStencilWitness(saved,false),next=realStencilWitness(saved,true);
assert.deepEqual(next.leaves,old.leaves);assert(next.folds>0);assert.equal(next.clear.length,old.clear.length-next.folds);
assert.equal(next.marks.length,old.marks.length-next.folds);assert.equal(next.report.stencilCalls,old.report.stencilCalls-next.folds);
assert(old.clear.every(x=>JSON.stringify(x.rect)===JSON.stringify([0,0,1200,800]))&&next.clear.every(x=>JSON.stringify(x.rect)===JSON.stringify([0,0,1200,800])),"All surviving clears retain full dirty rect");
assert(total>300&&fallbacks>0&&reducedFrames===2&&cohorts.size===8,{total,fallbacks,reducedFrames,cohorts:[...cohorts]});
console.log(JSON.stringify({frames,totalAdmittedLeafCuts:total,fallbackScopes:fallbacks,views:views.length,cohorts:[...cohorts],sourceOnly:true,physicalDeviceVerified:false,releaseGatePass:false}));

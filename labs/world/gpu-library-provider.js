// Original source-scoped native shelf/journal bridge. No CPU canvas, texture
// upload, invented path geometry or flattening of nested clip scopes.
import {createAtlasActorSystem,ATLAS_SIZES,SHELF_HIT_PATHS} from './gpu-atlas-actors.js';
import {createNativeVectorRecorder,NativePath,NATIVE_VECTOR_OPS} from './gpu-native-vector-witness.js';
import {createAtlasShapeGpuProgram,loweredVector} from './gpu-simple-atlas.js';
import {parseNativeClipPath,shelfForegroundClip} from './native-shelf-clip.js';
import {packCompoundClip} from './gpu-native-stencil-scopes.js';
import {validateScopedCommands} from './gpu-scoped-command-pass.js';
import {rectQuad} from './gpu-command-stream.js';
export const LIBRARY_IDS=Object.freeze(['observatory-library','library-east','open-journal']);
export const LIBRARY_TEXTURE_SIZES=Object.freeze(Object.fromEntries(['shelfAtlas','shelfSource','journalAtlas'].map(id=>[id,ATLAS_SIZES[id]])));
export const LIBRARY_REQUIRES=Object.freeze(['sprite','sprite-parent-clip','shape','native-analytic-atlas-shape','native-linear-gradient','native-linear-gradient-3-stop','native-ordered-compound-stencil']);
// The ordered main stencil pipeline owns each original save/clip/restore.
// Do not insert a per-sprite clip or cache target without separate parity.
const ID=[1,0,0,1,0,0],eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const require=(ok,msg)=>{if(!ok)throw Error(msg)};
const mul=([A,B,C,D,E,F],[a,b,c,d,e,f])=>[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];
const xy=([a,b,c,d,e,f],[x,y])=>[a*x+c*y+e,b*x+d*y+f];
const mapSegments=(loops,m)=>loops.map(loop=>loop.map(s=>({kind:s.kind,from:xy(m,s.from),...(s.control?{control:xy(m,s.control)}:{}),to:xy(m,s.to)})));
const OUTER='M-1000 -1000H2000V2000H-1000Z ';
function compoundSourcePath(svg,m,rule='nonzero'){
 require(typeof svg==='string'&&svg&&finite(m)&&m.length===6&&['nonzero','evenodd'].includes(rule),'Unsupported native source path');
 return {op:'intersect',rule,segments:mapSegments(parseNativeClipPath(svg),m)};
}
function outerScope(batch,box){
 const scope={...batch.clipRect?{rect:batch.clipRect.slice()}:{}};
 if(batch.foregroundExclusions){
  scope.paths=batch.foregroundExclusions.map(({path,source,box:b,rule})=>{
   require(rule==='evenodd-outside'&&eq(b,[542,240,97,106])&&eq(source,[94,217,120,130]),'Changed authored foreground geometry');
   const [x,y,w,h]=b,[a,v,c,d]=source;
   return compoundSourcePath(OUTER+path,[w/c,0,0,h/d,x-a*w/c,y-v*h/d],'evenodd');
  });
  require(eq(scope.paths,shelfForegroundClip().paths),'Original source foreground clip parity');
 }
 require(scope.rect||scope.paths,'Missing original actor scope');packCompoundClip(scope);return scope;
}
function polygonFromSvg(path){
 const loops=parseNativeClipPath(path.svg);require(loops.length===1&&loops[0].every(s=>s.kind==='line')&&loops[0].length<=8,'Unsupported filled SVG curve/multiple path');
 return {...path,svg:'',ops:[...loops[0].map((s,i)=>[i?'lineTo':'moveTo',...s.from]),['closePath']]};
}
function linear(c){
 const g=c.paint,op=c.path.ops;
 require(c.op==='fillRect'&&c.path.svg===undefined&&op.length===1&&op[0][0]==='rect'&&finite(op[0].slice(1))&&eq(g.createdMatrix,c.matrix),'Unsupported native linear source transform');
 const rect=op[0].slice(1),[x,y,w,h]=rect;
 require(w>0&&h>0&&g.coords.length===4&&finite(g.coords)&&[2,3].includes(g.stops.length),'Unsupported linear bounds/stops');
 const quad=[];for(let i=0,q=rectQuad([x-1,y-1,w+2,h+2]);i<8;i+=2)quad.push(...xy(c.matrix,q.slice(i,i+2)));
 return {kind:'shape',shape:'linear',rect,radius:0,matrix:c.matrix.slice(),quad,color:null,stroke:0,alpha:c.alpha,gradient:{start:g.coords.slice(0,2),end:g.coords.slice(2),stops:g.stops.map(v=>v.slice())},clip:null};
}
function lower(c,box,clipStack,m){
 const srcClips=c.kind==='nativeVector'?c.clips:c.nativeClips;
 require(eq(srcClips,clipStack),'Source clip stack lost at draw');
 if(c.kind==='nativeVector'){
  require(eq(c.matrix,m),'Source vector transform changed');
  if(c.op==='fillRect'&&c.paint?.kind==='linear')return linear(c);
  const p=c.path.svg?polygonFromSvg(c.path):c.path;
  const [x,y,w,h]=box;return loweredVector({...c,path:p,clips:[]},[x,y,x+w,y+h]);
 }
 require((!c.kind||c.kind==='sprite')&&eq(c.nativeAffine,m)&&c.parentLocal===null,'Unsupported source sprite');
 // Scope preserves exact nested clip order; hard parent rect as shader
 // support for sprites. Rested shelf has same full destination bounds.
 const [x,y,w,h]=box;
 return {...c,parentLocal:c.quad.map((v,i)=>i%2?(v-y)/h:(v-x)/w)};
}
// Compile stateEvents rather than reconstructing clip independently for each
// primitive: row clip encloses the background and all book draws; cut clip is
// pushed once for the copied source region, then restored at its source boundary.
export function lowerLibraryBatch(batch,box){
 require(LIBRARY_IDS.includes(batch.id)&&box.length===4&&finite(box)&&box[2]>0&&box[3]>0,'Invalid library slot');
 if(batch.status==='idle'&&batch.id==='open-journal')return {...batch,commands:[],inactive:'native-authored-idle'};
 require(batch.status==='recorded'&&Array.isArray(batch.stateEvents)&&Array.isArray(batch.commands),'Unported library source');
 const out=[{kind:'clip-push',scope:outerScope(batch,box)}],stack=[],clips=[];
 let m=ID.slice(),drawIndex=0;
 for(const e of batch.stateEvents){
  if(e[0]!=='call')continue;
  const [,name,...p]=e;
  if(name==='save')stack.push({m:m.slice(),depth:clips.length});
  else if(name==='restore'){
   const s=stack.pop();require(s,'Unbalanced original source restore');
   while(clips.length>s.depth){out.push({kind:'clip-pop'});clips.pop();}
   m=s.m;
  }else if(name==='translate')m=mul(m,[1,0,0,1,...p]);
  else if(name==='scale')m=mul(m,[p[0],0,0,p[1],0,0]);
  else if(name==='rotate'){const a=p[0];m=mul(m,[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);}
  else if(name==='transform')m=mul(m,p);
  else if(name==='clip'){
   const [path,rule='nonzero']=p;
   require(path?.nativePath&&Array.isArray(path.ops)&&path.ops.length===0,'Unsupported original dynamic clip');
   const native={matrix:m.slice(),svg:path.nativePath,ops:[],rule};
   const scope={paths:[compoundSourcePath(native.svg,m,rule)]};packCompoundClip(scope);
   clips.push(native);out.push({kind:'clip-push',scope});
  }else if(['drawImage','fillRect','fill','stroke'].includes(name)){
   const c=batch.commands[drawIndex++];require(c,'Missing ordered source draw');
   require(name==='drawImage'?c.kind!=='nativeVector':c.op===name,'Source draw order changed');
   const cmd=lower(c,box,clips,m);if(cmd)out.push(cmd);
  }else if(!['beginPath','moveTo','lineTo','closePath','rect','ellipse','arc','roundRect'].includes(name))throw Error('Unsupported original author event '+name);
 }
 require(stack.length===0&&clips.length===0&&drawIndex===batch.commands.length,'Incomplete ordered source clip replay');
 out.push({kind:'clip-pop'});validateScopedCommands(out);
 return {...batch,commands:out,authoredDraws:drawIndex,lowered:true};
}
export function createLibraryShapeGpuProgram(gl,n,{allowExhaust=false}={}){return createAtlasShapeGpuProgram(gl,n,{allowLinear:true,allowExhaust});}
export function createGpuLibrarySystem(map,{pathHit,capabilities=LIBRARY_REQUIRES,onlySelectedControllers=false,deferLibraryPaint=false}={}){
 // Source-path hit intersection must come from actual analytic path hit
 // evaluator in host; never use bounding boxes. Atlas actor hit also probes
 // other actors if masks supplied; the outer caller must own priority.
 require(typeof pathHit==='function','Exact source library hit evaluator required');
 for(const c of LIBRARY_REQUIRES)require(capabilities.includes(c),'Missing native library capability '+c);
 const sys=createAtlasActorSystem(map,{actorIds:LIBRARY_IDS,onlySelectedControllers,deferLibraryPaint,capabilities:['bounded-actor','shelf-foreground-mask',...NATIVE_VECTOR_OPS],makeRecorder:createNativeVectorRecorder,Path:NativePath,pathHit});
 let frame=null;
 const providers=Object.fromEntries(LIBRARY_IDS.map(id=>{// Bound counts: 23 books × at most eight commands + 9 bay + 6 row lights + 2 outer scope = 201; journal ≤14.
 const limit=id==='open-journal'?16:208;return [id,{requires:LIBRARY_REQUIRES,maxCommands:limit,emit(state){
  require(state.library===frame,'Advance native library once per shared frame');
  const p=frame.batches.find(x=>x.id===id);require(p&&p.lowered||p?.inactive,'Unavailable native library batch '+id);
  require(p.commands.length<=limit,'Native library command capacity '+id);
  return p.commands.length?p.commands:{commands:[],inactive:p.inactive};
 }}];}));
 function lowerFrame(f){const batches=f.batches.map(b=>lowerLibraryBatch(b,map.boxes[b.id]));require(eq(batches.map(b=>b.id),LIBRARY_IDS),'Original library painter order');return frame={...f,batches,complete:true};}
 return {...sys,providers,advance(...args){return lowerFrame(sys.advance(...args));},...(deferLibraryPaint?{recordCurrent(){return lowerFrame(sys.recordCurrent());}}:{})};
}

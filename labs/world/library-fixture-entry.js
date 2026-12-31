// Actual original c75 shelves/journal diagnostic; loopback isolation, no release or performance claim.
import {createGpuLibrarySystem,createLibraryShapeGpuProgram,LIBRARY_IDS,LIBRARY_TEXTURE_SIZES} from './gpu-library-provider.js';
import {createOrderedGpuBackend} from './gpu-packed-backend.js';
import {assertPhysicalGl} from './pixi-native-renderer-shapes.js';
import {registerLibrary} from '../../src/rooms/library/library.js';
import {paintRadialHalo} from '../../src/engine/render/radial-light.js';
import {paintInBox} from './painter-slots.js';
import {worldPaintHelpers} from './paint-helpers.js';
import {shelfCell,SHELF_IDS,SHELF_SOURCE} from './shelf-atlas.js';
import {journalCell,journalActive} from './journal-atlas.js';
import {SHELF_HIT_PATHS} from './gpu-atlas-actors.js';
import {parseNativeClipPath} from './native-shelf-clip.js';
import {compoundContains} from './gpu-native-stencil-scopes.js';
import {rectQuad} from './gpu-command-stream.js';
const q=new URLSearchParams(location.search);
if(q.get('fixture')!=='1'||!['127.0.0.1','localhost','[::1]'].includes(location.hostname)||location.protocol!=='http:')throw Error('Loopback-only library fixture');
const correctnessOnly=q.get('correctnessOnly')==='1',raw=document.querySelector('#raw'),oracle=document.querySelector('#oracle'),status=document.querySelector('#status');
const crop=[542,200,650,350],scale=1.5,width=162,height=225,projection=[scale,scale,-crop[0]*scale,-crop[1]*scale];
const MAP_SHA='2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0';
const ART={
 sky:['../assets/layered/sky.webp',1344,756,'89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458'],
 'base-0':['base-0.webp',1990,276,'175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1'],
 'base-consolidated-0':['base-consolidated-0.webp',1997,1240,'9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3'],
 'house-consolidated-1':['house-consolidated-1.webp',1156,817,'1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1'],
 'house-3':['house-3.webp',956,650,'86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7'],
 shelfAtlas:['shelf-atlas.png',328,204,'0ddfee84fc85c3e68adcf3e04d522fb9e274cdfa22c133b2b32a8f042fa56315'],
 shelfSource:['shelf-source.png',66,131,'d2fcec1facaa871358e3d1eead66e55e94525cd9f16ea283367f5ee642f16a05'],
 journalAtlas:['journal-atlas.png',510,1044,'92815c3c0bee4858ff436d566fce7c1a142588fd9511a1f33d0aaf6d1feb0253']
};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function require(ok,msg){if(!ok)throw Error(msg)}
async function hash(b){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function bytes(path,sha){const u=new URL(path,location.href);require(u.origin===location.origin,'foreign asset');const r=await fetch(u,{cache:'no-store'});require(r.ok,'load '+path);const b=await r.arrayBuffer();require(await hash(b)===sha,'immutable source '+path);return b;}
async function image([p,w,h,sha]){const u=URL.createObjectURL(new Blob([await bytes(p,sha)],{type:p.endsWith('.png')?'image/png':'image/webp'})),im=new Image();try{im.src=u;await im.decode();require(im.naturalWidth===w&&im.naturalHeight===h,'dimensions '+p);return im;}finally{URL.revokeObjectURL(u);}}
function encode(b){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
function readRaw(gl){const b=new Uint8Array(width*height*4),top=new Uint8Array(b.length),row=width*4;gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,b);require(gl.getError()===gl.NO_ERROR,'readPixels');for(let y=0;y<height;y++)top.set(b.subarray((height-1-y)*row,(height-y)*row),y*row);return top;}
async function start(){
 raw.width=oracle.width=width;raw.height=oracle.height=height;
 const gl=raw.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
 let witness;try{witness={...assertPhysicalGl(gl),physicalCandidate:true};}catch(e){require(correctnessOnly&&gl,'Hardware gate '+e);const ext=gl.getExtension('WEBGL_debug_renderer_info');witness={physicalCandidate:false,reason:String(e),renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),version:gl.getParameter(gl.VERSION)};}
 const map=JSON.parse(new TextDecoder().decode(await bytes('world.json',MAP_SHA)));
 const images=Object.fromEntries(await Promise.all(Object.entries(ART).map(async([k,v])=>[k,await image(v)])));
 const sizes=Object.fromEntries(Object.entries(ART).map(([k,v])=>[k,v.slice(1,3)]));
 require(Object.entries(LIBRARY_TEXTURE_SIZES).every(([k,v])=>eq(sizes[k],v)),'library source texture inventory');
 // Fixed independently rendered Canvas raster mode from first frame. Never
 // let repeated readbacks silently change the reference raster path mid-run.
 const g=oracle.getContext('2d',{alpha:false,willReadFrequently:true});
 require(g?.getContextAttributes().willReadFrequently===true,'Fixed Canvas oracle raster mode unavailable');
 const hitCanvas=document.createElement('canvas'),hitCtx=hitCanvas.getContext('2d'),paths=new Map(),hitPaths=new Map();
 const nativeHit=(d,x,y)=>{let p=paths.get(d);if(!p){p={paths:[{op:'intersect',rule:'nonzero',segments:parseNativeClipPath(d)}]};paths.set(d,p);}return compoundContains(p,[x,y]);};
 const originalPathHit=(d,x,y)=>{let p=hitPaths.get(d);if(!p){p=new Path2D(d);hitPaths.set(d,p);}return hitCtx.isPointInPath(p,x,y);};
 let lost=false;const backend=createOrderedGpuBackend(raw,images,sizes,{preflight:()=>({ok:true,gl,witness}),shapeFactory:createLibraryShapeGpuProgram,enableStencilScopes:true,maxCommands:512,onLost:()=>{lost=true;}});
 require(backend.ok,'Native backend '+backend.reason);const sys=createGpuLibrarySystem(map,{pathHit:nativeHit,capabilities:backend.capabilities});
 const initial=backend.snapshot();require(initial.uploads===Object.keys(ART).length&&initial.uploadedPixels===Object.values(sizes).reduce((n,[w,h])=>n+w*h,0),'Immutable source upload count');
 const slots=Object.entries(map.painterBands).flatMap(([band,slots])=>slots.map(s=>({band,id:s.effect}))).map((s,index)=>({...s,index})).filter(s=>LIBRARY_IDS.includes(s.id));
 require(eq(slots.map(s=>[s.id,s.band,s.index]),[['observatory-library','house',24],['library-east','house',25],['open-journal','house',26]]),'Source painter slots');
 // Direct original source registration, exact world.js callback and original
 // two foreground paths; no recorded native command replay in this oracle.
 let t=0,still=false,journalAt=-100,journal=null,revision=0,prev=-1;
 const stage=new EventTarget(),shelves=new Map(),foreground=[],sourcePaths=new Map(),noop=()=>{},reduce={get matches(){return still;}};
 const library=registerLibrary({
  registerSprite:noop,getContext:()=>g,getAccents:noop,getTime:()=>t,stage,motion:{checked:true},reduce,gold:'#ffe58a',cyan:'#a5fbff',bakedGroundLight:noop,contact:noop,
  halo:(...p)=>paintRadialHalo(g,...p),...worldPaintHelpers(g),
  star(x,y,r,c){g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();},
  cut(d){let p=sourcePaths.get(d);if(!p){p=new Path2D(d);sourcePaths.set(d,p);}g.save();g.clip(p);g.drawImage(images.shelfSource,SHELF_SOURCE[0],SHELF_SOURCE[1]);g.restore();},
  journalAtlas:key=>({image:images.journalAtlas,rect:journalCell(key),trim:map.journalCompact.entries[key-1]}),
  registerArt(id,label,box,source,draw){if(SHELF_IDS.includes(id))shelves.set(id,{source,path:SHELF_HIT_PATHS[id],paint:draw.authoredSplit.effect});},
  registerNook(id,label,box,source,path,draw){
   if(id==='lectern'||id==='open-journal'){const [x,y,w,h]=box,[a,b,c,d]=source,p=new Path2D();p.addPath(new Path2D('M-1000 -1000H2000V2000H-1000Z '+path),new DOMMatrix([w/c,0,0,h/d,x-a*w/c,y-b*h/d]));foreground.push(p);}
   if(id==='open-journal')journal={source,path,paint:draw.authoredSplit.effect};
  }
 });
 require(foreground.length===2&&shelves.size===2&&journal,'Original author registration');
 function refHit(x,y){
  for(const [id,s] of [['open-journal',journal],...shelves]){const [l,v,w,h]=map.boxes[id],[a,b,c,d]=s.source;if(originalPathHit(s.path,a+(x-l)*c/w,b+(y-v)*d/h))return id;}
  return null;
 }
 function findPoint(id){const [l,v,w,h]=map.boxes[id];for(let y=v+.37;y<v+h;y+=1.1)for(let x=l+.43;x<l+w;x+=1.1)if(refHit(x,y)===id)return [x,y];throw Error('No source hit '+id);}
 const points=Object.fromEntries(LIBRARY_IDS.map(id=>[id,findPoint(id)]));
 let hitSamples=0;for(const [id,s] of [['open-journal',journal],...shelves]){const [a,b,w,h]=s.source;for(let y=b+.371;y<b+h;y+=1.17)for(let x=a+.423;x<a+w;x+=1.39){require(nativeHit(s.path,x,y)===originalPathHit(s.path,x,y),'Native path hit differs '+id);hitSamples++;}}
 const plateIds=['sky','base-0','base-consolidated-0','house-consolidated-1','house-3'];
 const placed=id=>{if(id==='sky')return [0,0,1344,756];const [n,l,v,r,b]=map.layers.find(s=>s[0]===id);return [l/1.5-28,v/1.5-53,(r-l)/1.5,(b-v)/1.5];};
 const background=plateIds.map(key=>({key,source:[0,0,...sizes[key]],quad:rectQuad(placed(key)),alpha:1,parentLocal:null}));
 function direct(backgroundOnly){
  g.resetTransform();g.globalAlpha=1;g.fillStyle='#101829';g.fillRect(0,0,width,height);g.setTransform(scale,0,0,scale,projection[2],projection[3]);
  for(const id of plateIds)g.drawImage(images[id],...placed(id));
  if(backgroundOnly)return {pixels:g.getImageData(0,0,width,height).data};
  const live=new Set(still?[]:SHELF_IDS.filter(id=>!library.shelfAtRest(id))),journalLive=journalActive(t,t-journalAt,still);
  for(const {id} of slots){const box=map.boxes[id];
   if(shelves.has(id)){const s=shelves.get(id);g.save();for(const p of foreground)g.clip(p,'evenodd');if(live.has(id)){const [a,b,c,d]=s.source;paintInBox(g,box,c,d,()=>{g.translate(-a,-b);g.lineCap=g.lineJoin='round';s.paint(t,Infinity);});}else g.drawImage(images.shelfAtlas,...shelfCell(id,library.shelves.get(id).down),...box);g.restore();}
   else if(id==='open-journal'&&journalLive){const [a,b,c,d]=journal.source;paintInBox(g,box,c,d,()=>{g.translate(-a,-b);journal.paint(t,t-journalAt);});}
  }
  const shelfState=SHELF_IDS.map(id=>({id,down:library.shelves.get(id).down,rows:library.shelves.get(id).rows.map(r=>({angles:r.angles.slice(),lifts:r.lifts.slice()}))}));
  return {pixels:g.getImageData(0,0,width,height).data,live:[...live],journalLive,shelfState};
 }
 window.__libraryFixture=Object.freeze({ready:true,witness:{...witness,correctnessOnly,fixtureOnly:true,physicalPerformanceVerified:false},crop,scale,width,height,initial,slots,points,hitSamples,oracleRaster:g.getContextAttributes().willReadFrequently,
  async draw(time,reduced,actions=[],pointer=[-1,-1],backgroundOnly=false){
   require(!lost&&!document.hidden&&Number.isFinite(time)&&time>prev&&typeof reduced==='boolean'&&pointer.length===2&&pointer.every(Number.isFinite),'Invalid fixture phase');
   t=prev=time;still=reduced;sys.pointer(...pointer);library.setBookPointer(...pointer);
   const inputs=actions.map(id=>{const p=points[id];require(p&&refHit(...p)===id&&sys.hit(...p,1)===id,'Exact library hit '+id);const accepted=sys.action(id,t,still);require(accepted===!still,'Exact authored input acceptance');
    if(!still){if(id==='open-journal')journalAt=t;else for(const s of SHELF_IDS)library.toggleShelf(s,t);}return {id,point:p,accepted};});
   const f=sys.advance(revision,t,1700000000000+Math.round(t*1000),still),ref=direct(backgroundOnly);
   if(!backgroundOnly){require(eq(f.shelfState,ref.shelfState)&&eq([...f.state.liveShelves],ref.live)&&f.state.journalActive===ref.journalLive,'Original library controller/phase divergence');}
   const commands=background.slice(),coverage=[];
   if(!backgroundOnly)for(const s of slots){
    const p=sys.providers[s.id].emit({library:f}),c=p.commands??p;
    let depth=0,maxDepth=0,clips=0,foregroundPaths=0,linear2=0,linear3=0;
    for(const v of c){if(v.kind==='clip-push'){depth++;clips++;maxDepth=Math.max(maxDepth,depth);if(depth===1)foregroundPaths=(v.scope.paths??[]).filter(x=>x.rule==='evenodd').length;}
     else if(v.kind==='clip-pop')depth--;else if(v.shape==='linear'){if(v.gradient.stops.length===2)linear2++;if(v.gradient.stops.length===3)linear3++;}require(depth>=0,'Unbalanced source scope');}
    require(depth===0&&(s.id==='open-journal'||foregroundPaths===2),'Original two shelf foreground evenodd paths missing');
    coverage.push({id:s.id,index:s.index,count:c.length,clips,maxDepth,foregroundPaths,linear2,linear3,inactive:p.inactive??null});commands.push(...c);
   }
   require(backend.draw(commands,projection,[[0,0,width,height]]),'Native draw rejected');
   const gpu=readRaw(gl),stats=backend.snapshot();for(const k of ['uploads','uploadedPixels','allocatedPixels','pages'])require(stats[k]===initial[k],'Initial source texture mutation '+k);
   require(stats.frames===++revision&&stats.lastCommands===commands.length&&stats.lastStrips===1,'Native source submission counter');
   return {time,reduced,backgroundOnly,pointer,inputs,coverage,live:ref.live??[],journalLive:ref.journalLive??false,shelfState:ref.shelfState??null,stats,raw:encode(gpu),oracle:encode(ref.pixels),commandSHA:await hash(new TextEncoder().encode(JSON.stringify(commands)))};
  },
  dispose(){backend.dispose();return backend.snapshot();}
 });
 status.textContent='Three source-authored library slots ready; diagnostic only';
}
start().catch(e=>{window.__libraryError=String(e);status.textContent='HOLD — '+String(e);console.error(e);});

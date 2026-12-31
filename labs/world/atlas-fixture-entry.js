// Five actor correctness-only fixture. Not a whole scene, no timing claims.
import {createSimpleGpuAtlasSystem,createAtlasShapeGpuProgram} from './gpu-simple-atlas.js';
import {createOrderedGpuBackend} from './gpu-packed-backend.js';
import {assertPhysicalGl} from './pixi-native-renderer-shapes.js';
import {paintCitadelAtlas,paintWindmillAtlas} from './exterior-atlas.js';
import {paintScopeAtlas} from './telescope-atlas.js';
import {createOrreryController,paintOrreryAtlas,orreryPlanetHit} from './orrery-atlas.js';
import {paintClockHands} from './wall-clock.js';
import {spriteHit} from './sprite-hit.js';
const q=new URLSearchParams(location.search);
if(q.get('fixture')!=='1'||!['127.0.0.1','localhost','[::1]'].includes(location.hostname)||location.protocol!=='http:')throw Error('Loopback fixture only');
const correctnessOnly=q.get('correctnessOnly')==='1',raw=document.querySelector('#raw'),oracle=document.querySelector('#oracle'),status=document.querySelector('#status');
const crop=[48,-4,1384,320],w=1336,h=324,projection=[1,1,-48,4],order=['sky-city','wall-clock','windmill','orrery','brass-scope'];
const MAP_SHA='2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0';
const ART={
 exteriorAtlas:['exterior-atlas.png',1024,382,'4bdc08aefaf1a698d2ec07b256b069e09fe3bdccef32107f1f6d7aeba2583d45'],
 scopeAtlas:['scope-atlas.png',502,358,'4a81b5defbb49759ca59a23b05204fb05c36b93192e91cc30f8b7010ff1952de'],
 orreryAtlas:['orrery-atlas.png',1024,580,'2156e0aaaf1bfde2361d53cf18065581cbebc65a96b25cdec88ce11b6dade228'],
 clockFace:['clock-face.png',34,46,'a7477a2e33089d8730828fc0eaca380dc3fbe137dc8254451e07535333b6a838']
};
const MASKS={
 city:['city-hit.bin',333,165,'5e7375e1ea724d7d29bc25b3aafcd906bd6d15e79b8e55d28617bc263a996baf'],
 scope:['scope-hit.bin',158,203,'55c090970e989dc69f5bce0b4f6aa78f19b543e30c0de959e47d2028cdb234b9'],
 orrery:['orrery-hit.bin',339,344,'893cdadf9266e2d0bdeabd4721a6a68be7d518e95a84dc27bb090110dbabd436']
};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function require(ok,msg){if(!ok)throw Error(msg)}
async function digest(b){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('')}
async function bytes(path,sha){const u=new URL(path,location.href);require(u.origin===location.origin,'foreign asset');const r=await fetch(u,{cache:'no-store'});require(r.ok,path+' fetch');const b=await r.arrayBuffer();require(await digest(b)===sha,'immutable asset '+path);return b}
async function image([path,w,h,sha]){const u=URL.createObjectURL(new Blob([await bytes(path,sha)],{type:'image/png'})),im=new Image;try{im.src=u;await im.decode();require(im.naturalWidth===w&&im.naturalHeight===h,'asset size '+path);return im}finally{URL.revokeObjectURL(u)}}
function encodeRGBA(b){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
function readRaw(gl){const b=new Uint8Array(w*h*4),top=new Uint8Array(b.length),row=w*4;gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);require(gl.getError()===gl.NO_ERROR,'readPixels');for(let y=0;y<h;y++)top.set(b.subarray((h-1-y)*row,(h-y)*row),y*row);return top}
// Literal independent direct Canvas clip from c75 world.js, not an IR replay.
function paintInBox(g,box,width,height,paint){const [x,y,w,h]=box;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);g.scale(w/width,h/height);try{paint(g)}finally{g.restore()}}
async function start(){
 raw.width=oracle.width=w;raw.height=oracle.height=h;
 const gl=raw.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
 let witness;try{witness={...assertPhysicalGl(gl),physicalCandidate:true}}catch(e){
  require(correctnessOnly&&gl,'Hardware gate '+e);const ext=gl.getExtension('WEBGL_debug_renderer_info');
  witness={physicalCandidate:false,reason:String(e),renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),version:gl.getParameter(gl.VERSION)};
 }
 const map=JSON.parse(new TextDecoder().decode(await bytes('world.json',MAP_SHA)));
 const images=Object.fromEntries(await Promise.all(Object.entries(ART).map(async([k,v])=>[k,await image(v)])));
 const masks=Object.fromEntries(await Promise.all(Object.entries(MASKS).map(async([k,[path,w,h,sha]])=>{const a=new Uint8Array(await bytes(path,sha));require(a.length===w*h,'mask size');return [k,a]})));
 const g=oracle.getContext('2d',{alpha:false});require(g,'Canvas oracle unavailable');
 const sys=createSimpleGpuAtlasSystem(map,{hitMasks:masks,pathHit:()=>false});
 let lost=false;const backend=createOrderedGpuBackend(raw,images,Object.fromEntries(Object.entries(ART).map(([k,v])=>[k,v.slice(1,3)])),{preflight:()=>({ok:true,gl,witness}),shapeFactory:createAtlasShapeGpuProgram,maxCommands:256,onLost:()=>{lost=true}});
 require(backend.ok,'Native backend: '+backend.reason);const initial=backend.snapshot();
 require(initial.uploads===4&&initial.uploadedPixels===Object.values(ART).reduce((n,v)=>n+v[1]*v[2],0),'source upload count');
 // Independent source controller state, including direct source hit masks and ordered callbacks.
 const ore=createOrreryController();let cityAt=-100,scopeAt=-100,refFrame=null,revision=0,prev=-1;
 const slots=Object.entries(map.painterBands).flatMap(([band,a])=>a.map(s=>({band,id:s.effect}))).map((s,index)=>({...s,index})).filter(s=>order.includes(s.id));
 require(eq(slots.map(x=>x.id),order),'source slot order');
 const bboxes=Object.fromEntries(order.map(id=>{const [x,y,a,b]=map.boxes[id];return [id,[Math.floor(x)-crop[0],Math.floor(y)-crop[1],Math.ceil(x+a)-crop[0],Math.ceil(y+b)-crop[1]]]}));
 require(Object.values(bboxes).every(([l,t,r,b])=>l>=0&&t>=0&&r<=w&&b<=h),'full actor support');
 function originalHit(x,y){
  for(const [id,key] of [['brass-scope','scope'],['sky-city','city'],['orrery','orrery']]){
   if(spriteHit(masks[key],MASKS[key].slice(1,3),map.boxes[id],[x,y],1))return id;
   if(id==='orrery'&&refFrame){const [x0,y0,a,b]=map.boxes.orrery;if(orreryPlanetHit(refFrame.frame,(x-x0)*226/a,(y-y0)*229/b))return id}
  }
  return null;
 }
 const points=Object.fromEntries([['sky-city','city'],['brass-scope','scope'],['orrery','orrery']].map(([id,key])=>{
  const [x,y,a,b]=map.boxes[id],[mw,mh]=MASKS[key].slice(1,3);
  // Search deterministic, central authored nonzero mask, avoiding priority overlap.
  for(let v=Math.floor(mh*.3);v<mh;v++)for(let u=Math.floor(mw*.3);u<mw;u++){
   if(!masks[key][v*mw+u])continue;
   const p=[x+(u+.5)*a/mw,y+(v+.5)*b/mh];if(originalHit(...p)===id)return [id,p];
  }
  throw Error('no click witness '+id)
 }));
 function action(id,t,still){
  const p=points[id];require(p&&originalHit(...p)===id,'original click target '+id);require(sys.hit(...p,1)===id,'GPU actor click hit '+id);
  let expected=false;if(!still){if(id==='sky-city'){cityAt=t;expected=true}else if(id==='brass-scope'){scopeAt=t;expected=true}else if(id==='orrery')expected=ore.activate(t,false)}
  require(sys.action(id,t,still)===expected,'action parity '+id);
  return {id,point:p,accepted:expected};
 }
 function direct(t,wallMs,still){
  const cityAge=still?100:t-cityAt,scopeAge=still?100:t-scopeAt;
  const cityTime=still?0:cityAge<3?t:Math.floor(t*30)/30,windTime=still?0:Math.floor(t*30)/30,scopeTime=still?0:scopeAge<3.3?t:Math.floor(t*20)/20;
  const wallTime=Math.floor(wallMs/(still?1000:50))*(still?1000:50);refFrame=ore.update(t,still);
  g.resetTransform();g.globalAlpha=1;g.fillStyle='#101829';g.fillRect(0,0,w,h);g.setTransform(...[1,0,0,1,-48,4]);
  // Author callback order is independent of GPU batches. Overlapping orrery and scope remain ordered.
  for(const {id} of slots){const b=map.boxes[id];
   if(id==='sky-city')paintInBox(g,b,296,154,()=>paintCitadelAtlas(g,images.exteriorAtlas,map.exterior.tiles,cityTime,cityAge));
   else if(id==='wall-clock')paintInBox(g,b,34,46,()=>{g.drawImage(images.clockFace,0,0);paintClockHands(g,new Date(wallTime))});
   else if(id==='windmill')paintInBox(g,b,110,144,()=>paintWindmillAtlas(g,images.exteriorAtlas,map.exterior.tiles,windTime));
   else if(id==='orrery')paintInBox(g,b,226,229,()=>paintOrreryAtlas(g,images.orreryAtlas,map.orrery.parts,refFrame.frame));
   else if(id==='brass-scope')paintInBox(g,b,148,178,()=>paintScopeAtlas(g,images.scopeAtlas,map.telescope.tiles,scopeTime,scopeAge));
  }
  return {data:g.getImageData(0,0,w,h).data,state:{cityAge,scopeAge,cityTime,windTime,scopeTime,wallTime,orrery:refFrame}};
 }
 window.__atlasFixture=Object.freeze({ready:true,witness:{...witness,correctnessOnly,physicalPerformanceVerified:false,fixtureOnly:true},crop,width:w,height:h,bboxes,slots,points,initial,
  async draw(t,wallMs,still,actions=[]){
   require(!lost&&!document.hidden&&Number.isFinite(t)&&t>prev&&Number.isFinite(wallMs)&&typeof still==='boolean','bad phase');prev=t;
   const hits=actions.map(id=>action(id,t,still));
   require(sys.hit(48,-4,1)===null&&originalHit(48,-4)===null,'empty control hit');
   const x=sys.advance(revision++,t,wallMs,still),ref=direct(t,wallMs,still);
   require(x.simpleComplete&&!x.complete,'scope coverage marker');
   const observed=x.simpleBatches.map(({id,band,index})=>[id,band,index]),expected=slots.map(({id,band,index})=>[id,band,index]);
   require(eq(observed,expected),'exact command batch order: observed='+JSON.stringify(observed)+' expected='+JSON.stringify(expected));
   require(Object.entries(ref.state).every(([k,v])=>eq(v,x.state[k])),'exact source clock/controller state');
   const commands=x.simpleBatches.flatMap(b=>b.commands);
   require(commands.length&&commands.every(c=>c.kind==='shape'||Object.hasOwn(ART,c.key)),'unsupported source in fixture');
   require(backend.draw(commands,projection,[[0,0,w,h]]),'native draw rejected');
   const gpu=readRaw(gl),stats=backend.snapshot();
   for(const k of ['uploads','uploadedPixels','allocatedPixels','pages'])require(stats[k]===initial[k],'texture mutation '+k);
   require(stats.lastCommands===commands.length&&stats.lastStrips===1&&stats.frames===revision,'native submission counters');
   const result={t,wallMs,still,hits,raw:encodeRGBA(gpu),oracle:encodeRGBA(ref.data),stats,state:ref.state,order:slots.map(s=>s.id),batches:x.simpleBatches.map(b=>({id:b.id,count:b.commands.length,kind:b.commands.map(c=>c.kind==='shape'?'shape':c.key)}))};
   // Synchronous raw reads precede awaiting the digest; screenshots capture preserved compositor output, not a second draw.
   result.commandSHA=await digest(new TextEncoder().encode(JSON.stringify(commands)));return result;
  },
  dispose(){backend.dispose();return backend.snapshot()}
 });
 status.textContent='Five atlas actors ready; correctness only';
}
start().catch(e=>{window.__atlasError=String(e);status.textContent='HOLD — '+String(e);console.error(e)});

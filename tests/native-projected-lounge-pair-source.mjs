// Original source callbacks + mock GPU paired resource proof only.
// Exact pinned @napi-rs/canvas 0.1.100; no actual GPU/hardware/release proof.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import crypto from 'node:crypto';
const require=createRequire(import.meta.url),dep=process.env.NAPI_CANVAS_PATH??'@napi-rs/canvas',{createCanvas,Path2D}=require(dep);assert.equal(require(dep+'/package.json').version,'0.1.100');
const saved=new Map([['personalRealm.loungeTvPower','off']]);let writes=0;globalThis.Path2D=Path2D;globalThis.document={addEventListener(){}};Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>saved.get(k),setItem(k,v){writes++;saved.set(k,v)}},configurable:true});
const mapRoot=process.argv[2]?path.join(process.argv[2],'test'):'labs/world/art/frozen-c75';const asset=f=>fs.readFileSync(path.join(mapRoot,f));
const {createProjectedLoungePairCatalog,createProjectedLoungePairOwner,PAIRED_LOUNGE_LIMITS}=await import('../labs/world/native-projected-lounge-pair-catalog.js'),{createProjectedActorOwner,planProjectedPair,prepareProjectedPairCanvas,prepareProjectedCanvas,PROJECTED_ACTOR_SHADERS,PROJECTED_TARGET_LIMITS}=await import('../labs/world/native-projected-actor-owner.js'),{createNativeLoungeMediaProvider}=await import('../labs/world/native-lounge-media-provider.js'),{createProjectedWiiAdapter}=await import('../labs/world/native-projected-wii.js'),{createLoungeCat,petGeometry}=await import('../labs/world/lounge-cat.js'),{createLoungeMediaControls}=await import('../src/player/interactions/lounge-media.js'),{cushionAt}=await import('../src/player/interactions/seats.js'),{mugs,mugPose}=await import('../labs/world/mug-motion.js'),{projectedPetPass,createProjectedCatSpecs}=await import('../labs/world/native-projected-cat.js'),{projectedMugPass}=await import('../labs/world/native-projected-mug.js');
const world=asset('world.json');assert.equal(crypto.createHash('sha256').update(world).digest('hex'),'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0');const map=JSON.parse(world),masks={};
for(const k of ['mountain-screen','media-console','lounge-wii-console']){const b=asset(k+'-hit.bin');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),map.mediaMasks[k].sha256);masks[k]=b}
const stage={dataset:{},classList:{contains:()=>false},dispatchEvent(){}},reduce={matches:false},controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget:()=>({setAttribute(){}})}),lounge=createLoungeCat(map.boxes.cat);
const media=createNativeLoungeMediaProvider({map,masks,stage,controls,lounge,reduce,shotRandom:()=>.7,screenMode:'bounded-crt'}),adapter=createProjectedWiiAdapter({media,capabilities:['projected-authored-target'],diagnostic:true}),catalog=createProjectedLoungePairCatalog(adapter.specs);
assert.equal(createProjectedCatSpecs()['cat-pet-arm'].maxWorldHeight,64);assert.equal(catalog['cat-pair'].planes['cat-pet-arm'].maxWorldHeight,40);
const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v)}return v};
const catState=(x,y,t,still=false)=>{const pos=cushionAt(x,y),side=pos.x<map.boxes.cat[0]+map.boxes.cat[2]/2?'left':'right';return freeze({hand:petGeometry({point:[pos.x,pos.y+4],heading:pos.dir,side,kind:'petting',petAge:t},map.boxes.cat,still)})};
const mugState=(m,t,still=false)=>freeze({sipPose:mugPose(m,map.boxes['coffee-table'],map.mediaMasks['coffee-table'].size,map.mugs[m.name].rear,t,still,null)});
const catPass=f=>[projectedPetPass('pet-arm',f),projectedPetPass('pet-glove-heart',f)],mugPass=f=>[projectedMugPass('sip-arm',f),projectedMugPass('sip-glove',f)],screen=t=>{lounge.update(t);return adapter.screen(freeze({t,visible:true})).commands[0]};
const views=[[1.0440835266821347,1.0440835266821347,.2,-.3],[1.2529002320185614,1.2529002320185614,.91,.13],[.5565476190476191,.5565476190476191,.85,-.23],[1.2064910817865429,1.2064965197215776,.11,.87],[Math.sqrt(2100000/(1344*862)),Math.sqrt(2100000/(1344*862)),.37,.61]];
const raw=(g,x,y,w,h)=>g.getImageData(x,y,w,h).data;
let support=0,peakA=0,peakRGB=0,changed=0,sourceCases=0,strictCases=0,guard=0,stats={};const packed=createCanvas(1,1),pg=packed.getContext('2d'),single=createCanvas(1,1),sg=single.getContext('2d');
function replay(pair,resource,projection){
 const planes=catalog[resource].planes,entries=pair.map(c=>({key:c.key,spec:planes[c.key],state:c.state})),plan=planProjectedPair(entries,projection);
 prepareProjectedPairCanvas(packed,pg,plan,entries);const pp=raw(pg,0,0,packed.width,packed.height);
 for(const e of entries){
  const p=plan.planes.get(e.key),[ox,oy]=p.offset,[, ,w,h]=p.rect;
  prepareProjectedCanvas(single,sg,p,e.spec.paint,e.state);const a=raw(sg,0,0,w,h),b=raw(pg,ox,oy,w,h);
  let pa=0,pr=0,cnt=0,out=0;
  for(let n=0;n<a.length;n+=4){const A=a[n+3],B=b[n+3];pa=Math.max(pa,Math.abs(A-B));cnt+=A!==B;out+=A===0&&B!==0;for(let k=0;k<3;k++)pr=Math.max(pr,Math.abs(Math.round(a[n+k]*A/255)-Math.round(b[n+k]*B/255)))}
  // Both stand-alone and paired source paint must have fully clear
  // outer plane boundary; original AA remains strictly compared separately.
  for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(xx===0||yy===0||xx===w-1||yy===h-1){assert.equal(b[(yy*w+xx)*4+3],0);assert.equal(a[(yy*w+xx)*4+3],0);guard++}
  for(let yy=oy;yy<oy+h;yy++)for(let xx=ox+w;xx<packed.width;xx++)assert.equal(pp[(yy*packed.width+xx)*4+3],0);
  support+=out;peakA=Math.max(peakA,pa);peakRGB=Math.max(peakRGB,pr);changed+=cnt;sourceCases++;strictCases+=pa===0&&pr<=5&&out===0;let st=stats[e.key]??={cases:0,strict:0,alphaPeak:0,rgbPeak:0,outside:0};st.cases++;st.strict+=pa===0&&pr<=5&&out===0;st.alphaPeak=Math.max(st.alphaPeak,pa);st.rgbPeak=Math.max(st.rgbPeak,pr);st.outside+=out;
 }
}
for(const projection of views){
 for(const x of [406,412,457.98,457.993,458,494,507])for(const y of [-1e6,1e6])for(const t of [.08,.315,.72,1.38,1.9,2.4,3.2])replay(catPass(catState(x,y,t)), 'cat-pair',projection);
 for(const m of mugs)for(const t of [.18,.31,.55,.8,1.1,1.4,1.749,1.9])replay(mugPass(mugState(m,t)), 'mug-pair',projection);
 for(const x of [412,494])replay(catPass(catState(x,399,0,true)),'cat-pair',projection);
 for(const m of mugs)replay(mugPass(mugState(m,0,true)),'mug-pair',projection);
}
let live=0,peakLive=0,textureId=0,binding=null,uploads=[],draws=[],uniform={},programs=[],gl;
function makeGl(){live=0;peakLive=0;textureId=0;binding=null;uploads=[];draws=[];uniform={};programs=[];return new Proxy({
 getParameter:()=>1024,createVertexArray:()=>({}),createTexture:()=>{live++;peakLive=Math.max(peakLive,live);return {id:++textureId}},deleteTexture:()=>live--,getUniformLocation:(p,k)=>k,bindTexture:(k,tex)=>binding=tex,texSubImage2D:(...args)=>{const c=args.at(-1);uploads.push({id:binding.id,w:c.width,h:c.height})},uniform2i:(k,...v)=>uniform[k]=v,drawArrays:()=>draws.push({id:binding.id,tile:uniform.uTile?.slice(),start:uniform.uStart?.slice()})
},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k===k.toUpperCase()?0:()=>{}})}
let hidden=false;const options=()=>({hidden:()=>hidden,makeCanvas:()=>createCanvas(1,1),makeProgram:(g,v,f)=>{programs.push(f);return {}},now:()=>0});
gl=makeGl();const owner=createProjectedLoungePairOwner(gl,catalog,options());assert(owner.capabilities.includes('projected-authored-paired-gestures'));assert(programs[0].includes('local+uTile'));
const pr=views.at(-1),prep=(commands,p=pr)=>owner.prepare(commands,p,{restoreParent(){}}),sample=c=>owner.sample(c,2000,1000);
let tv=screen(1);assert(prep([tv]));sample(tv);assert.equal(owner.snapshot().targetCount,1);assert.equal(writes,0);const offUpload=owner.snapshot().uploads;
tv=screen(1.3);assert(prep([tv]));assert.equal(owner.snapshot().uploads,offUpload);
let cat=catPass(catState(406,1e6,.72));assert(prep([cat[0],tv,cat[1]]));assert.equal(owner.snapshot().targetCount,2);assert.equal(owner.snapshot().lastUploadBytes,45632); // gesture plane packed 92x124 bytes
sample(cat[0]);sample(tv);sample(cat[1]);const d=draws.slice(-3);assert.equal(d[0].id,d[2].id);assert.notEqual(d[0].id,d[1].id);assert.deepEqual(d[0].tile,[0,0]);assert.deepEqual(d[2].tile,[0,59]);assert.deepEqual(d[1].tile,[0,0]);
const old=cat[0],up=owner.snapshot().uploads;
cat=catPass(catState(406,1e6,.72));assert(prep([cat[0],tv,cat[1]]));assert.equal(owner.snapshot().uploads,up);assert.throws(()=>sample(old),/unprepared/);sample(cat[0]);
const mug=mugPass(mugState(mugs[0],.8));assert(prep([tv,...mug]));assert.equal(owner.snapshot().targetCount,2);assert.equal(owner.snapshot().residentPixels,10348);assert.deepEqual(Array.from(owner.snapshot().activeKeys),['wii-crt','mug-pair']);sample(mug[0]);sample(mug[1]);assert.equal(draws.at(-1).id,draws.at(-2).id);assert.throws(()=>sample(cat[0]),/unprepared/);
controls.toggleLoungeTv();assert.equal(saved.get('personalRealm.loungeTvPower'),'on');tv=screen(2);assert(prep([tv,...mug]));assert.equal(owner.snapshot().targetCount,2);const fire=owner.snapshot().uploads;tv=screen(2.1);assert(prep([tv,...mug]));assert.equal(owner.snapshot().uploads,fire+1);
lounge.leave();assert(lounge.startWii([258,463],.38,3,false));let p=lounge.update(3.7);tv=screen(3.7);let wii=adapter.props(p,3.7,false).commands;assert.equal(wii.length,1);assert(prep([tv,...wii]));assert.deepEqual(Array.from(owner.snapshot().activeKeys),['wii-crt','wii-props']);assert.equal(owner.snapshot().residentPixels,9321);sample(wii[0]);
lounge.leave();tv=screen(4);assert(prep([tv]));assert.equal(owner.snapshot().targetCount,1);assert.equal(owner.snapshot().residentPixels,5840);
hidden=true;assert.equal(prep([tv]),false);assert.equal(owner.snapshot().targetCount,0);assert.equal(live,0);hidden=false;tv=screen(4.1);assert(prep([tv]));assert.equal(owner.snapshot().targetCount,1);
cat=catPass(catState(494,399,.72));assert(prep([tv,...cat],views[2]));const beforeResize=peakLive;assert(prep([tv,...cat],pr));assert.equal(peakLive,2);assert.equal(beforeResize,2);assert.equal(owner.snapshot().residentPixels,17248);assert.equal(owner.snapshot().lastUploadBytes,68992);assert.equal(owner.snapshot().cpuReadbacks,0);const final=owner.snapshot();owner.dispose();assert.equal(live,0);
let negative=0;
function reject(commands,projection=pr,limitOptions={}){gl=makeGl();const no=createProjectedLoungePairOwner(gl,catalog,{...options(),...limitOptions});assert.throws(()=>no.prepare(commands,projection,{restoreParent(){}}),/HOLD/);assert.equal(no.snapshot().uploads,0);assert.equal(no.snapshot().targetCount,0);no.dispose();negative++}
reject(cat);reject([tv,cat[0]]);reject([tv,...cat,...mug]);reject([tv,...cat,cat[0]]);reject([tv,cat[0],{...cat[1],state:catState(406,399,.72).hand}]);reject([tv,...cat],[2,2,0,0]);reject([{...tv,key:'unknown'}]);reject([tv,{...cat[0],state:{...cat[0].state}},cat[1]]);
gl=makeGl();assert.throws(()=>createProjectedLoungePairOwner(gl,catalog,{...options(),limits:{maxTargets:3}}),/budget/);negative++;assert.throws(()=>createProjectedLoungePairOwner(gl,catalog,{...options(),limits:{maxDim:129}}),/budget/);negative++;
assert.throws(()=>createProjectedActorOwner(gl,catalog,{...options(),limits:{maxCatalogTargets:4}}),/unbound/);
const dummy=Object.freeze({bounds:x=>[x.n,0,x.n+2,2],signature:x=>[x.n],paint(){},maxWorldWidth:4,maxWorldHeight:4,apron:2});gl=makeGl();const defaultOwner=createProjectedActorOwner(gl,{dummy},options());assert.equal(programs[0],PROJECTED_ACTOR_SHADERS.fragment);assert(!defaultOwner.capabilities.includes('projected-authored-paired-gestures'));const dc=freeze({kind:'projected-authored-target',key:'dummy',state:{n:1}});assert(defaultOwner.prepare([dc],[1,1,0,0],{restoreParent(){}}));defaultOwner.sample(dc,100,100);defaultOwner.dispose();
console.log(JSON.stringify({sourceCases,strictCases,peakA,peakRGB,changed,support,guard,stats,physicalOwner:final,peakLive:2,negative,sourceOnly:true,qualified:false,rasterQualified:strictCases===sourceCases}));

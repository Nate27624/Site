// Actual mailbox glyph/hinge correctness fixture. Loopback only, no UI latency or performance claim.
import {createNativeMailboxProviders,createNativeMailboxHit,mailboxTextureSizes,MAIL_IDS,MAIL_SOURCE,MAIL_MASKS,MAIL_GLYPH_PLAN} from './native-mailbox-provider.js';
import {createNativeUiArbiter} from './native-ui-bridge.js';
import {createOrderedGpuBackend} from './gpu-packed-backend.js';
import {assertPhysicalGl} from './pixi-native-renderer-shapes.js';
import {registerMailbox} from '../../src/rooms/mailbox/mailbox.js';
import {worldPaintHelpers} from './paint-helpers.js';
import {paintInBox} from './painter-slots.js';
import {spriteHit} from './sprite-hit.js';
const q=new URLSearchParams(location.search);
if(q.get('fixture')!=='1'||!['127.0.0.1','localhost','[::1]'].includes(location.hostname)||location.protocol!=='http:')throw Error('Loopback-only mailbox fixture');
const correctnessOnly=q.get('correctnessOnly')==='1',raw=document.querySelector('#raw'),oracle=document.querySelector('#oracle'),status=document.querySelector('#status');
const crop=[680,625,794,739],scale=1.5,width=171,height=171,project=[scale,scale,-crop[0]*scale,-crop[1]*scale];
const MAP_SHA='2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',GLYPH_SHA='6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d';
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function require(ok,msg){if(!ok)throw Error(msg)}
async function digest(b){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function bytes(path,sha){const u=new URL(path,location.href);require(u.origin===location.origin,'foreign asset');const r=await fetch(u,{cache:'no-store'});require(r.ok,'load '+path);const b=await r.arrayBuffer();require(await digest(b)===sha,'source integrity '+path);return b;}
async function png(path,size,sha){const u=URL.createObjectURL(new Blob([await bytes(path,sha)],{type:'image/png'})),im=new Image();try{im.src=u;await im.decode();require(eq([im.naturalWidth,im.naturalHeight],size),'dimensions '+path);return im;}finally{URL.revokeObjectURL(u);}}
function encode(b){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
function readRaw(gl){const b=new Uint8Array(width*height*4),top=new Uint8Array(b.length),row=width*4;gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,b);require(gl.getError()===gl.NO_ERROR,'readPixels');for(let y=0;y<height;y++)top.set(b.subarray((height-1-y)*row,(height-y)*row),y*row);return top;}

// Independent authored-double trace of the *direct* Canvas calls. Browser
// getTransform() may expose backend-quantized matrices; record that separately,
// never use its rounded device-space coordinates as the exact source oracle.
function createAuthoredTraceContext(ctx){
 let m=[1,0,0,1,0,0],alpha=1;const stack=[];
 const mult=([a,b,c,d,e,f])=>{const [A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
 const tracked={
  save(){ctx.save();stack.push([m.slice(),alpha]);},
  restore(){ctx.restore();if(!stack.length)throw Error('unbalanced independent Canvas trace');[m,alpha]=stack.pop();},
  translate(x,y){ctx.translate(x,y);mult([1,0,0,1,x,y]);},
  scale(x,y){ctx.scale(x,y);mult([x,0,0,y,0,0]);},
  rotate(a){ctx.rotate(a);mult([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);},
  transform(...p){ctx.transform(...p);mult(p);},
  resetTransform(){ctx.resetTransform();m=[1,0,0,1,0,0];},
  setTransform(...p){if(p.length!==6||!p.every(Number.isFinite))throw Error('unsupported trace setTransform');ctx.setTransform(...p);m=p.slice();}
 };
 const g=new Proxy(ctx,{get(target,k){if(Object.hasOwn(tracked,k))return tracked[k];const v=Reflect.get(target,k,target);return typeof v==='function'?v.bind(target):v;},set(target,k,v){const ok=Reflect.set(target,k,v,target);if(k==='globalAlpha'){if(!Number.isFinite(v)||v<0||v>1)throw Error('invalid trace alpha');alpha=v;}return ok;}});
 return {g,read(){return {matrix:m.slice(),alpha,depth:stack.length};}};
}
async function start(){
 raw.width=oracle.width=width;raw.height=oracle.height=height;
 const gl=raw.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
 let witness;try{witness={...assertPhysicalGl(gl),physicalCandidate:true};}catch(e){require(correctnessOnly&&gl,'Hardware gate '+e);const ext=gl.getExtension('WEBGL_debug_renderer_info');witness={physicalCandidate:false,reason:String(e),renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),version:gl.getParameter(gl.VERSION)};}
 const map=JSON.parse(new TextDecoder().decode(await bytes('world.json',MAP_SHA)));
 const manifest=JSON.parse(new TextDecoder().decode(await bytes('mail-glyphs/manifest.json',GLYPH_SHA)));
 const sizes=mailboxTextureSizes(manifest.glyphs);
 const files={...Object.fromEntries(Object.entries(MAIL_SOURCE).map(([k,v])=>[k,[k+'.png',v.sha256]])),...Object.fromEntries(Object.entries(manifest.glyphs).map(([k,v])=>[k,['mail-glyphs/'+k+'.png',v.sha256]]))};
 const images=Object.fromEntries(await Promise.all(Object.entries(files).map(async([k,[path,sha]])=>[k,await png(path,sizes[k],sha)])));
 const masks=Object.fromEntries(await Promise.all(Object.entries(MAIL_MASKS).map(async([k,sha])=>[k,new Uint8Array(await bytes(k+'-hit.bin',sha))])));
 const hit=createNativeMailboxHit(map,masks),providers=createNativeMailboxProviders(map,manifest.glyphs);
 const slots=Object.entries(map.painterBands).flatMap(([band,slots])=>slots.map(s=>({band,id:s.effect}))).map((s,index)=>({...s,index})).filter(s=>MAIL_IDS.includes(s.id));
 require(eq(slots.map(s=>s.id),MAIL_IDS)&&slots.every(s=>s.band==='table'),'Source slot order');
 const ctx=oracle.getContext('2d',{alpha:false});require(ctx,'missing Canvas reference');const authorTrace=createAuthoredTraceContext(ctx),g=authorTrace.g;
 let lost=false;const backend=createOrderedGpuBackend(raw,images,sizes,{preflight:()=>({ok:true,gl,witness}),maxCommands:32,enableStencilScopes:true,onLost:()=>{lost=true;}});
 require(backend.ok&&backend.capabilities.includes('sprite-parent-clip'),'Raw native init '+backend.reason);
 const initial=backend.snapshot();require(initial.uploads===14&&initial.uploadedPixels===Object.values(sizes).reduce((n,[w,h])=>n+w*h,0),'Exact immutable uploads');
 // Native arbiter owns motionAt. DOM top-layer boolean is explicitly simulated,
 // because this fixture is authored motion correctness, not modal latency.
 let t=0,still=false,mailOpen=false,refOpen=false,refMotion=null,referenceTime=0,revision=0,prev=-1;
 const reduce={get matches(){return still;}},ui=createNativeUiArbiter({clock:()=>t,reduce,releaseWorldInput:()=>{},resumeWorldPointer:()=>{}});
 ui.attach(()=>false,()=>mailOpen);
 const refStage=new EventTarget(),painters=new Map(),shapes=new Map(),trace=[];
 const signatures=new Map(MAIL_GLYPH_PLAN.map(v=>[v.signature,v]));
 function stamp(key,box){
  const {matrix:[a,b,c,d,e,f],alpha}=authorTrace.read(),m=ctx.getTransform(),[x,y,w,h]=box,quad=[],browserQuad=[];
  for(const [u,v] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]]){
   quad.push((a*u+c*v+e-project[2])/scale,(b*u+d*v+f-project[3])/scale);
   browserQuad.push((m.a*u+m.c*v+m.e-project[2])/scale,(m.b*u+m.d*v+m.f-project[3])/scale);
  }
  const area=(quad[2]-quad[0])*(quad[5]-quad[1])-(quad[3]-quad[1])*(quad[4]-quad[0]);
  if(alpha>0&&Math.abs(area)>1e-12)trace.push({key,quad,alpha,browserQuad,browserAlpha:ctx.globalAlpha});
 }
 function glyph(...args){const a=signatures.get(JSON.stringify(args));require(a,'unknown independent source glyph '+JSON.stringify(args));stamp(a.id,a.box);}
 const helper=worldPaintHelpers(g);
 const original=registerMailbox({
  registerSprite(id,label,box,draw){painters.set(id,{draw,source:false});},
  registerNook(id,label,box,source,path,draw){if(id==='mailbox'||id==='mail-door')painters.set(id,{draw,source:true});},
  getContext:()=>g,getTime:()=>referenceTime,stage:refStage,motion:{checked:true},reduce,
  chestShape(d,fill,stroke='#361d30'){let p=shapes.get(d);if(!p){p=new Path2D(d);shapes.set(d,p);}glyph('fill',d,fill);g.fillStyle=fill;g.fill(p);glyph('stroke',d,stroke,1.15);g.strokeStyle=stroke;g.lineWidth=1.15;g.stroke(p);},
  contact(){},pivot(x,y,a,draw){g.save();g.translate(x,y);g.rotate(a);g.translate(-x,-y);draw();g.restore();},
  path(color,width,...p){glyph('line',color,width,...p);helper.path(color,width,...p);},
  oval(x,y,rx,ry,fill,stroke=null){require(!stroke,'unexpected oval stroke');glyph('oval',x,y,rx,ry,fill);helper.oval(x,y,rx,ry,fill);},
  star(x,y,r,c){glyph('star',x,y,r,c);g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();},gold:'#ffe58a'
 });
 const hitRef=(p,u)=>Object.entries(map.mailMasks).some(([id,m])=>spriteHit(masks[id],m.size,m.box,p,u));
 const points=Object.fromEntries(Object.keys(masks).map(id=>{const m=map.mailMasks[id],[x,y,a,b]=m.box;for(let v=0;v<99;v++)for(let u=0;u<99;u++)if(masks[id][v*99+u])return [id,[x+(u+.5)*a/99,y+(v+.5)*b/99]];throw Error('empty mask '+id);}));
 const hitChecks=[];for(let y=624;y<=740;y+=2)for(let x=679;x<=795;x+=2){const a=hit([x,y],1.5),b=hitRef([x,y],1.5);require(a===b,'source hit difference');hitChecks.push(a);}
 function action(a){
  if(a==='none')return null;
  if(a==='close'){mailOpen=refOpen=false;ui.scheduleReconcile();return {kind:a,accepted:true};}
  const keyboard=a==='keyboard',p=points[a];
  require(keyboard||p,'bad action');
  const expected=!refOpen&&(keyboard||hitRef(p,1.5)),accepted=!ui.blocked()&&(keyboard||hit(p,1.5))&&ui.request('mailbox');
  require(accepted===expected,'native input acceptance');
  if(accepted){mailOpen=true;ui.opened('mailbox');}
  if(expected){refOpen=true;referenceTime=t;refStage.dispatchEvent(new Event('open-mailbox'));if(!still)refMotion=t;}
  return {kind:a,point:p??null,accepted};
 }
 function paintRef(){
  g.resetTransform();g.globalAlpha=1;g.fillStyle='#101829';g.fillRect(0,0,width,height);g.setTransform(scale,0,0,scale,project[2],project[3]);
  trace.length=0;const bySlot=[];
  for(const {id} of slots){const before=trace.length,{draw,source}=painters.get(id);paintInBox(g,map.boxes[id],source?120:99,source?120:99,()=>{
    g.lineJoin=g.lineCap='round';if(source)draw(t,Infinity,()=>{stamp(id,[0,0,120,120]);g.drawImage(images[id],0,0,120,120);});else draw(t,Infinity);
   });bySlot.push({id,trace:trace.slice(before)});}
  require(authorTrace.read().depth===0,'unbalanced original direct trace');return {pixels:g.getImageData(0,0,width,height).data,bySlot};
 }
 window.__mailFixture=Object.freeze({ready:true,witness:{...witness,correctnessOnly,fixtureOnly:true,physicalPerformanceVerified:false},crop,scale,width,height,initial,slots,points,hitSamples:hitChecks.length,hitPositive:hitChecks.filter(Boolean).length,
  async draw(time,reduced,actions=[]){
   require(!lost&&!document.hidden&&Number.isFinite(time)&&time>prev&&typeof reduced==='boolean','invalid phase');
   prev=t=time;still=reduced;const input=actions.map(action);await Promise.resolve();const snapshot=ui.snapshot();
   require(snapshot.mailbox.motionAt===refMotion&&snapshot.mailbox.open===refOpen,'exact original mail event state');
   const reference=paintRef(),commands=[],coverage=[];let maxBrowserQuadDelta=0,maxBrowserAlphaDelta=0,browserTraceWitness=null;
   for(const [i,s] of slots.entries()){
    const r=providers[s.id].emit({t,mailbox:snapshot.mailbox}),items=r.commands??r,expect=reference.bySlot[i].trace;
    require(eq(items.map(c=>c.key),expect.map(c=>c.key)),'exact source command order '+s.id+' actual '+JSON.stringify(items.map(c=>c.key))+' expected '+JSON.stringify(expect.map(c=>c.key)));
    for(const [j,c] of items.entries()){
     const e=expect[j],b=map.boxes[s.id];require(c.quad.every((x,k)=>Math.abs(x-e.quad[k])<1e-8)&&Math.abs(c.alpha-e.alpha)<1e-12,'exact authored transform/opacity '+s.id+' '+JSON.stringify({actual:{quad:c.quad,alpha:c.alpha},expected:e}));
     const qd=Math.max(...e.quad.map((x,k)=>Math.abs(x-e.browserQuad[k]))),ad=Math.abs(e.alpha-e.browserAlpha);
     require(Number.isFinite(qd)&&Number.isFinite(ad),'invalid actual browser trace');
     if(!browserTraceWitness||qd>maxBrowserQuadDelta||ad>maxBrowserAlphaDelta)browserTraceWitness={id:s.id,key:c.key,authoredQuad:e.quad,browserQuad:e.browserQuad,authoredAlpha:e.alpha,browserAlpha:e.browserAlpha};
     maxBrowserQuadDelta=Math.max(maxBrowserQuadDelta,qd);maxBrowserAlphaDelta=Math.max(maxBrowserAlphaDelta,ad);
     require(c.parentLocal?.every((v,k)=>Math.abs(v-(k%2?(c.quad[k]-b[1])/b[3]:(c.quad[k]-b[0])/b[2]))<1e-8),'parent-local clip '+s.id);
     require(eq(c.source,[0,0,...sizes[c.key]]),'source crop '+c.key);
    }
    require(items.length||typeof r.inactive==='string','unexplained inactive '+s.id);
    coverage.push({id:s.id,index:s.index,keys:items.map(c=>c.key),inactive:r.inactive??null,outsideVertices:items.reduce((n,c)=>n+c.parentLocal.filter(v=>v<0||v>1).length,0)});commands.push(...items);
   }
   require(backend.draw(commands,project,[[0,0,width,height]]),'native draw rejected');const gpu=readRaw(gl),stats=backend.snapshot();
   for(const k of ['uploads','uploadedPixels','allocatedPixels','pages'])require(stats[k]===initial[k],'immutable texture count '+k);
   require(stats.frames===++revision&&stats.lastCommands===commands.length&&stats.lastStrips===1,'native frame counters');
   return {time,reduced,input,snapshot,originalAnimating:original.isAnimating(t),coverage,stats,browserTrace:{maxBrowserQuadDelta,maxBrowserAlphaDelta,witness:browserTraceWitness},raw:encode(gpu),oracle:encode(reference.pixels),commandSHA:await digest(new TextEncoder().encode(JSON.stringify(commands)))};
  },
  dispose(){backend.dispose();return backend.snapshot();}
 });
 status.textContent='Mailbox diagnostic ready; no DOM latency claim';
}
start().catch(e=>{window.__mailError=String(e);status.textContent='HOLD — '+String(e);console.error(e);});

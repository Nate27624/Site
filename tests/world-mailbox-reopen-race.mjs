// Actual world entry with a native-modal-like deferred close event. This
// deterministic unit intentionally models close() changing open immediately,
// with close event delivery after a later input or reopening.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';


const baseline=false;
const commands=[],raf=new Map();let seq=0,bandReads=0,cacheWrites=0;
const record=(...a)=>commands.push(a);
const ctx=new Proxy({globalAlpha:1,isContextLost:()=>false},{
 get:(target,key)=>target[key]??(key==='createRadialGradient'||key==='createLinearGradient'?
   (...a)=>{record(key,...a);return {addColorStop:(...b)=>record('colorStop',...b)};}:
   key==='isPointInPath'?()=>true:key==='drawImage'?(image,...a)=>record(key,image.url??'bitmap',...a):(...a)=>record(key,...a)),
 set:(target,key,value)=>{record('set',key,typeof value==='object'?'object':value);target[key]=value;return true;}
});
class Canvas extends EventTarget{
 dataset={};width=1;height=1;
 getContext(){return ctx;}
}
const canvas=new Canvas(),pendingCloses=[];let modalOpens=0;
class Element extends EventTarget {
 constructor(root){super();this.root=root;this.children=[];this.attributes=new Map();this.value='';this.open=false;this.hidden=false;this.style={}}
 append(child){this.children.push(child)}
 replaceChildren(){this.children=[]}
 setAttribute(k,v){this.attributes.set(k,v)}
 querySelector(s){return this.root?.get(s)||this.parts?.get(s)}
 set innerHTML(v){this.parts=new Map([['b',new Element()],['small',new Element()]])}
 focus(){this.focused=true}
 showModal(){assert(!this.open);this.open=true;modalOpens++}
 close(){if(!this.open)return;this.open=false;pendingCloses.push(()=>this.dispatchEvent(new Event('close')))}
 getBoundingClientRect(){return {left:0,top:0,right:100,bottom:100}}
}
const fields=[new Element(),new Element(),new Element()];
const elements=new Map(['dialog','#list','#status','#inbox','#drafts','#read','#compose','#save','#write','#close','#legacy-notice'].map(id=>[id,new Element()]));
const shadow={querySelector:id=>elements.get(id),querySelectorAll:()=>fields,innerHTML:''};
const host=new Element();host.attachShadow=()=>shadow;
class Doc extends EventTarget{
 hidden=false;body=new Element();
 querySelector(q){assert.equal(q,'canvas');return canvas;}
 createElement(tag){return tag==='div'?host:new Element()}
}
const doc=new Doc(),events=new EventTarget();
const map=JSON.parse(readFileSync('labs/world/world.json','utf8'));
map.boxes['cat-dreams']=[440,340,48,55];
map.mailbox=true;
map.boxes.mailbox=[687,632,99,99];map.boxes['mail-door']=map.boxes.mailbox;map.boxes['mail-flag']=map.boxes.mailbox;map.boxes['mail-letter']=map.boxes.mailbox;map.mailDamage=map.boxes.mailbox;
map.mailMasks={mailbox:{size:[2,2],box:map.boxes.mailbox}};
const entries=Array.from({length:128},()=>({cell:[3,4,60,70],offset:[12,10]}));
map.playerCompact={entries:{headings:entries,seated:entries}};
const bands=Object.fromEntries(map.layers.filter(l=>l[0]!=='player').map(l=>[l[0],[{plate:l[0]}]]));
bands.house.push({effect:'water-crest'});bands.sofa.push({effect:'cat-dreams'});for(const effect of ['mailbox','mail-door','mail-flag','mail-letter'])bands.table.push({effect});
Object.defineProperty(map,'painterBands',{get(){bandReads++;return bands;}});
Object.assign(globalThis,{
 window:globalThis,document:doc,location:{search:''},innerWidth:709,innerHeight:775,devicePixelRatio:1,
 performance:{now:()=>0},matchMedia:()=>({matches:false}),
 localStorage:{length:0,key:()=>null,getItem:()=>null,setItem(){},removeItem(){}},
 Path2D:class{constructor(path){this.path=path;}rect(){}moveTo(){}lineTo(){}closePath(){}},
 Image:class{
   width=100;height=100;naturalWidth=100;naturalHeight=100;
   set src(v){this.url=v;}decode(){return Promise.resolve();}
 },
 OffscreenCanvas:class{
   constructor(w,h){this.width=w;this.height=h;}
   getContext(){return ctx;}
   transferToImageBitmap(){return {width:this.width,height:this.height,url:'bitmap',close(){}};}
 },
 requestAnimationFrame:fn=>{const id=++seq;raf.set(id,fn);return id;},
 cancelAnimationFrame:id=>raf.delete(id),
 addEventListener:(...a)=>events.addEventListener(...a),onkeydown:null,onkeyup:null,onblur:null,
 fetch:async url=>({ok:true,arrayBuffer:async()=>new Uint8Array(4).fill(255).buffer,json:async()=>url.endsWith('world.json')?map:JSON.parse(readFileSync('assets/layered/blossom-motion.json','utf8'))})
});
await import('../labs/world/world.js');
assert.equal(canvas.dataset.boot,baseline?'ready':'rendering');
let stamp=0;
const frame=()=>{const [id,fn]=raf.entries().next().value;raf.delete(id);fn(stamp+=16);assert.equal(raf.size,1);};
frame(); // Warm the viewport cache before counting allocations.
assert.equal(canvas.dataset.boot,"ready");
assert(world.cachedPlates.count>1);

const u=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
const move=(x,y)=>canvas.onpointermove({clientX:innerWidth/2+(x-672)*u,clientY:innerHeight/2+(y-378)*u,isTrusted:true});
const dialog=elements.get('dialog');
const click=(x,y)=>canvas.onpointerdown({clientX:innerWidth/2+(x-672)*u,clientY:innerHeight/2+(y-378)*u,isTrusted:true,timeStamp:stamp,type:'pointerdown'});
click(732,668);
assert.equal(world.mailboxState().open,true);assert.equal(modalOpens,1);
const movesOpen=world.moves;
click(732,668);move(740,670);assert.equal(world.moves,movesOpen);assert.equal(modalOpens,1);
elements.get('#close').onclick();
assert.equal(dialog.open,false);assert.equal(world.mailboxState().open,false);assert.equal(pendingCloses.length,1);
// A trusted-input stand-in immediately after native close, before the close
// event, must reopen. An old close-event delivery must not release the new modal.
click(732,668);
assert.equal(world.mailboxState().open,true);assert.equal(modalOpens,2);
pendingCloses.shift()();assert.equal(world.mailboxState().open,true);
const afterReopen=world.moves,hits=world.hits;
click(732,668);move(740,670);onkeydown({code:'Space',key:' ',repeat:false});
assert.equal(world.moves,afterReopen);assert.equal(world.hits,hits);assert.equal(modalOpens,2);
// Simulate native Escape close (the native event itself is browser-tested).
dialog.close();assert.equal(world.mailboxState().open,false);
move(740,670);assert.equal(world.moves,afterReopen+1);
onkeydown({code:'Space',key:' ',repeat:false});assert.equal(world.hits,hits+1);
pendingCloses.shift()();assert.equal(world.mailboxState().open,false);
click(732,668);assert.equal(modalOpens,3);assert.equal(world.mailboxState().open,true);
dialog.close();pendingCloses.shift()();
assert.equal(world.mailboxState().open,false);
console.log('Actual world entry: native open state gates input synchronously, delayed close cannot block or release a later modal, duplicate open rejected, pointer/key resume immediately. PASS');

import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createHeldPrinterSource,heldPrinterProjection,HELD_PRINTER_SOURCE_CAP} from "../labs/world/native-held-printer-source.js";
import {paintInBox} from "../labs/world/painter-slots.js";
import {worldPaintHelpers} from "../labs/world/paint-helpers.js";
import {paintRadialHalo} from "../src/engine/render/radial-light.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {createPrinterJob} from "../src/rooms/workshop/printer.js";
const BASE="b83d149948a6a8bf8e3c676172063eb4d95ff070",sourcePath="src/rooms/workshop/workshop-printer-view.js",hash=b=>createHash("sha256").update(b).digest("hex"),blob=b=>createHash("sha1").update(Buffer.concat([Buffer.from("blob "+b.length+"\0"),b])).digest("hex");
const source=execFileSync("git",["show",BASE+":"+sourcePath]);
assert.equal(blob(source),"88b3a8830ef99364701cd46ddd0fedda94ba9c60");
const jobURL=new URL("../src/rooms/workshop/printer.js",import.meta.url).href;
const literal=await import("data:text/javascript;base64,"+Buffer.from(source.toString("utf8").replace("'./printer.js'",JSON.stringify(jobURL))).toString("base64"));
const mapRaw=readFileSync(new URL("../labs/world/art/frozen-c75/world.json",import.meta.url)),map=JSON.parse(mapRaw),mask=readFileSync(new URL("../labs/world/art/frozen-c75/printer-hit.bin",import.meta.url));
assert.equal(hash(mapRaw),"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0");
assert.equal(hash(mask),"f46cdd05700f6f5652e62dc0fa3ec4ce49492e2477d8bea98027e9f9feba611a");
const authored=map.captureMembers.find(x=>x.id==="layered-lab-core");assert.deepEqual(authored,{id:"layered-lab-core",z:980,order:151,originalBand:"table",capture:"live"});
assert.deepEqual(map.effectSources.find(x=>x.id==="layered-lab-core").box,map.boxes.printer);
assert.equal(map.staticMerge.groups.find(x=>x.band==="table").checks.filter(x=>x.effect==="printer"&&x.nonzeroAlpha===0).length,2);
// Existing map metadata proves ordering, not absence of baked dynamic pixels.
assert.equal(HELD_PRINTER_SOURCE_CAP.underlayerRasterQualified,false);
const dims=[[390,844,2],[1440,900,2],[3840,1978,1.25],[900,1600,4],[1344,862,4]];
const measurements=dims.map(([w,h,dpr])=>measurePrivateBootView({w,h,dpr}));
for(const m of measurements){const p=heldPrinterProjection(map,m);assert.ok(p.rect[2]<=115&&p.rect[3]<=147&&p.bytes<=67620);assert.equal(p.bytes,p.pixels*4);}
assert.throws(()=>heldPrinterProjection(map,{...measurements[0],view:{...measurements[0].view,projection:[1,1,0,0]}}),/foreign measured view/);
class MockPath{constructor(d){this.d=d;}}globalThis.Path2D=MockPath;
function context(){
 let logs=[],attrs={},stack=[],next=0;
 const norm=v=>v instanceof MockPath?{path:v.d}:v&&v.__gradient?{gradient:v.id}:v;
 const clear=()=>{attrs={globalAlpha:1};stack=[];next=0;};
 clear();
 const g=new Proxy({},{
  get(o,k){
   if(k==="logs")return logs;if(k==="erase")return ()=>{logs=[];};
   if(k==="reset")return ()=>{clear();logs.push(["reset"]);};
   if(k==="save")return ()=>{stack.push({...attrs});logs.push(["save"]);};
   if(k==="restore")return ()=>{assert.ok(stack.length);attrs=stack.pop();logs.push(["restore"]);};
   if(k==="createLinearGradient"||k==="createRadialGradient")return (...a)=>{const id=next++;logs.push([k,id,...a]);return {__gradient:true,id,addColorStop:(...p)=>logs.push(["stop",id,...p])};};
   if(k in attrs)return attrs[k];
   if(["beginPath","rect","clip","translate","scale","rotate","ellipse","lineTo","fill","stroke","fillRect","setTransform"].includes(k))return (...a)=>logs.push([k,...a.map(norm)]);
   throw Error("Unexpected original painter operation "+String(k));
  },
  set(o,k,v){attrs[k]=v;logs.push(["set",k,norm(v)]);return true;}
 });return g;
}
function dom(){
 const nodes=new Set(),listeners=new Map();let writes=0,timers=new Map(),serial=0;
 const make=()=>{let attrs=new Map();return {dataset:{},style:{},hidden:false,value:"",tabIndex:-1,setAttribute(k,v){attrs.set(k,String(v));},getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k),getBoundingClientRect:()=>({left:0,top:0,width:80,height:30}),addEventListener(k,f){listeners.set(k,f);},removeEventListener(k,f){if(listeners.get(k)===f)listeners.delete(k);},remove(){nodes.delete(this);}};};
 const control=make();globalThis.document={createElement:make,body:{append:n=>nodes.add(n)}};globalThis.window={addEventListener:(k,f)=>listeners.set("window:"+k,f),removeEventListener:(k,f)=>{if(listeners.get("window:"+k)===f)listeners.delete("window:"+k)}};
 globalThis.innerWidth=390;globalThis.innerHeight=844;globalThis.setTimeout=f=>{timers.set(++serial,f);return serial;};globalThis.clearTimeout=n=>timers.delete(n);
 return {control,nodes,listeners,timers};
}
const key="personalrealm.workshop-print.v1",dur=[34,42,28,37,39,41].map(x=>x*60000),START=1700000000000,names=["Robot","Rocket","Koi","Planter","Gem","Planet"];
function storage(initial){let value=initial===null?null:JSON.stringify(initial),reads=0,writes=0;return {getItem(k){assert.equal(k,key);reads++;return value;},setItem(k,v){assert.equal(k,key);value=v;writes++;},report:()=>({reads,writes,value:value&&JSON.parse(value)})};}
const pristineNow=Date.now,pristineSet=setTimeout,pristineClear=clearTimeout;let wall=START,ops=0,frames=0;
Date.now=()=>wall;
try{
 // Genuine unchanged original job function: expiry only at fresh document,
 // deterministic model cycling, crossed-tab persisted value never hijacks it.
 for(let i=0;i<6;i++){let s=storage({index:i,start:START}),j=createPrinterJob(s,6);
  assert.deepEqual(j(START+1),{index:i,progress:1/dur[i],remaining:dur[i]-1});
  s.setItem(key,JSON.stringify({index:(i+3)%6,start:START+5}));
  assert.deepEqual(j(START+dur[i]+1),{index:i,progress:1,remaining:0});
  const next=createPrinterJob(storage({index:i,start:START}),6)(START+dur[i]+1);assert.deepEqual(next,{index:(i+1)%6,progress:0,remaining:dur[(i+1)%6]});
 }
 for(let i=0;i<6;i++){
  const aDom=dom(),originalStore=storage({index:i,start:START}),originalG=context(),reduce={matches:false},motion={checked:true};globalThis.localStorage=originalStore;
  let literalPaint;
  literal.registerWorkshopPrinter({labPart(id,label,box,crop,path,anim){assert.equal(id,"lab-core");literalPaint=anim.effect;},getContext:()=>originalG,lookup:()=>aDom.control,motion,reduce,requestRepaint:()=>{},halo:(...args)=>paintRadialHalo(originalG,...args),...worldPaintHelpers(originalG)});
  assert.equal(aDom.listeners.size,2);assert.equal(aDom.nodes.size,1);
  const bDom=dom(),candidateStore=storage({index:i,start:START}),g=context(),input=new Uint8Array(mask),owner=createHeldPrinterSource({map,maskBytes:input,context:g,control:bDom.control,storage:candidateStore});
  assert.equal(bDom.listeners.size,0);assert.equal(bDom.nodes.size,1);assert.equal(bDom.timers.size,0);
  // Exact mask comparison against source on every authored cell center; mutate
  // original input after owner copies, never authorize a real user action.
  input.fill(0);
  for(let y=0;y<105;y++)for(let x=0;x<81;x++){const p=[map.boxes.printer[0]+x+.5,map.boxes.printer[1]+y+.5];assert.equal(owner.originalMaskHit(p,1),spriteHit(mask,[81,105],map.boxes.printer,p,1));}
  let revision=0;
  function sample(t,elapsed,reduced,m,{expect=true}={}){
   wall=START+elapsed;reduce.matches=reduced;
   const c={revision:revision++,t,wallMs:wall,reduced,visible:true};
   const current=owner.advance(c);assert.equal(current.frame.index,i);assert.equal(current.descriptor.name,names[i]);
   const token=owner.plan(m);if(!expect){assert.equal(token,null);return current;}
   assert.ok(token);assert.equal(token.time,t);assert.equal(token.source,current);assert.ok(Object.isFrozen(token)&&Object.isFrozen(current)&&Object.isFrozen(current.frame));
   const p=token.plan;originalG.erase();g.erase();
   originalG.reset();originalG.setTransform(p.local[0],0,0,p.local[1],p.local[2],p.local[3]);
   paintInBox(originalG,map.boxes.printer,81,105,()=>{originalG.lineJoin=originalG.lineCap="round";originalG.scale(81/106,105/148);originalG.translate(-340,-69);literalPaint(t,Infinity,()=>{});});
   // Original uses independent default global wall time and original job;
   // candidate uses same source job exactly once at accepted clock.
   const receipt=owner.consume(token);assert.equal(receipt.bytes,p.bytes);assert.deepEqual(g.logs,originalG.logs);
   assert.deepEqual(bDom.control.dataset,aDom.control.dataset);assert.equal(bDom.control.getAttribute("aria-label"),aDom.control.getAttribute("aria-label"));
   assert.throws(()=>owner.consume(token),/stale\/foreign\/replayed/);
   ops+=g.logs.length;frames++;return current;
  }
  sample(.123,100,false,measurements[0]);sample(.143,120,false,measurements[0],{expect:false});
  sample(.174,Math.floor(dur[i]*.31),false,measurements[0]);
  sample(.181,Math.floor(dur[i]*.32),false,measurements[1]); // explicit view transition, separate bounded repaint
  sample(.25,Math.floor(dur[i]*.55),true,measurements[1]);sample(.26,Math.floor(dur[i]*.55),true,measurements[1],{expect:false});
  owner.advance({revision:revision++,t:.26,wallMs:START+dur[i]-1,reduced:true,visible:false});
  assert.throws(()=>owner.plan(measurements[1]),/no active/);assert.ok(owner.snapshot().parked);
  const completed=sample(.27,dur[i]+100,true,measurements[1]);assert.equal(completed.descriptor.done,true);
  sample(.28,dur[i]+200,true,measurements[1],{expect:false});
  // Same document job survives completed/park/return even if external storage changes.
  assert.deepEqual(candidateStore.report(),{reads:1,writes:1,value:{index:i,start:START}});
  assert.deepEqual(originalStore.report(),candidateStore.report());
  owner.advance({revision:revision++,t:.29,wallMs:START+dur[i]+250,reduced:false,visible:true});
  const pending=owner.plan(measurements[2]);assert.ok(pending);owner.retire();assert.throws(()=>owner.consume(pending),/stale\/foreign\/replayed/);
  owner.dispose();owner.dispose();assert.equal(bDom.nodes.size,0);assert.equal(bDom.listeners.size,0);assert.equal(bDom.timers.size,0);
  assert.throws(()=>owner.advance({revision:revision++,t:.3,wallMs:START+dur[i]+300,reduced:false,visible:true}),/one actual runtime-shaped/);
 }
}finally{Date.now=pristineNow;globalThis.setTimeout=pristineSet;globalThis.clearTimeout=pristineClear;}
console.log(JSON.stringify({sourceOnly:true,actualRasterHeld:true,runtimeRouteHeld:true,underlayerHeld:true,allModels:6,originalPaintOpFrames:frames,originalPaintOps:ops,maskCellChecks:6*81*105,projectionCases:measurements.length,cap:HELD_PRINTER_SOURCE_CAP}));

// Source-only shared texture transaction and exact original painter witness.
// No real GL, no visibility/runtime selection, no hardware or release claim.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createPersistentScreenBatch,bindPersistentCRTSource,planPersistentCRT,crtAtlasTexel,CRT_RESERVED,CRT_MAX_PROJECTION} from "../labs/world/native-persistent-screen-batch.js";
import {createNativeLoungeMediaProvider} from "../labs/world/native-lounge-media-provider.js";
import {createLoungeMediaControls} from "../src/player/interactions/lounge-media.js";
import {createMonitorNativeController,MONITOR_RASTER_CAPABILITIES} from "../labs/world/native-monitor-provider.js";
import {createNativePath} from "../labs/world/native-vector-recorder.js";
import {createLoungeCat} from "../labs/world/lounge-cat.js";
import {wiiTiming} from "../labs/world/wii-motion.js";
import {createNativeScenePlan,compileScopedNativeScene} from "../labs/world/native-scene-order.js";
import {planProjectedTarget} from "../labs/world/native-projected-actor-owner.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r]));
const bytes=path=>{const row=rows.get(path),b=fs.readFileSync(row.source);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),row.sha256);return b;};
const map=JSON.parse(bytes("test/world.json")),masks=Object.fromEntries(["mountain-screen","lounge-wii-console","media-console"].map(id=>[id,new Uint8Array(bytes("test/"+id+"-hit.bin"))]));
const old=globalThis.Path2D;globalThis.Path2D=class{constructor(s){return createNativePath(s);}};
class Doc extends EventTarget{hidden=false;listeners=new Set();addEventListener(k,v){if(k==="visibilitychange")this.listeners.add(v);super.addEventListener(k,v);}removeEventListener(k,v){if(k==="visibilitychange")this.listeners.delete(v);super.removeEventListener(k,v);}}
const doc=new Doc();globalThis.document=doc;globalThis.window={};
let persisted="off",writes=0;globalThis.localStorage={getItem:()=>persisted,setItem:(k,v)=>{persisted=v;writes++;}};
const stage=new EventTarget();stage.dataset={};stage.classList={contains:()=>false};let media;
const controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget:()=>({setAttribute(){}}),onHidden:()=>source.park()});
const seat=createLoungeCat(map.boxes.cat);let t=0,reduced=false,wii=null;const reduce={get matches(){return reduced;}};
const sharedState=()=>Object.freeze({t,wii});
const lounge={wiiState(time){const s=sharedState();assert.equal(s.t,time,"shared clock only");return s.wii;}};
media=createNativeLoungeMediaProvider({map,masks,stage,controls,lounge,reduce,screenMode:"bounded-crt",shotRandom:()=>.27});
const source=bindPersistentCRTSource(media);
const monitor=createMonitorNativeController(map,{capabilities:MONITOR_RASTER_CAPABILITIES,textureSizes:{deskMonitors:[771,287]},raster:true});
const clock=()=>Object.freeze({t,reduced,visible:!doc.hidden});
const current=()=>{seat.update(t);wii=seat.wiiState(t);return {mon:monitor.update(clock()).commands,crt:source.update(clock())};};
function view(w,h,dpr=1){const density=Math.min(dpr,Math.sqrt(2100000/(w*h))),bw=Math.max(1,Math.floor(w*density)),bh=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862);return [bw/w*unit,bh/h*unit,bw/w*(w-1344*unit)/2,bh/h*(h-756*unit)/2];}
const max=CRT_MAX_PROJECTION,viewList=[view(900,760),view(960,640),view(3840,1978),view(1920,989,2),view(360,800,3),[max,max,.91,-.13]];
const bounds=[];
for(const projection of viewList){
 const p=planPersistentCRT(projection);assert.equal(p.atlas[0],CRT_RESERVED[0]);assert.equal(p.atlas[1],CRT_RESERVED[1]);const [x,y,w,h]=p.rect,[ax,ay]=p.atlas;assert.deepEqual(p.upload,[ax,191-ay-h]);assert.deepEqual(crtAtlasTexel(p,x,y),[ax,190-ay]);assert.deepEqual(crtAtlasTexel(p,x+w-1,y+h-1),[ax+w-1,191-ay-h]);
 assert.throws(()=>crtAtlasTexel(p,x+w,y),/outside support/);
 const px=(w,h)=>planProjectedTarget([0,0,w,h],projection,{maxWorldWidth:w,maxWorldHeight:h,apron:2}).pixels;
 const cat=p.pixels+px(64,64)+px(44,44),mug=p.pixels+px(32,48)+px(12,12),wii=p.pixels+px(40,40);assert(Math.max(cat,mug,wii)<=20000);
 bounds.push({projection,crt:p.pixels,cat,mug,wii});
}
assert.throws(()=>planPersistentCRT([max+.001,max,0,0]),/unqualified projection/);
assert.equal(bounds.at(-1).cat,18529);assert.equal(bounds.at(-1).crt,5840);
const plan=createNativeScenePlan(map),monSlot=plan.find(s=>s.key==="effect:desk-monitors"),crtSlot=plan.find(s=>s.key==="effect:mountain-screen"),bag=plan.find(s=>s.key==="effect:beanbag"),avatar=plan.find(s=>s.key==="hook:avatar/table");
assert.equal(crtSlot.band,"table");assert(avatar.ordinal<crtSlot.ordinal&&crtSlot.ordinal<bag.ordinal);assert(monSlot.ordinal<avatar.ordinal);
const compiler=compileScopedNativeScene(map,{scopePlan:[monSlot,crtSlot],textureSizes:{},capabilities:["sprite",...MONITOR_RASTER_CAPABILITIES.filter(x=>x!=="sprite"),"projected-authored-target"],effects:{"desk-monitors":{requires:MONITOR_RASTER_CAPABILITIES,maxCommands:3,emit:f=>f.mon.length?{commands:f.mon}:{commands:[],inactive:"original reduced"}},"mountain-screen":{requires:["projected-authored-target"],maxCommands:1,emit:f=>[f.crt]}}});
let mode="ok",error=0,lost=false,textureCreates=0,textureDeletes=0,draws=0,checks=0,loss=0,uploads=[],canvases=[],uniforms=[];
const gl={
 NO_ERROR:0,MAX_TEXTURE_SIZE:1,TEXTURE0:2,TEXTURE_2D:3,RGBA8:4,RGBA:5,UNSIGNED_BYTE:6,UNPACK_PREMULTIPLY_ALPHA_WEBGL:7,UNPACK_FLIP_Y_WEBGL:8,TRIANGLES:9,
 getParameter:()=>4096,createVertexArray:()=>({}),getUniformLocation:(p,k)=>k,useProgram(){},uniform1i:(...a)=>uniforms.push(a),uniform2i:(...a)=>uniforms.push(a),uniform2f:(...a)=>uniforms.push(a),uniform4fv:(...a)=>uniforms.push(a),uniform1f:(...a)=>uniforms.push(a),deleteVertexArray(){},deleteProgram(){},bindVertexArray(){},
 createTexture(){textureCreates++;return{}},deleteTexture(){textureDeletes++},activeTexture(){},bindTexture(){},texImage2D(){},texParameteri(){},pixelStorei(){},
 isContextLost(){loss++;return lost;},getError(){checks++;const x=error;error=0;return x;},
 texSubImage2D(target,level,x,y,format,type,c){uploads.push({x,y,width:c.width,height:c.height});if(mode==="fail-crt"&&x!==0)error=0x502;if(mode==="lost-crt"&&x!==0)lost=true;},drawArrays(){draws++;}
};
function mockContext(){
 const trace=[];let path=0;
 const serial=x=>typeof x==="object"&&x!==null?(Array.isArray(x)?x.map(serial):x.ops?{ops:x.ops}:x._gradient?{gradient:x._gradient}:String(x)):x;
 const ctx=new Proxy({trace},{get:(o,k)=>{if(k==="trace")return trace;if(k==="createLinearGradient"||k==="createRadialGradient")return (...a)=>{const id=++path;trace.push([k,...a,id]);return {_gradient:id,addColorStop(...b){trace.push(["stop",id,...b]);}}};if(k==="reset")return ()=>{trace.length=0;path=0;trace.push(["reset"]);};return (...a)=>trace.push([String(k),...a.map(serial)]);},set:(o,k,v)=>{trace.push(["set",String(k),serial(v)]);return true;}});
 return ctx;
}
const owner=createPersistentScreenBatch(gl,{width:771,height:287},source,{hidden:()=>doc.hidden,makeCanvas(w,h){const ctx=mockContext(),c={width:w,height:h,ctx,getContext:()=>ctx};canvases.push(c);return c;},makeProgram:()=>({})});
const projection=viewList[0],submit=f=>owner.prepare(f.mon,f.crt,projection);
let f=current(),commands=compiler.compose(f,{skyScale:1}).commands;assert.equal(commands.length,4);assert.equal(commands.at(-1),f.crt);
assert(submit(f));let s=owner.snapshot();assert.deepEqual([s.textureCount,s.monitorUploads,s.crtUploads,s.guards,s.lostChecks,s.monitorBytes,s.crtBytes,s.crtPaints],[1,1,1,2,5,392696,6232,1]);
assert.equal(textureCreates,1);assert.deepEqual(uploads,[{x:0,y:0,width:514,height:191},{x:133,y:42,width:41,height:38}]);
const direct=mockContext();direct.reset();const p=planPersistentCRT(projection);direct.setTransform(p.local[0],0,0,p.local[1],p.local[2],p.local[3]);const literal=media.update({time:t,visible:true});direct.save();direct.translate(239,386);literal.paint(direct);direct.restore();assert.deepEqual(canvases[1].ctx.trace,direct.trace,"exact original projected CRT callback");
for(const g of f.mon)owner.sampleMonitor(g,projection,900,760);owner.sampleCRT(f.crt,900,760);assert.equal(draws,4);assert(uniforms.some(v=>v[0]==="uAtlas"&&v[1]===133&&v[2]===111));
assert(submit(f));assert.equal(owner.snapshot().guards,2);
t=.067;const off=current();assert.equal(off.crt,f.crt);assert(submit(off));s=owner.snapshot();assert.deepEqual([s.monitorUploads,s.crtUploads,s.crtPaints,s.guards],[2,2,1,4],"frozen CRT restored after full monitor overwrite without repaint");
controls.setLoungeTv(true);t=.084;const fire=current();assert.notEqual(fire.crt,off.crt);assert(submit(fire));s=owner.snapshot();assert.deepEqual([s.monitorUploads,s.crtUploads,s.crtPaints,s.guards],[2,3,2,6]);
t=.1;const fire2=current();assert.notEqual(fire2.crt,fire.crt);assert(submit(fire2));assert.equal(owner.snapshot().crtPaints,3);
reduced=true;t=.11;const still=current();assert.equal(still.mon.length,0);assert.equal(compiler.compose(still,{skyScale:1}).commands.length,1);assert(submit(still));s=owner.snapshot();assert.equal(s.monitorSourcePixels,0);assert.equal(s.textureCount,1);assert.equal(s.monitorRevision,null);assert.throws(()=>owner.sampleMonitor(fire2.mon[0],projection,900,760),/uncommitted/);
const before=owner.snapshot();t=.13;const still2=current();assert.equal(still2.crt,still.crt);assert(submit(still2));assert.equal(owner.snapshot().guards,before.guards);
doc.hidden=true;doc.dispatchEvent(new Event("visibilitychange"));owner.park();const parked=owner.snapshot();assert.deepEqual([parked.textureCount,parked.monitorSourcePixels,parked.crtSourcePixels],[0,0,0]);assert.equal(submit(still2),false);assert.equal(owner.snapshot().guards,parked.guards);assert.throws(()=>source.paint(direct,still2.crt),/stale/);
doc.hidden=false;doc.dispatchEvent(new Event("visibilitychange"));const returned=current();assert.notEqual(returned.crt,still2.crt);assert.equal(t,.13);assert(submit(returned));assert.equal(owner.snapshot().monitorSourcePixels,0);
reduced=false;t=.2;assert(seat.startWii([272.5,457.5],0,t,false));const start=t;const phases=[];
for(const phaseTime of [start+.3,start+wiiTiming.boot+.01,start+wiiTiming.ready+.01,start+wiiTiming.ready+2.6]){t=phaseTime;const q=current();assert(submit(q));phases.push(source.snapshot().revision.split(":")[0]);}
assert.deepEqual(phases,["fire","boot","bowling","bowling"]);seat.leave();t+=.1;const next=current();assert.equal(source.snapshot().revision.split(":")[0],"fire");const pre=owner.snapshot();mode="fail-crt";assert.throws(()=>submit(next),/GL upload.*0x502/);s=owner.snapshot();assert.deepEqual([s.textureCount,s.monitorRevision,s.crtSerial,s.monitorUploads,s.crtUploads,s.commits],[0,null,null,pre.monitorUploads,pre.crtUploads,pre.commits]);assert.equal(s.attempts,pre.attempts+2);assert.throws(()=>owner.sampleCRT(next.crt,900,760),/uncommitted/);assert.throws(()=>owner.sampleMonitor(next.mon[0],projection,900,760),/uncommitted/);
mode="ok";assert(submit(next));assert.equal(owner.snapshot().textureCount,1);
t+=.08;const bad=current(),saved=owner.snapshot();mode="lost-crt";assert.throws(()=>submit(bad),/GL upload.*context lost/);s=owner.snapshot();assert.deepEqual([s.monitorUploads,s.crtUploads,s.commits,s.textureCount],[saved.monitorUploads,saved.crtUploads,saved.commits,0]);
assert.equal(writes,0,"user TV storage not overwritten by wake");
owner.dispose();source.dispose();assert.equal(doc.listeners.size,0);assert.equal(textureCreates,textureDeletes);assert(canvases.every(c=>c.width===1&&c.height===1));
globalThis.Path2D=old;
console.log(JSON.stringify({sourceOnly:true,selectedRuntime:false,originalWiiRouteHeld:true,originalContextualVisualHeld:true,physicalTiming:false,monitorPixels:98174,crtReservePixels:5840,worstCombinedProjectedPixels:18529,worstCombinedProjectedBytes:74116,oneTexture:true,atomicMonitorCrtFailure:true,originalPaintTrace:true,sourceSameTimeReturn:true,hiddenZeroChecks:true,originalSeatPhases:phases,bounds,final:owner.snapshot()}));

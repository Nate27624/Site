import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
const stage=process.argv[2]??"fixture/stage";
const manifest=JSON.parse(readFileSync(stage+"/frozen-art-manifest.json","utf8"));
const rows=new Map(manifest.files.map(x=>[x.destination,x]));
const keys=["sky","playerCompact","base-consolidated-0","worldMap"],paths=["assets/layered/sky.webp","test/player-compact.webp","test/base-consolidated-0.webp"];
const pixels=paths.map(x=>rows.get(x).dimensions.reduce((a,b)=>a*b,1)),sumPixels=pixels.reduce((a,b)=>a+b,0),maxPixels=Math.max(...pixels);
const request={fixture:{id:"streaming-source",inputKeys:keys,effects:[],hooks:[]},capabilities:["sprite"]};
class Doc extends EventTarget{hidden=false;set(h){this.hidden=h;this.dispatchEvent(new Event("visibilitychange"));}}
const turn=()=>new Promise(r=>setImmediate(r));
async function waitFor(f){for(let i=0;i<30&&!f();i++)await turn();assert.ok(f());}
function harness({strategy="stream",measureBoot=true,blockSecond=false,corruptLast=false,wrongSize=false}={}){
 const doc=new Doc(),events=[],images=[],uploads=[];let finishSecond,started=0,commits=0,disposed=0;
 function bitmap(path){const [width,height]=rows.get(path).dimensions,im={width:wrongSize?width+1:width,height,closes:0,close(){this.closes++;events.push("close:"+path);}};images.push(im);return im;}
 const registry=createNativeAssetRegistry({stageRoot:"http://127.0.0.1/",manifestURL:"frozen-art-manifest.json",base:"http://127.0.0.1/",hidden:()=>doc.hidden,visibilityTarget:doc,decodeStrategy:strategy,measureBoot,
  async fetchBytes(url){const p=new URL(url).pathname.slice(1);events.push("fetch:"+p);const b=new Uint8Array(readFileSync(stage+"/"+p));if(corruptLast&&p==="test/world.json")b[0]^=1;return b;},
  async decode(bytes,path){started++;events.push("decode:"+path);assert.ok(events.includes("fetch:test/world.json"),"Hash-first inventory must already have all fetches");
   if(blockSecond&&started===2)return await new Promise(resolve=>{finishSecond=()=>resolve(bitmap(path));});
   return bitmap(path);
  }});
 function factory({images,sizes,hidden,deferTextureUploads=false}){
  events.push("factory");assert.equal(hidden(),false);assert.equal(deferTextureUploads,strategy==="stream");
  assert.equal(Object.keys(sizes).length,3);
  if(strategy==="stream")assert.equal(Object.keys(images).length,0);else{assert.equal(Object.keys(images).length,3);for(const k of keys.slice(0,3))uploads.push(k);}
  let committed=!deferTextureUploads;
  return {ok:true,capabilities:["sprite"],uploadSource(key,im){assert.equal(hidden(),false);assert.equal(im.closes,0);assert.equal(committed,false);uploads.push(key);events.push("upload:"+key);return true;},
   finishTextureUpload(){assert.equal(uploads.length,3);commits++;committed=true;events.push("commit");return true;},
   draw(){return committed&&!hidden()},dispose(){disposed++;events.push("dispose");}};
 }
 return {registry,doc,events,images,uploads,factory,finishSecond:()=>finishSecond?.(),stats:()=>({started,commits,disposed})};
}
{
 const h=harness(),a=await h.registry.load(request);
 assert.equal(h.stats().started,0);assert.equal(a.snapshot().bootMetrics.peakDecodedPixels,0);assert.equal(a.snapshot().uploaded,false);
 assert.ok(Array.isArray(a.json("worldMap").layers));
 const b=await a.uploadStreaming(h.factory);assert.equal(b.draw(),true);assert.equal(a.snapshot().uploaded,true);assert.equal(a.snapshot().bootMetrics.peakDecodedPixels,maxPixels);assert.equal(a.snapshot().bootMetrics.liveDecodedPixels,0);
 assert.deepEqual(h.uploads,keys.slice(0,3));assert.equal(h.stats().commits,1);assert.ok(h.images.every(i=>i.closes===1));
 assert.deepEqual(h.events.slice(5),["factory","decode:"+paths[0],"upload:sky","close:"+paths[0],"decode:"+paths[1],"upload:playerCompact","close:"+paths[1],"decode:"+paths[2],"upload:base-consolidated-0","close:"+paths[2],"commit"]);
 a.dispose();
}
{
 const h=harness({strategy:"eager"}),a=await h.registry.load(request);assert.equal(typeof a.uploadStreaming,"undefined");assert.equal(h.stats().started,3);
 assert.equal(a.snapshot().bootMetrics.peakDecodedPixels,sumPixels);assert.equal(a.snapshot().bootMetrics.liveDecodedPixels,sumPixels);const b=a.upload(h.factory);
 assert.equal(b.draw(),true);assert.equal(a.snapshot().bootMetrics.liveDecodedPixels,0);assert.ok(h.images.every(i=>i.closes===1));a.dispose();
}
{
 const h=harness({strategy:"eager",measureBoot:false}),a=await h.registry.load(request);assert.equal("bootMetrics" in a.snapshot(),false);a.upload(h.factory);a.dispose();
}
{
 const h=harness({corruptLast:true});await assert.rejects(h.registry.load(request),/Wrong asset hash/);assert.equal(h.stats().started,0);assert.equal(h.events.includes("factory"),false);
}
{
 const h=harness({blockSecond:true}),a=await h.registry.load(request),p=a.uploadStreaming(h.factory);
 await waitFor(()=>h.stats().started===2);assert.equal(h.uploads.length,1);assert.equal(a.snapshot().uploaded,false);assert.equal(h.images[0].closes,1);
 h.doc.set(true);assert.equal(h.stats().disposed,1);h.finishSecond();await assert.rejects(p,/hidden or closed/);
 assert.equal(h.uploads.length,1);assert.equal(h.stats().commits,0);assert.ok(h.images.every(i=>i.closes===1));assert.equal(a.snapshot().bootMetrics.liveDecodedPixels,0);
}
{
 const h=harness({wrongSize:true}),a=await h.registry.load(request);await assert.rejects(a.uploadStreaming(h.factory),/Decoded asset size mismatch/);assert.equal(h.stats().disposed,1);assert.equal(h.stats().commits,0);assert.equal(h.uploads.length,0);assert.equal(h.images[0].closes,1);
}
console.log(JSON.stringify({passes:6,sourceFixtureOnly:true,eagerPeakNominalDecodedPixels:sumPixels,streamPeakNominalDecodedPixels:maxPixels,hardwarePerformanceMeasured:false}));

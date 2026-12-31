// Source-only exact shared cat adapter test; no GPU/performance qualification.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createProjectedCatLoungeAdapter,PROJECTED_CAT_LOUNGE_CAPS,PROJECTED_CAT_LOUNGE_TEXTURES} from "../labs/world/native-projected-cat-lounge-adapter.js";
import {createNativeSharedLoungePainter} from "../labs/world/native-shared-lounge-painter.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createLoungeCat,petGeometry} from "../labs/world/lounge-cat.js";
import {cushionAt} from "../src/player/interactions/seats.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path),b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),r.sha256);return b;}
const map=JSON.parse(bytes("worldMap"));
const textureSizes=Object.fromEntries(PROJECTED_CAT_LOUNGE_TEXTURES.map(k=>{bytes(k);return [k,rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions];}));
const capabilities=PROJECTED_CAT_LOUNGE_CAPS;
const adapter=createProjectedCatLoungeAdapter({map,textureSizes,capabilities}),source=createNativeSharedLoungePainter({map,textureSizes,capabilities});
const keys=["effect:cat","effect:coffee-table","effect:beanbag","effect:cat-dreams","hook:avatar-locator/sofa"];
function freeze(x){if(x&&typeof x==="object"){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
function frame(t,p,still,bag,menu=false){return freeze(structuredClone({t,petPose:p,sipPose:null,deskPose:null,reduced:still,bagScale:bag,menuOpen:menu,catLayer:!!p&&p.seatKind==="sofa"&&(p.kind==="petting"||p.kind==="seated"||p.kind==="landing"&&p.seated),bagLayer:false,ordinary:!p,band:"front",hand:petGeometry(p,map.boxes.cat,still)}));}
let frames=0,pet=0,seated=0,departing=0,projected=0,right=0,left=0;
function compare(f){
 const out=adapter.paint(f,keys);
 assert.deepEqual(Object.keys(out),keys.slice(0,3));
 assert.deepEqual(out["effect:coffee-table"].commands,source.describe(f,"effect:coffee-table").commands);
 assert.deepEqual(out["effect:beanbag"].commands,source.describe(f,"effect:beanbag").commands);
 const q=out["effect:cat"].commands,d=source.describe(f,"effect:cat");
 const expected=[];
 for(const p of d.passes){
  if(p.kind==="native"){expected.push(...p.commands);continue;}
  assert(["pet-arm","pet-glove-heart"].includes(p.name));
  if(p.source.some(c=>c.alpha>0)){expected.push({kind:"projected-authored-target",key:p.name==="pet-arm"?"cat-pet-arm":"cat-pet-glove-heart",state:f.hand});projected++;}
 }
 assert.deepEqual(q,expected);assert(q.length<=8&&q.length>0);
 for(const c of q.filter(c=>c.kind==="projected-authored-target"))assert.equal(c.state,f.hand);
 const cat=q.findIndex(c=>c.key==="cat"),rider=q.findIndex(c=>c.key==="playerCompact"),arm=q.findIndex(c=>c.key==="cat-pet-arm"),glove=q.findIndex(c=>c.key==="cat-pet-glove-heart");
 assert(cat>=0&&q[cat].parentLocal.length===8);
 if(f.catLayer&&!f.menuOpen){
  assert(rider>=0);assert.equal(q.filter(c=>c.key==="playerCompact").length,1);
  if(f.petPose.side==="right"){assert(rider<cat);if(arm>=0)assert(arm>rider&&arm<cat);right++;}
  else{assert(cat<rider);if(arm>=0)assert(arm>rider);left++;}
  if(glove>=0)assert(glove>cat&&glove>rider&&glove>arm);
 }else assert(rider<0&&arm<0&&glove<0);
 if(f.petPose?.kind==="petting")pet++;
 if(f.petPose?.kind==="seated")seated++;
 if(f.petPose?.kind==="departing")departing++;
 frames++;
}
for(const still of [false,true]){
 for(const target of ["left","right","ordinary-sofa"]){
  const c=createLoungeCat(map.boxes.cat),[x,y,w,h]=map.boxes.cat;
  const ok=target==="ordinary-sofa"?c.sitAt(cushionAt(540,390),[540,390],-.7,0,still,false,[355,304]):c.sit([x+w*(target==="left"?.2:.8),y+h*.5],-.7,0,still);
  assert(ok);let final=null;
  for(let i=0;i<=240;i++){const t=i/60;final=c.update(t);compare(frame(t,final,still,c.bagScale(t)));}
  assert.equal(final.kind,target==="ordinary-sofa"?"seated":"petting");
  compare(frame(4,final,still,c.bagScale(4),true));
  c.move([355,304],4.05,still,1);
  for(let i=0;i<=44;i++){const t=4.05+i/60;compare(frame(t,c.update(t),still,c.bagScale(t)));}
  assert.equal(c.update(5),null);
 }
}
const idle=frame(0,null,false,[1,1]);
assert.deepEqual(adapter.paint(idle,["effect:cat-dreams","hook:avatar-locator/sofa"]),{});
assert.throws(()=>createProjectedCatLoungeAdapter({map,textureSizes,capabilities:["sprite","shape","sprite-parent-clip"]}),/capability/);
assert.throws(()=>adapter.paint({...idle},["effect:cat"]),/Immutable/);
assert.throws(()=>adapter.paint(freeze({...structuredClone(idle),sipPose:{}}),["effect:coffee-table"]),/HOLD mug/);
assert.throws(()=>adapter.paint(freeze({...structuredClone(idle),bagLayer:true}),["effect:beanbag"]),/HOLD beanbag/);
assert.throws(()=>adapter.paint(freeze({...structuredClone(idle),petPose:{wii:{}}}),["effect:cat"]),/HOLD conflicting/);
assert(frames===1722&&pet>500&&seated>200&&departing>0&&projected>1000&&right>0&&left>0);
console.log(JSON.stringify({frames,pet,seated,departing,projected,right,left,sourceOnly:true,fullLoungeQualified:false}));

import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createPondNativeProvider} from "../labs/world/pond-native-provider.js";
import {drawPondFrogFlight} from "../src/rooms/pond/frog.js";
import {createNativePath,createNativeVectorRecorder} from "../labs/world/native-vector-recorder.js";
import {worldPaintHelpers} from "../labs/world/paint-helpers.js";
import {parseNativeClipPath} from "../labs/world/native-shelf-clip.js";
import {FROG_BOX,recordFrogFlight,compileFrogFlightSource,frogButtMiterOutline,frogSourceSlots} from "../labs/world/native-frog-source.js";
const root="labs/world/art/frozen-c75/",manifest=JSON.parse(fs.readFileSync(root+"full-world-manifest.json"));
function bytes(dest){const r=manifest.files.find(x=>x.destination===dest);assert(r,dest);const b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),r.sha256);return b}
const map=JSON.parse(bytes("test/world.json")),meta=JSON.parse(bytes("test/pond/pond.json")),mask=new Uint8Array(bytes("test/pond/water-hit.bin"));
for(const [k,w,h] of [["frog-perched.png",40,36],["frog-rock.png",40,36]]){const b=bytes("test/"+k);assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);}
// Default literal painter path capture uses normal Path2D constructor as
// supplied by this source-only harness, not a changed production default.
globalThis.Path2D=createNativePath;
const point=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
function reference(phase){const g=createNativeVectorRecorder();g.lineCap="butt";g.lineJoin="miter";g.save();g.translate(349,526);drawPondFrogFlight(g,phase,worldPaintHelpers(g));g.restore();return g.finish()}
function near(a,b){assert(Math.abs(a-b)<1e-10,[a,b])}
function compareStroke(c,edges){const p=c.ops.map(q=>q.args),r=c.lineWidth/2,outline=frogButtMiterOutline(p,c.lineWidth);assert.equal(outline.length,6);
 // Endpoint offsets perpendicular to original segments; miter intersection
 // has distance r from both incoming/outgoing original lines.
 for(const [at,seg,sign] of [[0,0,1],[1,0,1],[1,1,1],[2,1,1],[3,1,-1],[4,1,-1],[4,0,-1],[5,0,-1]]){const a=p[seg],b=p[seg+1],d=[b[0]-a[0],b[1]-a[1]],len=Math.hypot(...d),v=[outline[at][0]-a[0],outline[at][1]-a[1]];near((d[0]*v[1]-d[1]*v[0])/len,sign*r);}
 for(const [at,seg,base] of [[0,0,0],[5,0,0],[2,1,2],[3,1,2]]){const a=p[seg],b=p[seg+1],v=outline[at],z=p[base];near((b[0]-a[0])*(v[0]-z[0])+(b[1]-a[1])*(v[1]-z[1]),0);}
 assert.deepEqual(edges.map(e=>e.from),outline.map(p=>point(c.matrix,p)));
}
let maxCommands=0,maxPaths=0,phases=0,strokeFrames=0,shapeFrames=0;
const times=[...Array.from({length:1281},(_,i)=>i/1000),.12-Number.EPSILON,.12+Number.EPSILON,.7-Number.EPSILON,.7+Number.EPSILON,.7+.58*.18-Number.EPSILON,.7+.58*.18+Number.EPSILON,1.28];
for(const phase of times){const r=compileFrogFlightSource(phase),literal=reference(phase);assert.deepEqual(recordFrogFlight(phase),literal);assert.deepEqual(r.original,literal);assert(Object.isFrozen(r.commands));phases++;maxCommands=Math.max(maxCommands,r.commands.length);
 if(!literal.length){assert.equal(r.commands.length,0);continue}assert.deepEqual(r.commands[0],{kind:"clip-push",scope:{rect:[...FROG_BOX]}});assert.equal(r.commands.at(-1).kind,"clip-pop");let i=1,n=0;
 for(const c of literal){if(c.kind==="shape"){assert.deepEqual(r.commands[i++],c);shapeFrames++;continue}
  const [push,fill,pop]=r.commands.slice(i,i+3);i+=3;n++;assert.equal(push.kind,"clip-push");assert.equal(pop.kind,"clip-pop");assert.equal(fill.alpha,c.alpha);assert.deepEqual(fill.matrix,c.matrix);
  const edges=push.scope.paths[0].segments[0];if(c.paint==="stroke"){compareStroke(c,edges);strokeFrames++;assert.equal(fill.color,c.color)}else{assert.deepEqual(edges.map(e=>e.from),parseNativeClipPath(c.svg)[0].map(e=>point(c.matrix,e.from)));if(c.gradient)assert.deepEqual(fill.gradient,{start:c.gradient.start,end:c.gradient.end,stops:c.gradient.stops});else assert.equal(fill.color,c.color);}
  for(const e of edges){assert(e.from.every(Number.isFinite));assert(e.to.every(Number.isFinite));}
 }
 assert.equal(i,r.commands.length-1);maxPaths=Math.max(maxPaths,n);
}
const make=()=>createPondNativeProvider(map,mask,meta.mask.bankBox),p=make(),at=(a,t,reduced=false)=>a.update({time:t,visible:true,reduced}),hit=[435,594],turtle=[130,496],trusted={trusted:true,primary:true,visible:true};
const initial=frogSourceSlots(map,at(p,0).actors);assert.equal(initial.frog,"frogPerched");assert.equal(p.ownerAt(hit),"frog");assert.equal(p.ownerAt(turtle),"turtle");assert.equal(p.activateOwned("pond",hit,0,trusted),false);assert.equal(p.activateOwned("frog",hit,0,{...trusted,trusted:false}),false);assert.equal(p.activateOwned("frog",hit,0,trusted),true);
for(const t of [0,.03,.12,.45,.7-Number.EPSILON,.7,.704,.84,1.1,1.28]){const a=at(p,t).actors,s=frogSourceSlots(map,a);assert.equal(s.frog,"frogRock");assert.equal(s.flight.length>0,t<.7);if(t<.7)assert.equal(s.splash.length,0);else assert.equal(s.flight.length,0);assert.equal(a.frog.active,t<1.28);if(a.frog.active)assert.equal(a.frog.phase,t);}
// Priority still consumes frog hit after the one-shot; it does not restart
// or fall through to pond feed. Turtle's own toggling cannot reset it.
assert.equal(p.activateOwned("frog",hit,2,trusted),true);assert.equal(frogSourceSlots(map,at(p,2).actors).frog,"frogRock");assert.equal(at(p,2).actors.frog.active,false);assert.equal(p.activateOwned("turtle",turtle,2,trusted),true);assert.equal(at(p,2.4).actors.turtle.active,true);assert.equal(p.activateOwned("turtle",turtle,2.4,trusted),true);assert.equal(at(p,3.5).actors.frog.active,false);
const reduced=make();at(reduced,0,true);assert.equal(reduced.activateOwned("frog",hit,0,{...trusted,reduced:true}),true);const still=frogSourceSlots(map,at(reduced,0,true).actors);assert.equal(still.frog,"frogRock");assert.deepEqual(still.flight,[]);assert.deepEqual(still.splash,[]);
assert.equal(p.update({time:4,visible:false}),null);assert.equal(frogSourceSlots(map,at(p,4).actors).frog,"frogRock");
console.log(JSON.stringify({sourceOnly:true,actualPondProvider:true,phases,maxCommands,maxPaths,strokeFrames,shapeFrames,staticAssetsVerified:true,staticAtlasTestedSeparately:true,actualGL:false,physicalFPS:false}));

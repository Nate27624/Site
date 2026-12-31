// Standalone diagnostic entry; serve from exact staged /test/, never production.
// Bundle this module with existing esbuild source workflow to /test/gpu-slice-entry.js.
import {createNativeSlice,slicePreflight,sliceCommands,ROI} from "./native-gpu-slice.js";
import {createPlayerHeading,drawHeading} from "./player-atlas.js";
import {createWorldDrive} from "./player-drive.js";
import {activeDepth,prepareDepthOcclusion} from "./depth-occlusion.js";
import {paintWindmillAtlas} from "./exterior-atlas.js";
import {paintInBox} from "./painter-slots.js";
import {createRoomClock} from "../../src/engine/animation/room-clock.js";
const assetPins={
 sky:["../assets/layered/sky.webp","89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458"],
 "base-0":["base-0.webp","175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1"],
 "base-consolidated-0":["base-consolidated-0.webp","9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"],
 exteriorAtlas:["exterior-atlas.png","4bdc08aefaf1a698d2ec07b256b069e09fe3bdccef32107f1f6d7aeba2583d45"],
 playerCompact:["player-compact.webp","d7d1c69c335ebcbf88492f5157c69a919bb04028404efef59608b16ce9994c4f"]
};
const assertVisible=(signal)=>{if(document.hidden||signal?.aborted)throw Error("hidden or aborted during boot");};
async function bytes(path,sha,signal){
 assertVisible(signal);
 const res=await fetch(path,{signal});if(!res.ok)throw Error(path+" unavailable");
 const data=await res.arrayBuffer();assertVisible(signal);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),v=>v.toString(16).padStart(2,"0")).join("");
 if(hash!==sha)throw Error("Unpinned asset "+path);
 assertVisible(signal);return data;
}
async function image(path,sha,signal){
 const data=await bytes(path,sha,signal);assertVisible(signal);
 const uri=URL.createObjectURL(new Blob([data],{type:path.endsWith(".png")?"image/png":"image/webp"}));
 try{const im=new Image();im.src=uri;await im.decode();assertVisible(signal);return im;}
 finally{URL.revokeObjectURL(uri);}
}
export function sliceProjection(w,h,dpr){
 const d=Math.min(dpr,Math.sqrt(2100000/Math.max(1,w*h)));
 const bw=Math.max(1,Math.floor(w*d)),bh=Math.max(1,Math.floor(h*d));
 const unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862);
 const left=(w-1344*unit)/2,top=(h-756*unit)/2;
 return {width:bw,height:bh,unit,left,top,project:[bw/w*unit,bh/h*unit,bw/w*left,bh/h*top],skyScale:Math.max(w/1344,h/756)/unit};
}
export function canvasOracle(canvas,sprites,map){
 const g=canvas.getContext("2d",{alpha:false});
 let frames=0;
 return {ok:true,draw(frame,project){
   const cmds=sliceCommands(map,frame); // same support/fail-closed contract
   const [sx,sy,ox,oy]=project;
   const l=Math.max(0,Math.floor(sx*ROI[0]+ox)),r=Math.min(canvas.width,Math.ceil(sx*(ROI[0]+ROI[2])+ox));
   const t=Math.max(0,Math.floor(sy*ROI[1]+oy)),b=Math.min(canvas.height,Math.ceil(sy*(ROI[1]+ROI[3])+oy));
   if(l>=r||t>=b)throw Error("ROI not visible");
   g.save();
   g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(l,t,r-l,b-t);g.clip();
   g.fillStyle="#101829";g.fillRect(l,t,r-l,b-t);
   g.setTransform(sx,0,0,sy,ox,oy);
   for(const cmd of cmds.slice(0,3)){const [x,y,x1,, ,y2]=cmd.quad;g.drawImage(sprites[cmd.key],x,y,x1-x,y2-y);}
   paintInBox(g,map.boxes.windmill,110,144,()=>paintWindmillAtlas(g,sprites.exteriorAtlas,map.exterior.tiles,frame.reduced?0:Math.floor(frame.t*30)/30));
   if(frame.point)drawHeading(g,{atlas:sprites.playerCompact,compactEntries:map.playerCompact.entries.headings},frame.point,frame.heading,frame.t,!frame.reduced);
   g.restore();frames++;return true;
 },snapshot:()=>({frames}),dispose(){canvas.width=canvas.height=1;}};
}
// Own route only; do not combine with the production renderer. Both arms use
// equal fixture/event/clock state; fixed visual calls and timed RAF separate.
export async function createSliceEntry(canvas,{arm="canvas",fixed=false,signal,sharedState=null,report=()=>{}}={}){
 assertVisible(signal);
 if(!["gpu","canvas"].includes(arm))throw Error("Unknown arm");
 const early=arm==="gpu"?slicePreflight(canvas):null;
 if(early&&!early.ok)return early; // hardware gate before any asset I/O
 let engine=null;
 let earlyClosed=false;
 const cleanupEarly=()=>{if(early&&!earlyClosed){earlyClosed=true;early.gl.getExtension("WEBGL_lose_context")?.loseContext();}};
 signal?.addEventListener("abort",cleanupEarly,{once:true});
 try{
   const m=JSON.parse(new TextDecoder().decode(await bytes("world.json","2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",signal)));
   const raw=await bytes("world-depth-alpha.bin","86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25",signal);
   const sprites=Object.fromEntries(await Promise.all(Object.entries(assetPins).map(async ([k,[path,sha]])=>[k,await image(path,sha,signal)])));
   assertVisible(signal);
   const depthData=prepareDepthOcclusion(m.depthOcclusion,new Uint8Array(raw));
   const state=sharedState??{heading:createPlayerHeading(),clock:createRoomClock(),point:null,moves:0};
   const {heading,clock}=state,drive=createWorldDrive(m),pref=matchMedia("(prefers-reduced-motion: reduce)");
   let proj=null,point=state.point,raf=0,moves=state.moves,closed=false;
   function resize(){assertVisible(signal);proj=sliceProjection(innerWidth,innerHeight,devicePixelRatio);if(canvas.width!==proj.width)canvas.width=proj.width;if(canvas.height!==proj.height)canvas.height=proj.height;}
   resize();
   engine=arm==="gpu"?createNativeSlice(canvas,sprites,m,{preflight:()=>early,onLost:()=>{stop();report({status:"context-lost"});}}):canvasOracle(canvas,sprites,m);
   if(!engine.ok){signal?.removeEventListener("abort",cleanupEarly);cleanupEarly();return engine;}
   function move(p){if(point)heading.steer(p[0]-point[0],p[1]-point[1]);point=p;state.point=p;}
   function pointer(e){if(document.hidden||fixed)return;if(e.isTrusted)state.moves=++moves;move([(e.clientX-proj.left)/proj.unit,(e.clientY-proj.top)/proj.unit]);}
   function leave(){point=null;state.point=null;}
   function step(ms,p=undefined){
     if(closed||document.hidden)return false;
     if(p!==undefined){if(p===null)leave();else move(p);}
     const before=clock.time,t=clock.advance(ms,false);
     heading.step(t-before,!pref.matches);
     const pose=drive.update(point,t,proj.unit,!pref.matches);
     const active=point?activeDepth(depthData,point,proj.unit):[];
     return engine.draw({t,reduced:pref.matches,point,heading:heading.angle,drive:pose,depth:active,band:"front",skyScale:proj.skyScale},proj.project);
   }
   function tick(ms){try{step(ms);raf=requestAnimationFrame(tick);}catch(e){stop();report({status:"unsupported-or-error",error:String(e)});}}
   function stop(){
     if(closed)return;closed=true;cancelAnimationFrame(raf);canvas.removeEventListener("pointermove",pointer);canvas.removeEventListener("pointerleave",leave);
     removeEventListener("resize",resize);
     signal?.removeEventListener("abort",cleanupEarly);
     engine.dispose(arm==="gpu");for(const key of Object.keys(sprites))delete sprites[key];
   }
   function snapshot(){return {...engine.snapshot(),moves,clock:clock.time,backing:canvas.width*canvas.height,closed};}
   canvas.addEventListener("pointermove",pointer);canvas.addEventListener("pointerleave",leave);addEventListener("resize",resize);
   clock.resetLast(fixed?clock.last===-1?0:clock.last:performance.now());
   if(!fixed)raf=requestAnimationFrame(tick);
   else if(signal?.aborted){stop();throw Error("Aborted fixed entry");}
   function pose(p,t,angle){
     if(!fixed||closed||document.hidden||!Number.isFinite(t))throw Error("Fixed pose mode only");
     point=state.point=p;drive.reset();heading.set(angle);clock.time=t;
     const d=drive.update(p,t,proj.unit,!pref.matches),active=p?activeDepth(depthData,p,proj.unit):[];
     return engine.draw({t,reduced:pref.matches,point:p,heading:angle,drive:d,depth:active,band:"front",skyScale:proj.skyScale},proj.project);
   }
   return {ok:true,step,pose,snapshot,stop,sharedState:state,projection:()=>proj};
 }catch(e){signal?.removeEventListener("abort",cleanupEarly);engine?.dispose?.(true);cleanupEarly();return {ok:false,reason:String(e)};}
}

// Controller for one test document/tab. A new context is never created on
// the old surface after a park; saved simulation state remains plain JS.
export function createSliceLifecycle({
 hidden=()=>document.hidden,
 subscribe=fn=>{document.addEventListener("visibilitychange",fn);return()=>document.removeEventListener("visibilitychange",fn);},
 freshCanvas,retireCanvas=canvas=>{canvas.width=canvas.height=1;},
 open=(canvas,opts)=>createSliceEntry(canvas,opts),options={},report=()=>{}
}){
 let active=null,pending=null,sharedState=null,closed=false,epoch=0;
 let created=0,parks=0,lastSnapshot=null,lastFailure=null;
 function retire(slot){
   if(!slot||slot.retired)return;slot.retired=true;
   retireCanvas(slot.canvas);
 }
 function park(){
   epoch++;
   if(active){lastSnapshot=active.entry.snapshot();sharedState=active.entry.sharedState;active.entry.stop();retire(active);active=null;parks++;}
   if(pending){const old=pending;pending=null;old.abort.abort();retire(old);}
   report({status:"parked",snapshot:lastSnapshot});
 }
 function reconcile(){
   if(closed)return Promise.resolve(false);
   if(hidden()){park();return Promise.resolve(false);}
   if(active)return Promise.resolve(true);
   if(lastFailure)return Promise.resolve(false); // explicit new fixture required
   if(pending)return pending.promise;
   const id=++epoch,abort=new AbortController(),canvas=freshCanvas();
   const slot={id,abort,canvas,retired:false,promise:null};created++;pending=slot;
   // Start on a microtask, allowing hide/close before entering open().
   slot.promise=(async()=>{
     let entry=null;
     try{
       await Promise.resolve();
       if(closed||hidden()||abort.signal.aborted||epoch!==id)return false;
       entry=await open(canvas,{...options,sharedState,signal:abort.signal,report(msg){
         if(epoch===id&&["context-lost","unsupported-or-error"].includes(msg?.status)){
           lastFailure=msg.error??msg.status;park();
         }
         report(msg);
       }});
       if(closed||hidden()||abort.signal.aborted||epoch!==id){
         entry?.stop?.();return false;
       }
       if(!entry?.ok){lastFailure=entry?.reason??"unknown";report({status:"unavailable",reason:lastFailure});return false;}
       active={...slot,entry};sharedState=entry.sharedState;lastFailure=null;
       report({status:"active"});return true;
     }catch(e){entry?.stop?.();if(epoch===id&&!closed&&!hidden()&&!abort.signal.aborted){lastFailure=String(e);report({status:"unavailable",reason:lastFailure});}return false;}
     finally{
       if(pending===slot)pending=null;
       if(active?.id!==id)retire(slot);
     }
   })();
   return slot.promise;
 }
 const unsub=subscribe(()=>{void reconcile();});
 return {reconcile,get active(){return active?.entry??null;},snapshot(){return {created,parks,active:!!active,pending:!!pending,closed,lastFailure,lastSnapshot,entry:active?.entry.snapshot()??null};},close(){if(closed)return;closed=true;unsub();park();}};
}
// Real standalone route: blank holder pre-exists, fresh canvas only on visible.
// The harness never automatically retries an unavailable GPU backend.
export function attachSliceFixture(holder,{arm="canvas",fixed=false,report=()=>{}}={}){
 if(holder.childElementCount)throw Error("Fixture holder must be empty");
 return createSliceLifecycle({freshCanvas(){const c=document.createElement("canvas");c.style.cssText="width:100vw;height:100vh;display:block";holder.replaceChildren(c);return c;},
   retireCanvas(c){c.width=c.height=1;c.remove();},options:{arm,fixed},report});
}

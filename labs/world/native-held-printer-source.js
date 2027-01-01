// SOURCE-ONLY printer prerequisite. No entry, assembly, backend or actual
// writer selects this owner. The exact original underlayer exclusion, raster
// parity and real trusted ingress/UI authority remain mandatory separate holds.
import {registerWorkshopPrinter} from "../../src/rooms/workshop/workshop-printer-view.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintInBox} from "./painter-slots.js";
import {spriteHit} from "./sprite-hit.js";
import {planProjectedTarget} from "./native-projected-actor-owner.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
import {claimHeldPrinterMaskLease} from "./native-asset-registry.js";
import {CRT_MAX_PROJECTION} from "./native-persistent-screen-batch.js";

const F=Object.freeze,box=F([974.984375,577,81,105]),size=F([81,105]),maskSHA="f46cdd05700f6f5652e62dc0fa3ec4ce49492e2477d8bea98027e9f9feba611a",same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const need=(v,msg)=>{if(!v)throw Error("HOLD printer source: "+msg);};
export const HELD_PRINTER_SOURCE_CAP=F({hz:20,maxWidth:115,maxHeight:147,maxPixels:16905,maxRgbaBytes:67620,maxActiveBytesPerSecond:1352400,normalRoute:false,actualGpuWriter:false,underlayerRasterQualified:false});
export function heldPrinterProjection(map,measurement){
 need(same(map?.boxes?.printer,box)&&same(map?.printerMask?.size,size)&&map.printerMask.sha256===maskSHA,"exact authored box/mask");
 const m=measurement,expected=measurePrivateBootView({w:m?.view?.w,h:m?.view?.h,dpr:m?.dpr,visual:m?.visual});
 need(m.key===expected.key&&same(m.view,expected.view),"foreign measured view");
 const p=expected.view.projection,[x,y,w,h]=box;
 need(p[0]<=CRT_MAX_PROJECTION+1e-12&&p[1]<=CRT_MAX_PROJECTION+1e-12,"projection cap");
 const plan=planProjectedTarget([x,y,x+w,y+h],p,{maxWorldWidth:w,maxWorldHeight:h,apron:2,maxDim:147,maxTargetPixels:HELD_PRINTER_SOURCE_CAP.maxPixels});
 need(plan.rect[2]<=115&&plan.rect[3]<=147,"exact independent printer scratch dimensions");
 return F({...plan,projection:F([...p]),viewKey:m.key,bytes:plan.pixels*4});
}
// maskBytes is a source fixture copy only, NOT a runtime accepted input token.
// No asset registry brand, no arbitrary live source claim, no entry wiring.
function createSource({map,maskBytes,leasePort=null,context:g,control,storage}){
 need(same(map?.boxes?.printer,box)&&same(map?.printerMask?.size,size)&&map.printerMask.sha256===maskSHA&&(leasePort!==null||maskBytes instanceof Uint8Array&&maskBytes.length===8505)&&g&&control&&storage?.getItem&&storage?.setItem,"exact source fixture dependencies");
 const mask=leasePort?null:new Uint8Array(maskBytes),motion={checked:true},reduce={matches:false},exactFrame=!!leasePort;
 let sourceLease=leasePort;
 let current=null,clock=null,frame=null,descriptor=null,knob=null,paint=null,closed=false,parked=false,revision=-1,emitted=0,ink=0,epoch=0,reviewKey=null;
 const ui=registerWorkshopPrinter({
  heldOwner:true,heldDetachedStatus:exactFrame,jobStorage:storage,jobClock:()=>{need(clock,"source clock absent");return clock.wallMs;},
  labPart(id,label,host,crop,outline,anim){need(!paint&&id==="lab-core"&&same(host,[975,577,81,105])&&same(crop,[340,69,106,148])&&typeof anim.effect==="function","exact original registration");paint=anim.effect;},
  getContext:()=>g,lookup:id=>{need(id==="layered-lab-core","foreign original control");return control;},
  motion,reduce,requestRepaint:()=>{},halo:(...args)=>paintRadialHalo(g,...args),...worldPaintHelpers(g)
 });
 need(paint,"missing original source painter");
 function park(){if(closed)return;current=null;descriptor=null;knob=null;reviewKey=null;parked=true;epoch++;ui.closePrinterStatus();}
 function assertSource(){if(!sourceLease)return;try{sourceLease.assertActive();}catch(e){park();throw e;}}
 function assertReplaceable(){need(exactFrame&&!closed&&parked&&!current,"replacement only in held parked generation");need(sourceLease.isRevoked()===true,"old exact source lease remains active");}
 function replaceSource(next){assertReplaceable();next.assertActive();sourceLease=next;epoch++;knob=null;reviewKey=null;}
 function advance(c){
  need(!closed&&c&&Number.isSafeInteger(c.revision)&&c.revision>revision&&Number.isFinite(c.t)&&c.t>=0&&Number.isFinite(c.wallMs)&&c.wallMs>0&&typeof c.reduced==="boolean"&&typeof c.visible==="boolean","one actual runtime-shaped clock revision");
  need(!clock||c.t>=clock.t,"scene time regression");
  revision=c.revision;clock=F({...c});
  if(!c.visible){if(!parked)park();return null;}
  assertSource();parked=false;reduce.matches=c.reduced;frame=F({...ui.readPrinterFrame()});const d=ui.describePrinterFrame(frame);
  ui.updatePrinterStatus(frame);
  descriptor=F({...d});current=F({clock,frame,descriptor,epoch});
  knob=null;return current;
 }
 function plan(measurement){
  need(!closed&&!parked&&current,"no active current source frame");
  assertSource();const p=heldPrinterProjection(map,measurement),still=current.descriptor.done||current.clock.reduced;
  // Proposed source sampling cap, not original continuous interpolation:
  // never claim equal full-frame motion between samples. A new projection,
  // restore, or changed still layer has its own explicitly bounded repaint.
  const key=JSON.stringify([p.viewKey,epoch,still,still?current.frame.index:null,still?current.descriptor.layer:null,still?current.descriptor.done:null,still?null:exactFrame?[current.clock.t,current.frame.index,current.descriptor.layer,current.descriptor.done]:Math.floor(current.clock.t*20)]);
  if(key===reviewKey||knob)return null;
  const token=F({plan:p,revision:current.clock.revision,epoch,time:current.clock.t,source:current,maxBytes:p.bytes,scope:"held-source-only"});
  knob={token,key};return token;
 }
 function consume(token){
  need(!closed&&!parked&&knob?.token===token&&token.source===current&&token.revision===revision&&token.epoch===epoch,"stale/foreign/replayed source plan");
  assertSource();const key=knob.key;knob=null;
  const p=token.plan;
  try{
   g.reset();g.setTransform(p.local[0],0,0,p.local[1],p.local[2],p.local[3]);
   // Original world.js printer.js wrapper, including full authored actor clip.
   paintInBox(g,box,81,105,()=>{
    g.lineJoin=g.lineCap="round";g.scale(81/106,105/148);g.translate(-340,-69);
    paint(current.clock.t,Infinity,()=>{},{frame:current.frame,updateUI:false});
   });
  }catch(e){park();throw e;}
  reviewKey=key;emitted++;ink+=p.bytes;return F({revision,epoch,bytes:p.bytes,painted:true,sourceOnly:true});
 }
 function retire(){if(closed)return;park();frame=null;descriptor=null;}
 return F({advance,plan,consume,retire,replaceSource,assertReplaceable,dispose(){if(closed)return;retire();closed=true;mask?.fill(0);sourceLease=null;ui.dispose();},
  // Diagnostic mask witness only: runtime route remains HOLD. No action,
  // no trust booleans accepted, no externally triggered original UI.
  originalMaskHit(point,unit){need(!closed&&Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)&&Number.isFinite(unit)&&unit>0,"invalid diagnostic mask point");assertSource();return sourceLease?sourceLease.hit(point,unit):spriteHit(mask,size,box,point,unit);},
  snapshot:()=>F({current,closed,parked,emitted,plannedBytes:ink,scope:"source-only",sampling:exactFrame?"exact-current-frame":"proposed-20hz",actualRouteHeld:true,actualRasterHeld:true,underlayerHeld:true})});
}

// Legacy operation-log fixture only; no claim that caller bytes are verified.
export function createHeldPrinterSource({map,maskBytes,context,control,storage}){
 const {replaceSource,assertReplaceable,...port}=createSource({map,maskBytes,context,control,storage});return F(port);
}
// Exact registry-issued source. No shape/bytes callback can substitute for the
// private token or exact map. The registry owns bytes for its generation;
// room owns original document job and retires/rebinds only the private lease.
export function createLeasedHeldPrinterSource({assets,...options}){
 const map=assets.json("worldMap"),lease=claimHeldPrinterMaskLease(assets.heldPrinterMaskLease,map);
 const {replaceSource,assertReplaceable,...port}=createSource({...options,map,maskBytes:null,leasePort:lease});
 return F({...port,rebind(next){
  const exact=next.json("worldMap");need(same(exact,map),"recovery authored map mismatch");
  assertReplaceable();
  const replacement=claimHeldPrinterMaskLease(next.heldPrinterMaskLease,exact);replaceSource(replacement);
 }});
}

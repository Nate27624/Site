// Checkout-only, loopback actual Chromium source oracle for original printer
// model artwork. Canvas is allowed only in this offline fixture, not runtime.
import {registerWorkshopPrinter as reference} from "../../src/rooms/workshop/workshop-printer-reference.js";
import {registerWorkshopPrinter as candidate} from "../../src/rooms/workshop/workshop-printer-view.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
const params=new URLSearchParams(location.search);
if(params.get("fixture")!=="1"||params.get("correctnessOnly")!=="1"||location.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Loopback-only source oracle");
const STORAGE="personalrealm.workshop-print.v1",BASE=1000000000,DURATIONS=[34,42,28,37,39,41].map(x=>x*60000);
const names=["Robot","Rocket","Koi","Planter","Gem","Planet"],W=106,H=148;
const source=[340,69,106,148],cell=[36,32],anchor=[-18,-28];
const phases=[[0,0],[.01,.13],[.15,1.02],[.4,3.5],[.73,5.2],[.999,9.3],[1,12],[1.2,13]];
const status=document.querySelector("#status"),scratch=document.querySelector("#scratch");
function assert(p,m){if(!p)throw Error(m)}
function canvas(w,h,opaque=false){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{alpha:!opaque});assert(g,"Native Canvas unavailable");if(opaque){g.fillStyle="#172c38";g.fillRect(0,0,w,h)}return {c,g}}
function encode(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
const rgba=(g,w,h)=>encode(g.getImageData(0,0,w,h).data);
function storage(index){let value=JSON.stringify({index,start:BASE});return {getItem:()=>value,setItem:(key,v)=>{assert(key===STORAGE,"Unexpected job storage");value=v}}}
let now=BASE;
function fakeTime(fn){const saved=Date.now;Date.now=()=>now;try{return fn()}finally{Date.now=saved}}
function setup(register,index,still,modelPainter=null){
 const control=document.createElement("button");scratch.append(control);let effect=null,g=null;
 const before=new Set(document.querySelectorAll("#printer-status"));
 const routed={
  labPart(id,label,box,rect,outline,anim){assert(id==="lab-core"&&box.join(",")==="975,577,81,105"&&rect.join(",")===source.join(","),"Wrong original printer registration");effect=anim.effect},
  getContext:()=>g,lookup:()=>control,motion:{checked:true},reduce:{matches:still},requestRepaint(){},halo:(...a)=>paintRadialHalo(g,...a),
  ...Object.fromEntries(["oval","path","ramp"].map(k=>[k,(...a)=>worldPaintHelpers(g)[k](...a)]))
 };
 if(register===candidate)Object.assign(routed,{jobStorage:storage(index),jobClock:()=>now,modelPainter});
 const result=register(routed);assert(effect,"Missing original printer effect");
 const outputs=[...document.querySelectorAll("#printer-status")].filter(x=>!before.has(x));
 const dispose=()=>{result.dispose?.();for(const x of outputs)x.remove();control.remove()};
 return {result,control,dispose,set(g0){g=g0},paint(g0,t,offset=[-340,-69]){g=g0;g.save();g.translate(...offset);g.lineJoin=g.lineCap="round";effect(t,Infinity,()=>{});g.restore();return {...control.dataset,aria:control.getAttribute("aria-label")}}};
}
async function makeAtlas(){
 const atlas=canvas(216,32),models=[];
 for(let i=0;i<6;i++){
  const sourceCanvas=canvas(64,64),a=setup(candidate,i,false);
  sourceCanvas.g.translate(32,32);sourceCanvas.g.lineJoin=sourceCanvas.g.lineCap="round";a.set(sourceCanvas.g);a.result.paintModel(i);a.dispose();
  const pixels=sourceCanvas.g.getImageData(0,0,64,64).data;let l=64,t=64,r=0,b=0,nonzero=0,outside=0;
  for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(pixels[(y*64+x)*4+3]){nonzero++;l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);if(x<14||x>=50||y<4||y>=36)outside++}
  assert(nonzero>0&&outside===0,"Native model crop loses author artwork: "+i);
  atlas.g.drawImage(sourceCanvas.c,14,4,36,32,i*36,0,36,32);
  models.push({index:i,name:names[i],sourceBounds:[l-32,t-32,r-32,b-32],nonzero,outside,originalRGBA:rgba(sourceCanvas.g,64,64),width:64,height:64});
 }
 const png=atlas.c.toDataURL("image/png"),im=new Image();im.src=png;await im.decode();assert(im.width===216&&im.height===32,"Wrong native atlas decode");
 const decoded=canvas(216,32);decoded.g.drawImage(im,0,0);
 return {im,modelProof:{png:png.split(",")[1],rgba:rgba(atlas.g,216,32),decodedRGBA:rgba(decoded.g,216,32),width:216,height:32,cell,anchor,models}};
}
async function main(){
 const atlas=await makeAtlas(),savedToken=localStorage.getItem(STORAGE);
 // Literal reference uses original wall clock/localStorage. Isolate on this
 // loopback-only fixture origin, restore its previous localStorage afterward.
 const sets=[];
 try{
  for(let index=0;index<6;index++)for(const still of [false,true]){
   now=BASE;localStorage.setItem(STORAGE,JSON.stringify({index,start:BASE}));
   const A=setup(reference,index,still),B=setup(candidate,index,still),C=setup(candidate,index,still,(i,g)=>g.drawImage(atlas.im,i*36,0,36,32,...anchor,36,32));
   fakeTime(()=>A.paint(canvas(W,H).g,0));B.paint(canvas(W,H).g,0);C.paint(canvas(W,H).g,0);
   sets.push({index,still,A,B,C});
  }
 }finally{if(savedToken===null)localStorage.removeItem(STORAGE);else localStorage.setItem(STORAGE,savedToken)}
 const cases=[];
 for(const s of sets)for(const [fraction,time]of phases)cases.push({model:s.index,still:s.still,fraction,time});
 function capture(index){
  const c=cases[index];assert(c,"Unexpected case");const s=sets.find(x=>x.index===c.model&&x.still===c.still);
  now=BASE+DURATIONS[c.model]*c.fraction;const pixels={},states={};
  for(const [k,author]of [["reference",s.A],["default",s.B],["atlas",s.C]]){
   const T=canvas(W,H),O=canvas(W,H,true);
   const act=()=>{states[k]=author.paint(T.g,c.time);assert(JSON.stringify(author.paint(O.g,c.time))===JSON.stringify(states[k]),"Native state changed on opaque sample")};
   if(k==="reference")fakeTime(act);else act();
   pixels[k]=rgba(T.g,W,H);pixels[k+"Opaque"]=rgba(O.g,W,H);
  }
  assert(states.reference.printModel===names[c.model],"Reference changed active document print");
  return {case:c,states,width:W,height:H,pixels};
 }
 window.__printerOracle=Object.freeze({ready:true,fixtureOnly:true,softwareCorrectnessOnly:true,physicalPerformanceVerified:false,dpr:devicePixelRatio,cases,modelProof:atlas.modelProof,capture});
 status.textContent="Native printer source oracle ready";
}
main().catch(e=>{window.__printerOracleError=String(e);status.textContent="HOLD "+String(e);console.error(e)});

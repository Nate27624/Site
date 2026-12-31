// Checkout-only, loopback actual Chromium source oracle for original printer
// model artwork. Canvas is allowed only in this offline fixture, not runtime.
import {registerWorkshopPrinter as reference} from "../../src/rooms/workshop/workshop-printer-reference.js";
import {registerWorkshopPrinter as candidate} from "../../src/rooms/workshop/workshop-printer-view.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
const params=new URLSearchParams(location.search);
if(params.get("fixture")!=="1"||params.get("correctnessOnly")!=="1"||location.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Loopback-only source oracle");
const STORAGE="personalrealm.workshop-print.v1",BASE=1000000000,DURATIONS=[34,42,28,37,39,41].map(x=>x*60000);
const names=["Robot","Rocket","Koi","Planter","Gem","Planet"],W=106,H=148,COUNTS=[32,36,25,33,35,35],COLS=14;
const cells=[];for(let model=0;model<6;model++)for(let layer=1;layer<=COUNTS[model];layer++)cells.push({model,layer,done:layer===COUNTS[model],source:[cells.length%COLS*36,Math.floor(cells.length/COLS)*32,36,32]});
const source=[340,69,106,148],cell=[36,32],anchor=[361,118];
const phases=[[0,0],[.01,.13],[.15,1.02],[.4,3.5],[.73,5.2],[.999,9.3],[1,12],[1.2,13]];
const status=document.querySelector("#status"),scratch=document.querySelector("#scratch");
function assert(p,m){if(!p)throw Error(m)}
function canvas(w,h,opaque=false){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{alpha:!opaque});assert(g,"Native Canvas unavailable");if(opaque){g.fillStyle="#172c38";g.fillRect(0,0,w,h)}return {c,g}}
function encode(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
const rgba=(g,w,h)=>encode(g.getImageData(0,0,w,h).data);
function storage(index){let value=JSON.stringify({index,start:BASE});return {getItem:()=>value,setItem:(key,v)=>{assert(key===STORAGE,"Unexpected job storage");value=v}}}
let now=BASE;
function fakeTime(fn){const saved=Date.now;Date.now=()=>now;try{return fn()}finally{Date.now=saved}}
function setup(register,index,still,preclippedModelPainter=null){
 const control=document.createElement("button");scratch.append(control);let effect=null,g=null;
 const before=new Set(document.querySelectorAll("#printer-status"));
 const routed={
  labPart(id,label,box,rect,outline,anim){assert(id==="lab-core"&&box.join(",")==="975,577,81,105"&&rect.join(",")===source.join(","),"Wrong original printer registration");effect=anim.effect},
  getContext:()=>g,lookup:()=>control,motion:{checked:true},reduce:{matches:still},requestRepaint(){},halo:(...a)=>paintRadialHalo(g,...a),
  ...Object.fromEntries(["oval","path","ramp"].map(k=>[k,(...a)=>worldPaintHelpers(g)[k](...a)]))
 };
 if(register===candidate)Object.assign(routed,{jobStorage:storage(index),jobClock:()=>now,preclippedModelPainter});
 const result=register(routed);assert(effect,"Missing original printer effect");
 const outputs=[...document.querySelectorAll("#printer-status")].filter(x=>!before.has(x));
 const dispose=()=>{result.dispose?.();for(const x of outputs)x.remove();control.remove()};
 return {result,control,dispose,set(g0){g=g0},paint(g0,t,offset=[-340,-69]){g=g0;g.save();g.translate(...offset);g.lineJoin=g.lineCap="round";effect(t,Infinity,()=>{});g.restore();return {...control.dataset,aria:control.getAttribute("aria-label")}}};
}
async function makeAtlas(){
 const atlas=canvas(504,448),layers=[],a=setup(candidate,0,false);
 for(const c of cells){
  const sourceCanvas=canvas(W,H);sourceCanvas.g.translate(-340,-69);sourceCanvas.g.lineJoin=sourceCanvas.g.lineCap="round";a.set(sourceCanvas.g);a.result.captureModelLayer(c.model,c.layer);
  const pixels=sourceCanvas.g.getImageData(0,0,W,H).data;let l=W,t=H,r=0,b=0,nonzero=0,outside=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(pixels[(y*W+x)*4+3]){nonzero++;l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);if(x<21||x>=57||y<49||y>=81)outside++}
  assert(nonzero>0&&outside===0,"Native discrete layer crop loses source art "+JSON.stringify(c));
  atlas.g.drawImage(sourceCanvas.c,21,49,36,32,...c.source);
  layers.push({...c,name:names[c.model],sourceBounds:[l,t,r,b],nonzero,outside,originalRGBA:rgba(sourceCanvas.g,W,H),width:W,height:H});
 }
 a.dispose();
 const png=atlas.c.toDataURL("image/png"),im=new Image();im.src=png;await im.decode();assert(im.width===504&&im.height===448,"Wrong native layer atlas decode");
 const decoded=canvas(504,448);decoded.g.drawImage(im,0,0);
 return {im,layers,modelProof:{png:png.split(",")[1],rgba:rgba(atlas.g,504,448),decodedRGBA:rgba(decoded.g,504,448),width:504,height:448,cell,anchor,count:196,columns:14}};
}
async function main(){
 const atlas=await makeAtlas(),savedToken=localStorage.getItem(STORAGE);
 // Literal reference uses original wall clock/localStorage. Isolate on this
 // loopback-only fixture origin, restore its previous localStorage afterward.
 const sets=[];
 try{
  for(let index=0;index<6;index++)for(const still of [false,true]){
   now=BASE;localStorage.setItem(STORAGE,JSON.stringify({index,start:BASE}));
   const A=setup(reference,index,still),B=setup(candidate,index,still),C=setup(candidate,index,still,({index,layer},g)=>{const c=cells.find(x=>x.model===index&&x.layer===layer);assert(c,"Missing source layer");g.drawImage(atlas.im,...c.source,...anchor,36,32)});
   fakeTime(()=>A.paint(canvas(W,H).g,0));B.paint(canvas(W,H).g,0);C.paint(canvas(W,H).g,0);
   sets.push({index,still,A,B,C});
  }
 }finally{if(savedToken===null)localStorage.removeItem(STORAGE);else localStorage.setItem(STORAGE,savedToken)}
 const cases=[];
 for(const s of sets){const steps=COUNTS[s.index],ls=s.still?[1,Math.floor(steps/2),steps]:Array.from({length:steps},(_,i)=>i+1);for(const layer of ls){const fraction=layer===steps?1:(layer+.25)/steps,time=layer*.137+s.index*.31;cases.push({model:s.index,still:s.still,layer,fraction,time})}cases.push({model:s.index,still:s.still,layer:steps,fraction:1.2,time:12+s.index*.31})}
 function capture(index){
  const c=cases[index];assert(c,"Unexpected case");const s=sets.find(x=>x.index===c.model&&x.still===c.still);
  now=BASE+DURATIONS[c.model]*c.fraction;const pixels={},states={};
  for(const [k,author]of [["reference",s.A],["default",s.B],["atlas",s.C]]){
   const T=canvas(W,H),O=canvas(W,H,true);
   const act=()=>{states[k]=author.paint(T.g,c.time);assert(JSON.stringify(author.paint(O.g,c.time))===JSON.stringify(states[k]),"Native state changed on opaque sample")};
   if(k==="reference")fakeTime(act);else act();
   pixels[k]=rgba(T.g,W,H);pixels[k+"Opaque"]=rgba(O.g,W,H);
  }
  assert(states.reference.printModel===names[c.model]&&Number(states.reference.printLayer)===c.layer,"Reference changed active document print");
  let projected=null;if(!c.still&&(c.layer===Math.floor(COUNTS[c.model]/2)||c.fraction===1)){
   const A=canvas(W*2,H*2),B=canvas(W*2,H*2);A.g.scale(2,2);B.g.scale(2,2);fakeTime(()=>s.A.paint(A.g,c.time));s.C.paint(B.g,c.time);projected={reference:rgba(A.g,W*2,H*2),atlas:rgba(B.g,W*2,H*2),width:W*2,height:H*2};
  }
  return {case:c,states,width:W,height:H,pixels,projected};
 }
 window.__printerOracle=Object.freeze({ready:true,fixtureOnly:true,softwareCorrectnessOnly:true,physicalPerformanceVerified:false,dpr:devicePixelRatio,cases,modelProof:atlas.modelProof,layerProof:i=>atlas.layers[i],capture});
 status.textContent="Native printer source oracle ready";
}
main().catch(e=>{window.__printerOracleError=String(e);status.textContent="HOLD "+String(e);console.error(e)});

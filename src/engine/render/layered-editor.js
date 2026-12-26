import {canvas2D} from "./canvas-context.js";
import {createRealmPetalGPU} from './gpu-petals.js';
import {createSceneSurfaceRegistry} from './scene-surfaces.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {createSurfacePresentation} from "./surface-presentation.js";
import { assetUrl } from "../../app/asset-url.js";
import { registerWindmill, registerSky, registerRocket } from "../../rooms/exterior/exterior.js";
import { registerKitchenBanner } from "../../rooms/kitchen/banner.js";
import { registerDeck } from "../../rooms/architecture/deck.js";
import { registerMailbox } from "../../rooms/mailbox/mailbox.js";
import { createRailMaterial } from "./rail-material.js";
import { registerTerraceRails } from "../../rooms/architecture/terrace.js";
import { registerStudyWall, registerStudyDeskDetails, registerStudyFloor, registerStudyPlanter, registerStudyEasel } from "../../rooms/study/study.js";
import { registerObservatoryRoof, registerObservatoryInstruments, registerObservatoryProjector, registerObservatoryTelescope } from "../../rooms/observatory/observatory.js";
import { registerGreenhouseStructure, registerGreenhouseFurniture } from "../../rooms/greenhouse/greenhouse.js";
import { registerLibrary } from "../../rooms/library/library.js";
import { registerLoungeMedia, registerLoungeBooks, registerLoungeTable } from "../../rooms/lounge/media.js";
import { createVisualRegistry } from "../scene/visual-registry.js";
import { registerWorkshop } from "../../rooms/workshop/workshop.js";
import { registerPondFrog } from "../../rooms/pond/frog.js";
import { registerPondWater } from "../../rooms/pond/pond.js";
import { registerPondShore } from "../../rooms/pond/shore.js";
import { SCENE_WIDTH, SCENE_HEIGHT } from "../core/scene-space.js";
import {createRoomClock} from '../animation/room-clock.js';
import {createRoomPaintPolicy} from '../animation/room-paint-policy.js';
import {sceneFrameStats} from '../animation/frame-dispatcher.js';
import {createRoomFrameLoop} from '../animation/room-frame-loop.js';
import {createRoomVisualPainter} from './paint-room-visual.js';
export function initializeRoomRenderer(){
if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const visuals=createVisualRegistry(),objects=visuals.ordered;
const clock=createRoomClock();
// Per-source readiness is independent of the initial room mark: a host
// image may become visible after the first scene frame.
stage.realmVisualReady=id=>Number.isFinite(visuals.get(id)?.painted);
const controls=$('layered-monitor-motion').parentElement,defaults=stage.realmDefaults={};
const {sin,cos,PI}=Math,tau=2*PI,ink='#301930',gold='#ffe58a',cyan='#a5fbff';
// One art pixel per backing pixel avoids uploading four times as many
// pixels on Windows and phone-sized touch screens. Layout stays unchanged.
const compactRaster=document.documentElement.dataset.sceneRender==='light';
const splitPond=runtimeOptions.pond==='split';
const cropFallBody=runtimeOptions.fallbody==='crop';
const primingMode=runtimeOptions.prime;
const revealOnPaint=primingMode==='visible'||primingMode==='adaptive'||primingMode==='lazyvisible';
const lazyContext=primingMode==='lazy'||primingMode==='lazyvisible';
const adaptivePriming=primingMode==='budget'||primingMode==='adaptive';
let recentInputAt=-Infinity;
if(adaptivePriming)for(const event of ['pointermove','pointerdown','keydown'])
 stage.addEventListener(event,()=>recentInputAt=performance.now(),{passive:true});
function holdSurface(c){if(revealOnPaint){c.dataset.awaitingPaint='true';c.style.visibility='hidden';}}
function revealSurface(c){if(c?.dataset.awaitingPaint){delete c.dataset.awaitingPaint;c.style.removeProperty('visibility');}}
function revealVisual(o){if(!revealOnPaint)return;for(const c of o.presentationSurfaces)revealSurface(c);}
let g;
function toggle(id,label){
 const l=document.createElement('label'),b=document.createElement('input');
 b.type='checkbox';b.checked=true;b.id='layered-'+id+'-toggle';l.append(b,' '+label);controls.before(l);return b;
}
const motion=toggle('realm-motion','Observatory and room animations');
const sprite=createSceneSurfaceRegistry({stage,lookup:$,visuals,defaults,toggle,compactRaster,
 splitPond,cropFallBody,lazyContext,holdSurface,requestRepaint:clock.invalidate,effects:runtimeOptions.effects});
function oval(x,y,w,h,fill,stroke=null,l=1){
 g.beginPath();g.ellipse(x,y,w,h,0,0,tau);
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
}
function path(color,width,...p){
 g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function ramp(x,y,u,v,...colors){
 const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
}
function halo(x,y,r,color,a=1){
 const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
 g.save();g.globalAlpha*=a;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
function star(x,y,r,c){
 g.save();g.translate(x,y);g.fillStyle=c;
 g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38)}g.fill();g.restore();
}
// All of these sprites use contours in the original, unscaled 1670 x 941 concept.
const atlas=new Image(),paths=new Map();
atlas.src=assetUrl('layered/realm-concept.webp');
// Keep luminous chart marks as alpha, excluding timber seen through the glass.
const chart=document.createElement('canvas');
function extractChart(){
 chart.width=114;chart.height=54;
 const ctx=canvas2D(chart);
 ctx.drawImage(atlas,906,272,114,54,0,0,114,54);
 const im=ctx.getImageData(0,0,114,54),p=im.data;
 for(let i=0;i<p.length;i+=4){
  p[i+3]=Math.min(225,Math.max(0,(p[i+1]-126)*1.8));
  p[i]=Math.min(197,p[i]);p[i+1]=240;p[i+2]=255;
 }
 ctx.putImageData(im,0,0);
}
let ready=false,atlasSettled=false;
atlas.decode().then(()=>{extractChart();isolateCanopy();ready=true;clock.invalidate();$('layered-greenhouse').style.opacity='0'}).catch(e=>console.error('Realm artwork unavailable',e)).finally(()=>atlasSettled=true);
// The canopy crosses open sky. Fade blue only above the glass roofline.
const canopy=document.createElement('canvas');
function isolateCanopy(){
 canopy.width=350;canopy.height=240;
 const ctx=canvas2D(canopy);
 ctx.drawImage(atlas,1210,110,350,240,0,0,350,240);
 const im=ctx.getImageData(0,0,350,240),p=im.data;
 for(let x=0;x<350;x++){
  const roof=103-73*Math.sqrt(Math.max(0,1-((x-175)/165)**2));
  for(let y=0;y<roof-1;y++){
   const i=(y*350+x)*4;
   p[i+3]*=Math.max(0,Math.min(1,(10+Math.max(p[i],p[i+1])-p[i+2])/20));
  }
 }
 ctx.putImageData(im,0,0);
}
function cut(d){
 if(!paths.has(d))paths.set(d,new Path2D(d));
 g.save();g.clip(paths.get(d));g.drawImage(atlas,0,0);g.restore();
}
function contact(x,y,w,h){
 g.save();g.translate(x,y);g.scale(w,h);
 const shade=g.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,'#23132fcc');shade.addColorStop(.68,'#31142e66');shade.addColorStop(1,'#31142e00');
 g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
}
// Reuse contact art even when its furniture is being animated.
function bakedGroundLight(width,height,paint){
 let layer;
 return (x=0,y=0)=>{
  if(!layer){
   layer=document.createElement('canvas');layer.width=width*2;layer.height=height*2;
   const previous=g;g=canvas2D(layer);g.scale(2,2);
   try{paint()}finally{g=previous}
  }
  g.drawImage(layer,x,y,width,height);
 };
}
function pivot(x,y,angle,paint){
 g.save();g.translate(x,y);g.rotate(angle);g.translate(-x,-y);paint();g.restore();
}
function art(id,label,box,source,draw){
 const [x,y,w,h]=source;
 sprite(id,label,box,(t,a)=>{
  if(!ready)return;
  g.scale(box[2]/w,box[3]/h);g.translate(-x,-y);draw(t,a);
 });
}
function gleam(x,y,r,t){
 halo(x,y,r,'#ffb535',.28+.025*sin(t));halo(x,y,r*.37,'#fffacb',.23);
}
registerWindmill({registerArt:art,getContext:()=>g,setContext:context=>{g=context},atlas,cut,pivot});
// The outer ribs follow the existing dome. Light the metal without replacing the sky.
const observatoryRoof=registerObservatoryRoof({registerSprite:sprite,getContext:()=>g,
 lookup:$,stage,getAccents:()=>accents,getVisual:id=>visuals.get(id),requestRepaint:clock.invalidate,cut,halo,oval,path,ramp,star});
registerDeck({registerSprite:sprite,getContext:()=>g,getVisual:id=>visuals.get(id),
 requestRepaint:clock.invalidate,lookup:$,path});
const railMaterial=createRailMaterial({stage,lookup:$,getContext:()=>g,setContext:context=>{g=context}});
const {timberBeam,timberPost,paintTimberBeam,staticTimber}=railMaterial;
const observatory=registerObservatoryInstruments({registerSprite:sprite,getContext:()=>g,
 lookup:$,getAccents:()=>accents,reduce,gold,contact,gleam,halo,oval,ramp,star,
 cacheTimber:staticTimber,timberBeam,timberPost,paintTimberBeam});
registerObservatoryProjector({registerArt:art,getContext:()=>g,setContext:context=>{g=context},
 lookup:$,chart,cyan,halo,path,ramp,star});
function terraceLight(t,a){
 contact(224,699,18,5);
 cut('M220.67 650.67Q219.33 644.67 223.67 644.33Q229 643.67 227.33 650L230.67 657.33 240 663 238.67 668.33 238.67 689.33 241 693.67 237 696.67 237 702.33 222 706.67 207.33 700.33 207 697 205.67 693.67 209.33 689 209.33 666.33 206.33 662.67 218 655.67Z');
 if(a<2.8){
  for(let i=0;i<7;i++){
   const f=(a-i*.14)/1.8;if(f<0||f>1)continue;
   const x=223+(18+12*f)*sin(i*5.4+f*2),y=684-55*f+4*cos(i+f*6);
   const glow=sin(PI*f);
   halo(x,y,7,'#ffb038',.8*glow);star(x,y,1.8*glow,'#fff1ae');
  }
 }
 gleam(223,678,41,t);halo(221,695,38,'#ffb74d',.19+.34*Math.exp(-a));
}
art('pond-lamp','Pond lantern',[144,433,69,84],[183,620,82,100],terraceLight);

// All masks below are relative to the library detail of the refined artwork.
// Cache the cutouts once so foliage never carries a rectangle of the wall.
// Remove warm masonry between the hanging leaves once, before any sway.
function trimVine(tile){
 const ctx=canvas2D(tile),pixels=ctx.getImageData(0,0,tile.width,tile.height);
 const rgba=pixels.data,clamp=v=>Math.min(1,Math.max(0,v));
 for(let i=0;i<rgba.length;i+=4){
  const r=rgba[i],green=rgba[i+1],b=rgba[i+2];
  rgba[i+3]*=clamp((green-r*.72+3)/11)*clamp((green-b+1)/15);
 }
 ctx.putImageData(pixels,0,0);
}
function nookPart(id,label,box,src,d,animate,originX=480,originY=78){
 const [x,y,w,h]=src;
 let tile;
 sprite(id,label,box,(t,a)=>{
  if(!accents.naturalWidth)return;
  if(!tile){
   tile=document.createElement('canvas');tile.width=w;tile.height=h;
   const c=canvas2D(tile);c.translate(-x,-y);c.clip(new Path2D(d),'evenodd');
   c.filter='saturate(79%) brightness(102%)';c.drawImage(accents,-originX,-originY);
   if(id==='garden-trail')trimVine(tile);
  }
  g.scale(box[2]/w,box[3]/h);g.translate(-x,-y);
  const paint=()=>g.drawImage(tile,x,y);
  if(animate)animate(t,a,paint);else paint();
 });
}
// Portal jamb and sill share the gateway's floor coordinates. The far
// corners land on the column bases at (419,334) and (490,318).
let portalAt=-10;
stage.addEventListener('portal-enter',()=>{if(motion.checked&&!reduce.matches)portalAt=clock.time});
sprite('portal-return','Portal • threshold and reflected light',[365,151,184,225],t=>{
 const age=t-portalAt,pulse=age<2.4?sin(PI*age/2.4)**2:0;
 g.translate(-365,-151);
 // The arch and stone medallion pick up light from opposite sides.
 halo(387,222,22,'#ff9839',.21);
 halo(453,181,24,'#ffb749',.18);
 halo(405.7,278.5,9,'#94caff',.24+.55*pulse);
 star(405.7,278.5,1.7+1.5*pulse,'#edffff');
 // Reflections run along the floor joints and fade into the warm tiles.
 g.save();g.translate(454,327);g.transform(1,-16/71,1,.28,0,0);
 contact(6,4,46,10);
 g.beginPath();g.rect(-37,0,74,57);g.clip();
 g.fillStyle=ramp(0,0,0,56,'#57418094','#a272ea60','#d394fc25','#9966ff00');
 g.fillRect(-37,0,74,57);
 g.globalCompositeOperation='lighter';
 halo(0,5,39,'#644dad',.37+.36*pulse);
 halo(-6,12,19,'#498aff',.18+.25*pulse);
 g.restore();
 // A low, beveled stoop with a contact shadow under the front lip.
 g.save();g.translate(419,334);g.transform(1,-16/71,0,1,0,0);
 contact(46,11,45,5);
 function stone(d,fill,edge='#482335',width=.9){
  const p=new Path2D(d);g.fillStyle=fill;g.fill(p);
  if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke(p)}
 }
 stone('M0 0L10 5.4H81V10L10 10 0 5Z',ramp(0,1,0,10,'#43233d','#845468','#60384a'));
 stone('M0 0L10 5.4V10L0 5Z','#502a40');
 const w=71/4;
 for(let j=0;j<4;j++){
  g.save();g.translate(j*w,0);
  stone('M0 0H17.75L27.75 5.4H10Z',ramp(0,0,0,5.5,'#7354a7','#bb9ee4','#ead5ef','#b89391'));
  path('#ffe1b7',.8,10.5,5.6,26.6,5.6);
  path('#452138',.9,10,6,10,9.6);
  path('#ffc77e61',.65,11,6.4,11,8.7);
  g.restore();
 }
 path('#dcb4ff',1.1,.5,.1,70,.1);
 g.restore();
 halo(435,329,23,'#8647ee',.26+.18*pulse);
 halo(477,319,20,'#926bff',.22+.18*pulse);
});
const library=registerLibrary({registerSprite:sprite,registerArt:art,registerNook:nookPart,
 getContext:()=>g,getTime:()=>clock.time,stage,getAccents:()=>accents,motion,reduce,gold,cyan,
 contact,halo,oval,path,ramp,cut,pivot,star,bakedGroundLight});
const {libraryIds,shelves,shelfAtRest}=library;
function toggleShelf(id,now){
 if(id==='study-books'){study.toggleBooks(now);return;}
 library.toggleShelf(id,now);
}
registerObservatoryTelescope({registerArt:art,getContext:()=>g,contact,cut,halo,oval,path,pivot,star});
const gardenParts=registerGreenhouseStructure({registerArt:art,getContext:()=>g,setContext:context=>{g=context},
 atlas,canopy,gold,cut,gleam,halo,oval,path,pivot,ramp,star,trimVine,
 cacheTimber:staticTimber,timberBeam,timberPost,paintTimberBeam});
function chestShape(d,fill,stroke='#361d30'){
 const shape=new Path2D(d);g.fillStyle=fill;g.fill(shape);
 g.strokeStyle=stroke;g.lineWidth=1.15;g.stroke(shape);
}
const study=registerStudyWall({registerSprite:sprite,registerArt:art,getContext:()=>g,
 bakeLight:bakedGroundLight,chestShape,contact,cut,gleam,groundStain,halo,oval,path,pivot,ramp,star,ink,cyan});
const fences=registerTerraceRails({registerSprite:sprite,registerArt:art,getContext:()=>g,
 lookup:$,stage,railMaterial,isReady:()=>ready,requestRepaint:clock.invalidate,
 invalidateVisuals:fences=>{for(const o of objects)if(fences[o.id]||o.id==='observatory-rail'||o.id==='garden-vines')o.settled=false;},
 contact,halo,oval,path,star,terraceLight});
function palm(t,a){
 contact(336,587,22,6);
 cut('M317 561.67Q335 549 352.33 561.33L350 571.33 348.33 581.67Q354 590.33 335.67 590.67Q316.33 590 320 581L319 570Z');
 pivot(335,563,.025*sin(t*.63)+.09*sin(a*5)*Math.exp(-a),()=>cut('M318 561.33L325.33 553 316.33 550.33 306 558Q304.33 541.33 326.67 542.67L313 532.67 325 536.33 320 522.67Q330.67 524 333 539.67Q342.67 522.33 357 529.67L345.33 538.67Q358.33 535.33 362.67 545.33L347 542.33 340 548Q354 544.67 360 559.67L344.67 552.67 350.33 560.33Q338 569.67 318 561.33Z'));
}
registerPondFrog({registerSprite:sprite,getContext:()=>g,setContext:context=>{g=context},
 getVisual:id=>visuals.get(id),getAccents:()=>accents,lookup:$,stage,motion,reduce,oval,path,ramp});
art('study-palm','Study palm',[818,374,52,64],[300,510,70,81],palm);
registerSky({registerArt:art,getContext:()=>g,setContext:context=>{g=context},cyan,cut,halo,path,star});
registerKitchenBanner({registerArt:art,getContext:()=>g,cut});
registerStudyDeskDetails({registerArt:art,getContext:()=>g,bakeLight:bakedGroundLight,
 cut,groundStain,halo,path});
// Only the four cutouts below use the second reference. Bake alpha once at source size.
const accents=stage.accentAtlas=new Image();
accents.onload=()=>{
 clock.invalidate();
 const crown=visuals.get('dome-crown');
 if(crown){crown.settled=false;crown.painted=NaN;crown.next=0}
 stage.dispatchEvent(new Event("accent-atlas-ready"));
};
accents.src=assetUrl('layered/accent-atlas.webp');
function addition(id,label,box,rect,path,animate){
 const [x,y,w,h]=rect,c=document.createElement('canvas');c.width=w;c.height=h;
 let prepared=false;
 sprite(id,label,box,(t,a)=>{
  if(!accents.naturalWidth)return;
  if(!prepared){
   const ctx=canvas2D(c);ctx.translate(-x,-y);ctx.clip(new Path2D(path),'evenodd');
   ctx.filter='saturate(80%) brightness(104%)';ctx.drawImage(accents,0,0);
   if(id==='media-console'){
    // Trim blossom highlights that crossed the feet in the garden reference.
    const feet=ctx.getImageData(0,128,70,43),data=feet.data;
    for(let j=0;j<data.length;j+=4){
     if(data[j]>155&&data[j+2]>113&&data[j+1]>80){data[j]=94;data[j+1]=51;data[j+2]=41}
    }
    ctx.putImageData(feet,0,128)
   }
   prepared=true
  }
  const [, ,width,height]=box;
  if(animate(t,a,width,height,c)!==true)g.drawImage(c,0,0,width,height)
 })
}
registerLoungeMedia({registerSprite:sprite,registerAddition:addition,getContext:()=>g,
 stage,motion,reduce,contact,halo,oval,path,ramp,groundStain});
const {togglePrinterStatus}=registerWorkshop({registerSprite:sprite,registerAddition:addition,
 getContext:()=>g,setContext:context=>{g=context},requestRepaint:clock.invalidate,
 accents,motion,reduce,lookup:$,contact,halo,oval,path,ramp,pivot});
registerStudyFloor({registerSprite:sprite,getContext:()=>g,contact,groundStain,halo,path,ramp,star});
// Use the original art for the planters, tea light and flowers. All coordinates
// are relative to the office detail, including holes underneath the small table.
function studyPart(id,label,box,rect,d,fn){
 nookPart(id,label,box,rect,d,fn,1040,80);
}
registerStudyPlanter({registerStudyPart:studyPart,getContext:()=>g,bakeLight:bakedGroundLight,groundStain,pivot});
art('balcony-palm','Terrace • broadleaf palm',[1036,442,83,83],[300,510,70,81],palm);
registerGreenhouseFurniture({registerSprite:sprite,registerStudyPart:studyPart,
 registerAddition:addition,getContext:()=>g,gardenParts,
 contact,groundStain,halo,path,pivot,ramp,star});
registerStudyEasel({registerAddition:addition,getContext:()=>g,bakeLight:bakedGroundLight,contact,groundStain});
registerLoungeBooks({registerArt:art,contact,cut});
const mailbox=registerMailbox({registerSprite:sprite,registerNook:nookPart,getContext:()=>g,getTime:()=>clock.time,
 stage,motion,reduce,chestShape,contact,pivot,path,oval,star,gold});
registerLoungeTable({registerSprite:sprite,getContext:()=>g,stage,cyan,gold,path,halo,star,oval});
const pond=registerPondWater({registerSprite:sprite,getContext:()=>g,setContext:context=>{g=context},
 getVisual:id=>visuals.get(id),getTime:()=>clock.time,requestRepaint:clock.invalidate,
 lookup:$,stage,motion,reduce,accents,gold,oval,path,ramp});
// Paint the shore on the terrain plane below the roots and pond bank.
// Break the landward border into damp joints and scattered flat chips.
function groundStain(x,y,rx,ry,angle,stops){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(rx,ry);
 const dirt=g.createRadialGradient(-.12,-.12,.08,0,0,1);
 stops.forEach(([f,color])=>dirt.addColorStop(f,color));
 g.fillStyle=dirt;g.fillRect(-1,-1,2,2);g.restore();
}
registerPondShore({registerSprite:sprite,registerNook:nookPart,getContext:()=>g,setContext:context=>{g=context},
 getVisual:id=>visuals.get(id),stage,motion,reduce,cut,contact,groundStain,oval,path,pivot,ramp});
registerRocket({registerSprite:sprite,getContext:()=>g,lookup:$,path,halo});
const gpuPetals=runtimeOptions.gpu==='1'&&createRealmPetalGPU(visuals.get('petals').c);
 stage.dataset.gpuPetals=gpuPetals?.active?'webgl':'canvas';
for(const event of ['lounge-wii-change','lounge-tv-change'])stage.addEventListener(event,()=>{
 clock.invalidate();const tv=visuals.get('mountain-screen');
 tv.next=0;tv.settled=false;tv.painted=NaN;
});
const policy=createRoomPaintPolicy({stage,lookup:$,motion,reduce,gardenParts,pond,library,mailbox,
 observatoryRoof,fences,getPortalAt:()=>portalAt,retainMore:runtimeOptions.paint==='retain',isReady:()=>ready});
const presentation=createSurfacePresentation({stage,batch:runtimeOptions.batch,surface:runtimeOptions.surface,objects});
const profiling=runtimeOptions.debug==='1',costs={};
if(profiling){stage.roomProfile=costs;stage.sceneFrameStats=sceneFrameStats;}
const overridePaints=new Map();
if(gpuPetals?.active)overridePaints.set('petals',(time,age)=>gpuPetals.draw(time,age));
const paint=createRoomVisualPainter({setContext:context=>{g=context},revealVisual,overridePaints,profiling,costs});
const frameLoop=createRoomFrameLoop({stage,objects,clock,compactRaster,presentation,policy,paint,
 assetsSettled:()=>atlasSettled&&accents.complete,adaptivePriming,getRecentInput:()=>recentInputAt,profiling});
stage.addEventListener('click',e=>{
 if(stage.classList.contains('layout-editing')||e.target.closest('button,details,input,select'))return;
 const matches=objects.filter(o=>{
  if(o.c.hidden||['library-dust','napping-cat','cat-dreams','portal-return','pond-petals','tree-roots','pond-frog','pond-turtle','dome-crown','dome-harness','deck-underside','lounge-beanbag','lounge-media-bay','lounge-wii-console','lounge-snes-console','cherry-soil','cherry-soil-apron','pond-bank-weathering'].includes(o.id))return false;
  const r=o.c.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return false;
  if(o.id==='water')return pond.canFeed(e,o);
  if(o.parent)return true;
  const angle=-parseFloat(o.c.style.transform.match(/-?[\d.]+/)?.[0]||0)*PI/180;
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const u=(x*cos(angle)-y*sin(angle))/o.c.offsetWidth+.5,v=(x*sin(angle)+y*cos(angle))/o.c.offsetHeight+.5;
  if(o.id==='sky-city'&&(u<.36||u>.81||v<.05||v>.88))return false;
  if(o.id==='star-projector'&&u>.2&&u<.85&&v>.09&&v<.51)return true;
  if(o.id==='study-books'&&u>.07&&u<.8&&v>.26&&v<.91)return true;
  // Keep the contact tolerance in art coordinates at either raster density.
  const radius=3*o.density,size=radius*2+1;
  return u>=0&&u<=1&&v>=0&&v<=1&&o.ctx.getImageData(Math.floor(u*o.c.width)-radius,Math.floor(v*o.c.height)-radius,size,size).data.some((a,i)=>i%4===3&&a>20);
 }).sort((a,b)=>Number(b.c.style.zIndex)-Number(a.c.style.zIndex));
 if(matches.length){const hit=matches[0];
 if(hit.id==='water'){pond.feed(e,hit);return}
 if(hit.id==='mailbox'||hit.id.startsWith('mail-'))stage.dispatchEvent(new Event('open-mailbox'));
 if(hit.id==='lab-core')togglePrinterStatus();
 if(hit.id==='desk-keys'||hit.id==='desk-keyboard-left')stage.dispatchEvent(new Event('study-keyboard'));
 if(!motion.checked||reduce.matches)return;
 // These interactions have a visible physical return. A double click
 // should not teleport a wheel or mascot back to the start of its pose.
 const returnTime=hit.id==='lab-puppy'?.92:hit.id==='lab-gear'?2.25:
  hit.id==='lab-scope'?1.25:hit.id==='lab-displays'?1.35:hit.id==='lab-tools'?1.16:0;
 const time=clock.time;
 if(time-hit.at<returnTime)return;
 if(hit.id==='orrery')observatory.activateOrrery(time);
 hit.at=time;hit.settled=false;
 if(libraryIds.includes(hit.id))for(const id of libraryIds)toggleShelf(id,time);
 else toggleShelf(hit.id,time)}
});
frameLoop.start();
return {defaults,visuals,clock};
}

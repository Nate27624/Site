import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import { SCENE_WIDTH,SCENE_HEIGHT } from "../../engine/core/scene-space.js";

// Surface deformation stays attached to the furniture. The seat controller
// requests a compression/recovery but does not own the surface cache.
export function createCushionEffects({stage,lookup,stageRect,animate,layerDepth}) {
 const $=lookup,W=SCENE_WIDTH,H=SCENE_HEIGHT;
// Press just the fabric under the player. Work from the isolated sofa
// once per landing, so the nearby cat, pillows and rug stay independent.
const dip=document.createElement('canvas');dip.id='realm-cushion-deformation';registerVisualSurface(dip);
dip.width=136;dip.height=84;dip.hidden=true;dip.setAttribute('aria-hidden','true');
dip.style.cssText='position:absolute;width:68px;height:42px;pointer-events:none';
stage.append(dip);
const fabric=canvas2D(dip,{willReadFrequently:true});
let landingFrame=0;
function clearLanding(){
 cancelSceneFrame(landingFrame);landingFrame=0;dip.hidden=true;
}
function pressCushion(place,ms){
 clearLanding();
 const sofa=$('layered-sofa');
 if(!sofa.naturalWidth||sofa.hidden)return;
 const sr=sofa.getBoundingClientRect(),r=stageRect();
 const x=place.x/W*r.width,y=place.y/H*r.height;
 Object.assign(dip.style,{left:'calc('+place.x/W*100+'% - 34px)',top:'calc('+place.y/H*100+'% - 25px)',zIndex:layerDepth('sofa')+1});
 fabric.setTransform(2,0,0,2,0,0);fabric.clearRect(0,0,68,42);
 fabric.drawImage(sofa,sr.left-r.left-x+34,sr.top-r.top-y+25,sr.width,sr.height);
 const source=fabric.getImageData(0,0,136,84).data,patch=fabric.createImageData(136,84);
 const start=performance.now(),bounded=sceneV2Profile(runtimeOptions.batch)?.priority;
 let lastPaint=-Infinity;
 const clamp=u=>Math.max(0,Math.min(1,u));
 function render(now){
  const time=ms&&animate()?(now-start)/ms:2;
  if(bounded&&time<1.4&&now-lastPaint<50){landingFrame=requestSceneFrame(render);return;}
  lastPaint=now;
  const load=clamp((time-.48)/.21);
  const spring=Math.max(0,time-.69);
  const pressure=load*(1+.65*Math.cos(18*spring)*Math.exp(-8*spring));
  // Bilinear vertical displacement falls to zero along the ellipse.
  const dst=patch.data;
  for(let j=30;j<=70;j++)for(let i=22;i<=114;i++){
   const weight=1-((i-68)/46)**2-((j-50)/20)**2;
   if(weight<=0)continue;
   const k=(j*136+i)*4,v=j-3.8*pressure*weight*weight;
   const row=Math.floor(v),a=(row*136+i)*4,b=a+544;
   if(source[k+3]<252||source[a+3]<252||source[b+3]<252)continue;
   for(let c=0;c<3;c++)dst[k+c]=source[a+c]+(source[b+c]-source[a+c])*(v-row);
   dst[k+3]=255;
  }
  fabric.putImageData(patch,0,0);
  fabric.save();fabric.translate(34,25.5);
  fabric.scale(15+pressure*3,4.2+pressure);
  const shade=fabric.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#320f27d4');shade.addColorStop(.48,'#4c102986');shade.addColorStop(1,'#450c1a00');
  fabric.globalAlpha=clamp((time-.2)*2);fabric.fillStyle=shade;fabric.fillRect(-1,-1,2,2);fabric.restore();
  // Two flecks of warm light lift with the rebound, then disappear.
  for(const side of [-1,1]){
   const p=clamp((time-.65-(side+1)*.05)/.63);
   if(p<=0||p>=1)continue;
   fabric.save();fabric.translate(34+side*(14+10*p),24-11*Math.sin(1.9*p));
   const size=Math.sin(Math.PI*p)*(side===1?1.9:1.35);
   fabric.scale(size,size);fabric.fillStyle='#ffe6ab';fabric.shadowColor='#f59353';fabric.shadowBlur=3;
   fabric.fill(new Path2D('M0 -1.6Q.1 -.15 1.2 0Q.1 .15 0 1.6Q-.1 .15 -1.2 0Q-.1 -.15 0 -1.6'));
   fabric.restore();
  }
  dip.hidden=false;notifyVisualPaint(dip);
  if(time<1.4)landingFrame=requestSceneFrame(render);
 }
 render(start);
}
 return {clearLanding,pressCushion};
}

export function createBeanbagEffects({lookup,animate}) {
 const $=lookup;
// Keep the bag rooted on its floor shadow while its loose fill gives under
// the rider's weight. Only compositor properties move the tiny cached sprite.
let bagMotion=null,bagOrigin=null;
function compressBeanbag(landingDelay=0){
 const bag=$('layered-lounge-beanbag');
 if(!animate()||!bag||bag.hidden)return;
 if(bagOrigin===null)bagOrigin=bag.style.transformOrigin;
 bagMotion?.cancel();
 bag.style.transformOrigin='54% 86%';
 const duration=landingDelay+240;
 const start=(landingDelay+.01)/duration;
 bagMotion=bag.animate([
  {scale:'1 1',offset:0},{scale:'1 1',offset:start,easing:'ease-out'},
  {scale:'1.075 .91',offset:(landingDelay+104)/duration,easing:'ease-in-out'},
  {scale:'1.047 .94',offset:1}
 ],{duration,fill:'forwards'});
}
function releaseBeanbag(){
 if(!bagMotion)return;
 const bag=$('layered-lounge-beanbag');
 const start=getComputedStyle(bag).scale;
 bagMotion.cancel();bagMotion=null;
 if(!animate()||start==='none'||start==='1'||start==='1 1'){
  bag.style.transformOrigin=bagOrigin;bagOrigin=null;return;
 }
 const out=bag.animate([
  {scale:start,easing:'ease-out'},{scale:'1.017 .984',offset:.62,easing:'ease-in-out'},{scale:'1 1'}
 ],{duration:420});
 bagMotion=out;
 out.onfinish=()=>{if(bagMotion!==out)return;bagMotion=null;bag.style.transformOrigin=bagOrigin;bagOrigin=null;};
}
 return {compressBeanbag,releaseBeanbag};
}

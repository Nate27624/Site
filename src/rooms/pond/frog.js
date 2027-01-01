import {requestSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {registerVisualSurface,notifyVisualPaint} from "../../engine/render/visual-paint-signal.js";
import { placeSceneBox } from "../../engine/core/scene-space.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

export function drawPondFrog(g,grounded,{oval,path,ramp,Path=Path2D}){
 // Small, low profile frog facing the pond. Soft moss tones, mottled back,
 // and one eye glint use the same scale as the other shoreline details.
 function facet(d,color){g.fillStyle=color;g.fill(new Path(d))}
 if(grounded)oval(20.3,19.3,8.2,2.2,'#392e304f');
 facet('M12 15.4L13.5 13.6 13.9 11 15.1 9.7 17.1 9.8 18.4 11.5 20.7 11.4 23.3 12.3 26.1 14.1 27.8 16.8 27.3 18.7 25.3 19.5 21.3 19.2 19.5 20.6 16.8 20.6 17.4 18.7 14.2 18 12.6 17.2Z',
  ramp(15,10,21,20,'#6f7943','#4c6840','#394a38'));
 facet('M12.3 15.7L14.2 13.7 14.6 11.1 15.8 10.3 17.1 10.6 17.8 12.4 20 12.4 22.8 13.2 23.7 14.1 20.7 15 16 15.2 14.5 16.5Z',
  ramp(14,10,20,16,'#a4a865','#81914e','#68834c'));
 facet('M12.6 16L16 16.5 19.4 15.4 20.4 16.2 19.4 17.6 16.2 18 13.7 17.5Z','#9a9460');
 facet('M22 14.4L24.9 14.9 26.6 16.6 25.4 18.1 22.5 18.5 21.3 17.6 21.4 16.1Z','#6d7b49');
 facet('M18.2 17.5L19.4 17.1 19.2 18.7 18.3 20 16.9 20.2 17.2 19.4Z','#777e4c');
 facet('M24 17.8L26.4 17.1 26.9 18 25.7 19 23.2 19Z','#858955');
 g.fillStyle='#4d603a';g.fillRect(19.3,13,1.35,.8);g.fillRect(21.8,13.7,1.2,.85);g.fillRect(24,15.5,.8,.75);
 g.fillStyle='#a1a365';g.fillRect(20.9,13.2,.7,.58);g.fillRect(22.5,15,.7,.65);
 oval(15.5,11.95,1.45,1.28,'#baa269');
 oval(15.25,12.1,.69,.89,'#2a342b');
 g.fillStyle='#e4cb92';g.fillRect(14.9,11.35,.52,.4);
 path('#5e6344',.6,12.7,16.45,14.3,16.9,16.3,16.7);
}

const divePoint=[378,572];
function drawShoreSplash(x,y,t,oval){
 if(t>=1)return;
 for(let j=0;j<2;j++){
  const f=Math.max(0,Math.min(1,t*1.28-j*.22));
  if(f>0&&f<1)oval(x,y,3+18*f,1.3+5.4*f,null,'rgba(179,239,238,'+(.6*(1-f))+')',.8);
 }
 for(let j=0;j<7;j++){
  const life=Math.min(1,t*1.65),dir=(j-3)/3,h=3+(j*3)%8;
  if(life<1)oval(x+dir*(4+12*life),y-4*h*life*(1-life),.65,.8,'rgba(188,244,244,'+(.72*(1-life))+')');
 }
}
// Local flight plane is 110 x 85; native and game renderer share this motion.
export function drawPondFrogFlight(g,phase,{oval,path,ramp,Path=Path2D}){
 const {sin,PI}=Math;
 if(phase>=1.28)return;
 g.save();g.translate(-349,-526);
 const [x,y]=divePoint;
 if(phase<.7){
  const crouchEnd=.12,originX=435,originY=594;
  if(phase<crouchEnd){
   // Compress around the feet. The first frame is the exact perch pose.
   const u=phase/crouchEnd,p=u*u*(3-2*u);
   g.translate(originX,originY+2*p);g.scale(1+.10*p,1-.13*p);g.translate(-20,-17);
  }else{
   const q=Math.max(0,Math.min(1,(phase-crouchEnd)/(.7-crouchEnd)));
   const pop=Math.min(1,q/.21),release=pop*pop*(3-2*pop),arch=sin(PI*q);
   const progress=q*(.80+.34*q-.14*q*q);
   const launchX=originX+(x-originX)*progress;
   const launchY=originY+2+(y-originY-2)*q-25*4*q*(1-q);
   // Take the spring out of the same pose rather than jumping to a new
   // scale or rotation on the contact frame.
   g.translate(launchX,launchY);
   g.rotate(.33*arch-.35*q*q*(3-2*q));
   g.scale(1+.10*(1-release)+.15*arch,1-.13*(1-release)-.11*arch);
   g.translate(-20,-17);
  }
  drawPondFrog(g,false,{oval,path,ramp,Path});
 }else{
  const t=Math.min(1,(phase-.7)/.58);
  if(t<.18){
   // Follow the body briefly below the surface, then leave only the splash.
   const sink=t/.18;
   g.save();g.globalAlpha=(1-sink)*.68;
   g.translate(x,y+6*sink);g.rotate(-.35);g.scale(1,1-.25*sink);g.translate(-20,-17);
   drawPondFrog(g,false,{oval,path,ramp,Path});g.restore();
  }
  drawShoreSplash(x,y,t,oval);


 }
 g.restore();
}

// A frog owns its one-shot leap and hit area throughout the current visit.
export function registerPondFrog({registerSprite,getContext,setContext,getVisual,
 getAccents,lookup,stage,motion,reduce,oval,path,ramp}) {
 const $=lookup,{sin,PI}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
// Reuse a mirrored crop of the actual pond rocks. Keep its weight on the
// old pot's foot at (435, 612), just inside the terrace's sloped front lip.
const pondStone=new Path2D('M371 659L375 655 381 652 387 650.5 393 650.5 400 652.5 404 655 407 660 409 664.5 407 669.5 403 672.5 395 674.5 387 674.5 380 673 376 670 373 666Z');
let frogState='perched',frogSplash=false;
stage.dataset.pondFrog=frogState;
function paintFrogRock(){
 if(!getAccents().naturalWidth)return;
 g.save();
 g.save();g.translate(20,32);g.rotate(-.26);
 oval(0,0,17.2,2.7,'#36243669');
 oval(-1,-.25,9,1.35,'#2d1e3293');g.restore();
 g.save();
 g.translate(38,14);g.scale(-.96,.79);g.translate(-371,-650);
 g.clip(pondStone);g.filter='saturate(69%) brightness(97%) contrast(93%)';
 g.drawImage(getAccents(),0,0);
 g.restore();

 if(frogState==='perched'){
  g.translate(0,-2);drawPondFrog(g,true,{oval,path,ramp});
 }
 g.restore();
}
sprite('pond-frog','Pond • frog on a stone',[415,579,40,36],paintFrogRock);
const frogRock=getVisual('pond-frog'),frogFlight=document.createElement('canvas'),frogHit=document.createElement('button');
frogFlight.id='layered-pond-frog-flight';registerVisualSurface(frogFlight);frogFlight.setAttribute('aria-hidden','true');
frogFlight.hidden=true;frogFlight.width=220;frogFlight.height=170;
frogHit.id='layered-pond-frog-hit';frogHit.type='button';frogHit.hidden=true;
frogHit.setAttribute('aria-label','Make the pond frog jump into the water');
frogHit.style.cssText='background:none;border:0;padding:0;border-radius:40%;cursor:pointer;touch-action:manipulation';
frogFlight.style.pointerEvents='none';
placeSceneBox(frogFlight,349,526,110,85);
placeSceneBox(frogHit,421,582,25,22);
stage.append(frogFlight,frogHit);
function syncFrogLayers(){
 const visible=!frogRock.c.hidden&&!!getAccents().naturalWidth;
 frogHit.hidden=!visible||frogState!=='perched';
 frogFlight.hidden=!visible||(frogState!=='jumping'&&!frogSplash);
 frogHit.style.zIndex=String(Number(frogRock.c.style.zIndex)+2);
 const splashLayer=$('layered-spillway'),pondDepth=Number(splashLayer?.style.zIndex)||270;
 frogFlight.style.zIndex=String(frogState==='water'?pondDepth+1:Number(frogRock.c.style.zIndex)+1);
}
new MutationObserver(syncFrogLayers).observe(frogRock.c,{attributes:true,attributeFilter:['hidden','style']});
stage.addEventListener('accent-atlas-ready',()=>{
 frogRock.settled=false;frogRock.next=0;syncFrogLayers();
},{once:true});
function setFrogState(state){
 frogState=state;stage.dataset.pondFrog=state;syncFrogLayers();
}
function paintFrogFlight(phase){
 const old=getContext();g=canvas2D(frogFlight);setContext(g);
 g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,110,85);
 drawPondFrogFlight(g,phase,{oval,path,ramp});
 g=old;setContext(old);notifyVisualPaint(frogFlight);
}
frogHit.addEventListener('click',event=>{
 if(frogState!=='perched'||!getAccents().naturalWidth||stage.classList.contains('layout-editing'))return;
 event.stopPropagation();
 // Lock immediately so rapid clicks cannot restart the same frog.
 frogSplash=!reduce.matches&&motion.checked;
 setFrogState(frogSplash?'jumping':'water');
 const old=getContext();g=frogRock.ctx;setContext(g);
 g.setTransform(frogRock.density,0,0,frogRock.density,0,0);
 g.clearRect(0,0,frogRock.w,frogRock.h);paintFrogRock();g=old;setContext(old);notifyVisualPaint(frogRock.c);
 if(!frogSplash)return;
 const start=performance.now();
 function hop(now){
  const elapsed=(now-start)/1000;
  if(elapsed>=1.28){frogSplash=false;paintFrogFlight(1.28);setFrogState('water');return}
  if(elapsed>=.7&&frogState!=='water')setFrogState('water');
  paintFrogFlight(elapsed);requestSceneFrame(hop);
 }
 paintFrogFlight(0);requestSceneFrame(hop);
});
}

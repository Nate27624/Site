import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
// The petting controller owns hand animations and restores the cat's original
// foreground depth. It never moves the cat or changes the player's seat.
export function createCatInteraction({stage,lookup,cursor,stageRect,getSeat,animate}) {
 const $=lookup;
// Pet the cat in its nap spot. The cursor lands first, then the hand moves
// from its owner to the cat, without displacing the cat or pulling the sofa.
const petHandArt=document.createElementNS('http://www.w3.org/2000/svg','svg');
petHandArt.setAttribute('viewBox','0 0 35 36');petHandArt.setAttribute('aria-hidden','true');
petHandArt.style.cssText='display:none;position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;z-index:5;pointer-events:none';
petHandArt.innerHTML=`<path class="pet-arm" fill="none" stroke="#261d2e" stroke-linecap="round" stroke-width="1.7"/>
 <g class="pet-glove"><path d="M-3.3 1.2Q-3.6-.3-2.3-1.1L-.65-1Q.6-2.4 1.7-2.15Q2.6-2 2.2-.95L3.25-.98Q4.5-.4 3.7.55L3 1Q3.8 1.4 3.05 2.15L1.5 2.7-1.6 2.75Q-3 2.5-3.3 1.2Z" fill="#fff6e7" stroke="#39283a" stroke-width=".74"/><path d="M.2.2L1-.35M.9 1L1.65 .35" fill="none" stroke="#ad9698" stroke-width=".45"/></g>
 <path class="pet-heart" d="M0 1.9C-4-.7-2.9-3.4-1.4-2.6Q-.65-2.4 0-1.45Q.75-2.55 1.7-2.55C3.45-2.55 3.55-.35 0 1.9Z" fill="#f7aec0" stroke="#7b4e69" stroke-width=".65" opacity="0"/>`;
cursor.append(petHandArt);
const petArm=petHandArt.querySelector('.pet-arm'),petGlove=petHandArt.querySelector('.pet-glove'),petHeart=petHandArt.querySelector('.pet-heart');
const petShoulderArt=petHandArt.cloneNode(false);
petShoulderArt.setAttribute('class','pet-shoulder-layer');
cursor.append(petShoulderArt);
let petFrame=0,catInFront=null;
function setCatInFront(cat){
 if(catInFront?.cat===cat)return;
 if(catInFront)restoreCatDepth();
 catInFront={cat,z:cat.style.getPropertyValue('z-index'),priority:cat.style.getPropertyPriority('z-index')};
 // Use the live cat canvas, not a rectangular depth patch. Its silhouette
 // covers the body and arm. Only the hand at the fur is painted on top.
 cat.style.setProperty('z-index','2147483647','important');
 petShoulderArt.append(petArm);
 cat.after(petHandArt);
 petHandArt.style.zIndex='2147483647';
}
function restoreCatDepth(){
 if(!catInFront)return;
 const {cat,z,priority}=catInFront;
 cat.style.setProperty('z-index',z,priority);
 catInFront=null;
 cursor.append(petHandArt);
 petHandArt.prepend(petArm);petShoulderArt.style.display='none';
 Object.assign(petHandArt.style,{left:'0px',top:'0px',zIndex:'5'});
}
function stopPetting(){
 cancelSceneFrame(petFrame);petFrame=0;petHandArt.style.display='none';
 restoreCatDepth();
 delete cursor.dataset.petCat;delete stage.dataset.loungePet;
}
function startPetting(place,delay){
 const cat=$('layered-napping-cat'),start=performance.now();
 if(!cat||cat.hidden)return;
 const left=place.x<455;
 let geometry=null;
 function render(now){
  if(getSeat()!==place||cat.hidden){stopPetting();return}
  if(!left&&now-start>=delay*.68)setCatInFront(cat);
  if(now-start<delay){petFrame=requestSceneFrame(render);return}
  const moving=animate(),elapsed=now-start-delay,phase=(elapsed%1080)/1080;
  const rect=stageRect();
  // Once landed the sitter and the cat's nap spot are stationary. Read
  // actual bounds after layout/resize, not on every SVG hand stroke.
  if(!geometry||geometry.rect!==rect)geometry={rect,b:cursor.getBoundingClientRect(),k:cat.getBoundingClientRect()};
  const {b,k}=geometry,side=left?1:-1;
  if(!left){
   petHandArt.style.left=(b.left-rect.left)+'px';
   petHandArt.style.top=(b.top-rect.top)+'px';
  }
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  const reach=moving?smooth(elapsed/315):1;
  // Plant the glove, brush along the crown/back and quietly clear the fur on the return.
  const brush=smooth(phase/.64)-smooth((phase-.69)/.31),release=smooth((phase-.64)/.10)*(1-smooth((phase-.82)/.18));
  const turn=place.dir+Math.PI/2,baseX=side*8.2,baseY=5.2;
  const ax=15+baseX*Math.cos(turn)-baseY*Math.sin(turn),ay=14+baseX*Math.sin(turn)+baseY*Math.cos(turn);
  const targetX=k.left+k.width*(left?.47:.68)-b.left;
  const targetY=k.top+k.height*(left?.40:.33)-b.top-1.2;
  const x=ax+(targetX-ax)*reach+(moving?side*6*(brush-.42)*reach:0);
  const y=ay+(targetY-ay)*reach-(moving?2.8*release+1.15*Math.sin(Math.PI*reach):0);
  if(!cursor.hasAttribute('data-pet-cat'))cursor.dataset.petCat='';
  const petSide=left?'left':'right',display=reach?'':'none';
  if(stage.dataset.loungePet!==petSide)stage.dataset.loungePet=petSide;
  if(petHandArt.style.display!==display)petHandArt.style.display=display;
  if(!left&&petShoulderArt.style.display!==display)petShoulderArt.style.display=display;
  petArm.setAttribute('d','M'+ax+' '+ay+' Q'+(ax+(x-ax)*.51)+' '+(ay+2.8*reach-release)+' '+(x-side*1.5*reach)+' '+y);
  petGlove.setAttribute('transform','translate('+x+' '+y+') rotate('+side*(7-7*release)+') scale('+(side*reach)+' '+reach+')');
  const heart=(elapsed%3240-1350)/810;
  petHeart.setAttribute('transform','translate('+(targetX+3*heart)+' '+(targetY-5-12*heart)+') scale(.78)');
  petHeart.setAttribute('opacity',moving&&heart>0&&heart<1?.65*Math.sin(Math.PI*heart):0);
  if(moving)petFrame=requestSceneFrame(render);
 }
 render(start);
}
 return {startPetting,stopPetting};
}

import {SCENE_WIDTH as W,SCENE_HEIGHT as H} from '../../engine/core/scene-space.js';
import {cushionAt,beanbagSeat,wiiConsoleArea,seats} from '../interactions/seats.js';
import {createFocusTarget,within} from './hit-testing.js';
import {createLoungeMediaControls} from '../interactions/lounge-media.js';

// This router is the owner of scene action precedence and accessible
// activation targets. The player controller still owns all seat and motion
// state; an action simply requests the existing interaction.
export function bindPlayerInteractionRouter({stage,lookup,stageRect,enabled,onArt,sitAt,getSeat,drinkLoungeMug,loungeMugs}){
 const $=lookup;
const focusTarget=createFocusTarget(stage);
for(const [i,place] of seats.entries()){
 focusTarget(['Sit on beanbag','Sit on sofa','Sit in desk chair','Sit in greenhouse'][i],place.area,()=>sitAt(place));
}
const {leftSpeaker,rightSpeaker,tvBox,cabinetVisible,playGuitarRiff,toggleLoungeTv,setLoungeTv}
 =createLoungeMediaControls({stage,lookup:$,focusTarget});
const playWii=(x=258,y=463)=>{
 if(stage.dataset.loungeTv==='off')setLoungeTv(true);
 sitAt({...beanbagSeat,wii:true,pointer:{x,y}});
};
focusTarget('Load Wii disc and play bowling',wiiConsoleArea,()=>playWii());
for(const [i,x,y] of [[0,271,327],[1,304,320],[2,339,312]]){
 focusTarget('Sit on kitchen stool '+(i+1),[x-17,y-11,x+17,y+20],()=>{
  const place=stage.kitchenStoolSeat?.(i);if(place)sitAt(place);
 });
}
for(const mug of loungeMugs)focusTarget('Drink from the '+mug.name+' coffee mug',mug.box,()=>drinkLoungeMug(mug));
function sitBesideCat(side='left',pointer=null){
 const cat=$('layered-napping-cat');
 if(!cat||cat.hidden)return;
 if(getSeat()?.catPet===side)return;
 const place=cushionAt(side==='right'?494:412,side==='right'?385:402);
 sitAt({...place,catPet:side,...(pointer?{pointer}:{})});
}
focusTarget('Sit beside and pet the cat',[403,365,425,410],()=>sitBesideCat());
focusTarget('Open mailbox',[701,646,766,735],()=>stage.dispatchEvent(new Event('open-mailbox')));
stage.addEventListener('click',e=>{
 if(e.target.closest('button,input,select,details'))return;
 const rect=stageRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;
 if(cabinetVisible()){
  if((within(leftSpeaker,x,y)||within(rightSpeaker,x,y))&&onArt('media-console',e)){
   playGuitarRiff();return;
  }
  if(within(tvBox,x,y)&&(onArt('mountain-screen',e)||onArt('media-console',e))){
   toggleLoungeTv();return;
  }
 }
 if(!enabled())return;
 const mug=loungeMugs.find(m=>within(m.box,x,y));
 if(mug&&onArt('coffee-table',e)){e.stopImmediatePropagation();drinkLoungeMug(mug);return}
 if(onArt('napping-cat',e)){
  const cat=$('layered-napping-cat').getBoundingClientRect();
  sitBesideCat(e.clientX<cat.left+cat.width/2?'left':'right',{x,y});return;
 }
 if(onArt('lounge-wii-console',e)){playWii(x,y);return}
 const stool=stage.kitchenStoolSeat?.(e);
 if(stool){sitAt(stool);return}
 for(const place of seats){
  const [l,t,r,b]=place.area;
  if(!place.sofa&&(x<l||x>r||y<t||y>b))continue;
  if(place.beanbag&&!onArt('lounge-beanbag',e))continue;
  if(place.sofa){
   if(!onArt('sofa',e))continue;
   if(onArt('coffee-table',e)||onArt('lounge-books',e))return;
   sitAt({...cushionAt(x,y),pointer:{x,y}});
  }else sitAt(place);
  break;
 }
});
}

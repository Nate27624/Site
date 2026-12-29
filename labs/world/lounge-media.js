// Share the authored CRT and audio/power controls. Native registration is
// consumed once; only the original 55x50 screen paints on the world context.
import {registerLoungeMedia} from '../../src/rooms/lounge/media.js';
import {createLoungeMediaControls} from '../../src/player/interactions/lounge-media.js';
import {paintRadialHalo} from '../../src/engine/render/radial-light.js';
import {worldPaintHelpers} from './paint-helpers.js';
import {spriteHit} from './sprite-hit.js';
import {paintInBox} from './painter-slots.js';
const noop=()=>{};
const inside=(b,x,y)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3];
export function createWorldLoungeMedia(ctx,map,masks,reduce,{fixed=false}={}){
 const stage=document.createElement('div'),buttons=[];
 const controls=createLoungeMediaControls({
  stage,lookup:()=>null,
  focusTarget(label,box,activate){
   const el=document.createElement('button');
   el.type='button';el.className='world-cat-action';
   el.setAttribute('aria-label',label);
   el.addEventListener('click',activate);
   if(!fixed)document.body.append(el);
   buttons.push({el,box});
   return el;
  }
 });
 let screen,sceneNow=0;
 registerLoungeMedia({
  registerSprite(id,label,box,paint){if(id==='mountain-screen')screen=paint;},
  registerAddition:noop,getContext:()=>ctx,stage,motion:{checked:true},reduce,clockNow:()=>sceneNow*1000,
  contact:noop,groundStain:noop,halo:(...a)=>paintRadialHalo(ctx,...a),...worldPaintHelpers(ctx)
 });
 if(!screen)throw Error('Missing authored TV painter');
 function hit(name,x,y,unit){
  const meta=map.mediaMasks[name];
  return spriteHit(masks[name],meta.size,meta.box,[x,y],unit);
 }
 return {
  wakeWii(){if(stage.dataset.loungeTv==='off')controls.setLoungeTv(true);},
  updateWii(state,t){
   sceneNow=t;
   stage.dataset.loungeWii=state?.playing?'playing':'idle';
   stage.wiiBootAt=state?.bootAt==null?null:state.bootAt*1000;
   stage.wiiStartedAt=state?state.readyAt*1000:null;
  },
  wiiShot(){
   if(!stage.wiiShot||stage.dataset.loungeWii!=='playing'||sceneNow*1000<stage.wiiStartedAt)return null;
   return stage.wiiShot(sceneNow*1000);
  },
  paint(t){
   sceneNow=t;
   paintInBox(ctx,map.boxes['mountain-screen'],55,50,()=>{
    ctx.lineJoin='round';ctx.lineCap='round';screen(reduce.matches?0:t);
   });
  },
  action(x,y,unit){
   if((inside(controls.leftSpeaker,x,y)||inside(controls.rightSpeaker,x,y))&&hit('media-console',x,y,unit)){
    controls.playGuitarRiff();return true;
   }
   if(inside(controls.tvBox,x,y)&&(hit('mountain-screen',x,y,unit)||hit('media-console',x,y,unit))){
    controls.toggleLoungeTv();return true;
   }
   return false;
  },
  resize(left,top,unit){
   for(const {el,box:[l,t,r,b]} of buttons)Object.assign(el.style,{
    left:(left+l*unit)+'px',top:(top+t*unit)+'px',width:(r-l)*unit+'px',height:(b-t)*unit+'px'
   });
  },
  snapshot(){return {power:stage.dataset.loungeTv,playing:stage.dataset.loungeRiff==='playing'};}
 };
}

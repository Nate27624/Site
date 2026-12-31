import {SCENE_WIDTH, SCENE_HEIGHT} from '../engine/core/scene-space.js';
import {createLayeredLayout} from '../engine/scene/scene-layout-model.js';
export function initializeLayout(registeredBounds){
 if(!document.documentElement.classList.contains('layered-home'))return;
 const lookup=id=>document.getElementById(id),stage=lookup('layered-stage');
 const {boxes,order,depthById}=createLayeredLayout({registeredBounds:registeredBounds||stage.realmDefaults||{},hasKitchen:!!lookup('layered-kitchen')});
 function place(el,[x,y,w,h],angle){
  Object.assign(el.style,{left:x/SCENE_WIDTH*100+'%',top:y/SCENE_HEIGHT*100+'%',width:w/SCENE_WIDTH*100+'%',
   height:h/SCENE_HEIGHT*100+'%',transformOrigin:'50% 50%',transform:`rotate(${angle}deg)`});
 }
 for(const [id,box] of Object.entries(boxes)){
  const el=lookup('layered-'+id);el.draggable=false;place(el,box,0);
 }
 for(const [id,z] of depthById){
  const el=lookup('layered-'+id);if(el)el.style.zIndex=String(z);
 }
 // Explicit layout state is also available to retained scene consumers.
 const rotations={};stage.realmSceneLayout={boxes,rotations,depthById,order};
 stage.dispatchEvent(new CustomEvent('layered-layout-change',{detail:{...boxes,rotations,layerOrder:order}}));
}

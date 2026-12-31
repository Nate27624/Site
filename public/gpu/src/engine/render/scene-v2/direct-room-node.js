import {SCENE_WIDTH,SCENE_HEIGHT} from '../../core/scene-space.js';
// The authored layout is the source of room geometry, independent of
// whether the pixels ultimately live in DOM, GPU or a detached texture.
export function projectRoomQuad(box,angle,stage,view,width,height){
 const [x,y,w,h]=box,sx=stage.width/SCENE_WIDTH,sy=stage.height/SCENE_HEIGHT;
 const cx=stage.left+(x+w/2)*sx,cy=stage.top+(y+h/2)*sy;
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),ux=width/view.width,uy=height/view.height;
 return [[-w/2,-h/2],[w/2,-h/2],[-w/2,h/2],[w/2,h/2]].flatMap(([x0,y0])=>{
  const x=x0*sx,y=y0*sy;return [(cx+c*x-s*y-view.left)*ux,(cy+s*x+c*y-view.top)*uy];
 });
}
export function roomGeometryKey(el){const s=el.style;return [s.left,s.top,s.width,s.height,s.transform,s.transformOrigin,s.rotate,s.scale,s.translate].join('|');}
export function directRoomProjection({definition,layout,stage,view,width,height,style}){
 if(!definition||definition.host||!layout?.boxes?.[definition.id]||style.objectFit==='contain'||style.translate&&style.translate!=='none')return null;
 // The room's authored internal animations paint into its registered source.
 // CSS-local transforms that are not the canonical layout transform are
 // still handled by the measured compatibility adapter, never guessed.
 const angle=layout.rotations?.[definition.id]??0;
 if(style.scale&&style.scale!=='none'||style.rotate&&style.rotate!=='none')return null;
 const transform=style.transform&&style.transform!=='none'?new globalThis.DOMMatrixReadOnly(style.transform):null;
 if(transform){const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);if(!transform.is2D||Math.abs(transform.a-c)>1e-5||Math.abs(transform.b-s)>1e-5||Math.abs(transform.c+s)>1e-5||Math.abs(transform.d-c)>1e-5||Math.abs(transform.e)>1e-5||Math.abs(transform.f)>1e-5)return null;}
 return projectRoomQuad(layout.boxes[definition.id],angle,stage,view,width,height);
}

// Host-attached primary canvases often have no DOM id. Their authored
// definition is stable even when the browser stack is rebuilt/reordered.
export function roomSourceId(domId,definition,fallback){
 return domId||(definition?`room/${definition.room}/${definition.id}`:fallback);
}

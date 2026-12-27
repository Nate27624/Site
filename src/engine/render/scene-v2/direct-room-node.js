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
// The production layout writer owns these exact percentage coordinates.
// When the inline contract and centered origin agree, startup need not
// chase the DOM bounding box for the same canonical placement again.
function percentBoxMatches(element,expected){
 const actual=['left','top','width','height'].map(k=>element.style[k]);
 return actual.every((v,i)=>typeof v==='string'&&v.endsWith('%')&&Math.abs(parseFloat(v)-expected[i])<=1e-4);
}
export function canonicalRoomRegistration({element,definition,layout,style}){
 const box=layout?.boxes?.[definition?.id];if(!box||definition.host||style.position!=='absolute'||element.style.transformOrigin!=='50% 50%')return false;
 const [x,y,w,h]=box;return percentBoxMatches(element,[x/SCENE_WIDTH*100,y/SCENE_HEIGHT*100,w/SCENE_WIDTH*100,h/SCENE_HEIGHT*100]);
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

// Bistro leaves already have authored atlas rectangles. Project their
// canonical percentage layout and local rotation without a DOM rectangle
// for every moving pan, stool or fan. The registry proves each pose family
// against the native rectangle before opting it into this path.
export function projectBistroQuad(box,angle,origin,parent,view,width,height){
 const [x,y,w,h]=box,sw=parent.width/488,sh=parent.height/388;
 const left=parent.left+(x-42)*sw,top=parent.top+(y-118)*sh;
 const cw=w*sw,ch=h*sh,ox=origin[0],oy=origin[1],c=Math.cos(angle),s=Math.sin(angle);
 const sx=width/view.width,sy=height/view.height;
 return [[0,0],[cw,0],[0,ch],[cw,ch]].flatMap(([u,v])=>{
  const a=u-ox,b=v-oy;return [(left+ox+c*a-s*b-view.left)*sx,(top+oy+s*a+c*b-view.top)*sy];
 });
}
export function bistroGeometryKey(el){const s=el.style;return [s.left,s.top,s.width,s.height,s.transformOrigin,s.transform,s.scale,s.translate].join('|');}
export function directBistroProjection({element,style,angle,parent,view,width,height}){
 const box=element.atlasBox;
 if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||!parent||!parent.width||!parent.height)return null;
 if(style.position!=='absolute'||style.objectFit==='contain'||['transform','translate','scale'].some(k=>style[k]&&style[k]!=='none'))return null;
 const [x,y,w,h]=box,expected=[(x-42)/488*100,(y-118)/388*100,w/488*100,h/388*100];
 if(!percentBoxMatches(element,expected))return null;
 const origin=style.transformOrigin.split(' ').slice(0,2).map(v=>v.endsWith('px')?parseFloat(v):NaN);
 if(origin.length!==2||!origin.every(Number.isFinite)||!Number.isFinite(angle))return null;
 return projectBistroQuad(box,angle,origin,parent,view,width,height);
}

// Chromium paints ordinary unrotated CSS image/canvas rectangles at
// snapped CSS-pixel edges, even on a fractional device pixel ratio. The
// retained backend must match that registration, not snap GPU pixels.
export function snapCssQuad(geometry,view,width,height,transform=null){
 const sx=width/view.width,sy=height/view.height;
 if(!geometry||Math.abs(geometry[1]-geometry[3])>.0001||Math.abs(geometry[0]-geometry[4])>.0001)return geometry;
 if(transform){
  const {a,d,e,f,ox,oy}=transform;
  if(!(a>0&&d>0))return geometry;
  const l=geometry[0]/sx+view.left,t=geometry[1]/sy+view.top,r=geometry[2]/sx+view.left,b=geometry[5]/sy+view.top;
  // CSS scales/translates the already rasterized local box. Snap its
  // original edges before applying the axis transform, not afterwards.
  const x=l-(1-a)*ox-e,y=t-(1-d)*oy-f;
  const x0=Math.round(x),y0=Math.round(y),x1=Math.round(x+(r-l)/a),y1=Math.round(y+(b-t)/d);
  const left=(x0+(1-a)*ox+e-view.left)*sx,right=(x0+ox+a*(x1-x0-ox)+e-view.left)*sx;
  const top=(y0+(1-d)*oy+f-view.top)*sy,bottom=(y0+oy+d*(y1-y0-oy)+f-view.top)*sy;
  return [left,top,right,top,left,bottom,right,bottom];
 }
 return geometry.map((value,i)=>i%2===0?(Math.round(value/sx+view.left)-view.left)*sx:(Math.round(value/sy+view.top)-view.top)*sy);
}

// Chromium rasterizes the unrotated CSS paint box before applying a pure
// rotation around its original computed origin. Reconstruct that box from
// the measured/projected corners, snap its edges once, then apply exactly
// the same rotation. Skew, scale, compound transforms and unsupported
// geometry must retain their compatibility-adapter placement.
export function snapRotatedCssQuad(geometry,view,width,height,angle,origin){
 if(!geometry||geometry.length!==8||!geometry.every(Number.isFinite)||!Number.isFinite(angle)||!origin?.every(Number.isFinite))return geometry;
 const sx=width/view.width,sy=height/view.height,c=Math.cos(angle),s=Math.sin(angle);
 if(!(sx>0&&sy>0))return geometry;
 const [ox,oy]=origin;
 if(!Number.isFinite(ox)||!Number.isFinite(oy))return geometry;
 const [x0,y0,x1,y1,x2,y2]=geometry;
 const ux=(x1-x0)/sx,uy=(y1-y0)/sy,vx=(x2-x0)/sx,vy=(y2-y0)/sy;
 const w=Math.hypot(ux,uy),h=Math.hypot(vx,vy);
 if(!(w>0&&h>0)||Math.abs(ux-w*c)>.08||Math.abs(uy-w*s)>.08||Math.abs(vx+h*s)>.08||Math.abs(vy-h*c)>.08)return geometry;
 const left=x0/sx+view.left-ox+c*ox-s*oy,top=y0/sy+view.top-oy+s*ox+c*oy;
 const l=Math.round(left),t=Math.round(top),rw=Math.round(left+w)-l,rh=Math.round(top+h)-t;
 if(!(rw>0&&rh>0))return geometry;
 return [[0,0],[rw,0],[0,rh],[rw,rh]].flatMap(([x,y])=>{
  const dx=x-ox,dy=y-oy;return [(l+ox+c*dx-s*dy-view.left)*sx,(t+oy+s*dx+c*dy-view.top)*sy];
 });
}

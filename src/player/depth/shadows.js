import {SCENE_WIDTH,SCENE_HEIGHT} from "../../engine/core/scene-space.js";
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';

// Clip to the gradient's nontransparent footprint in receiver coordinates.
// The original full-image mask retains its exact scale and registration.
// Keep a two scene-pixel transparent guard around each gradient edge.
export function cropShadowGeometry(box,p,deg){
 const [x,y,w,h]=box;
 if(!(w>0&&h>0))return null;
 const u=p.u*w/100,v=p.v*h/100,rx=p.rx*w/100,ry=p.ry*h/100;
 const cw=Math.min(w,Math.ceil(2*rx+4)),ch=Math.min(h,Math.ceil(2*ry+4));
 const l=Math.max(0,Math.min(w-cw,Math.floor(u-cw/2))),t=Math.max(0,Math.min(h-ch,Math.floor(v-ch/2)));
 const percent=(a,b)=>100*a/b;
 const mx=w===cw?0:percent(l,w-cw),my=h===ch?0:percent(t,h-ch);
 return {box:[x+l,y+t,cw,ch],origin:[percent(w/2-l,cw),percent(h/2-t,ch)],
  maskSize:[percent(w,cw),percent(h,ch)],maskPosition:[mx,my],
  gradient:{u:percent(u-l,cw),v:percent(v-t,ch),rx:percent(rx,cw),ry:percent(ry,ch)},deg};
}

// Shadows have their own receiver geometry and source-alpha masks; the
// controller consumes movement and depth decisions without owning them.
export function createObjectShadows({stage,lookup,cursor,layoutBases,maskSupported,
 getLayout,getLast,enabled,layerDepth,behindSprite,getContacts,requestFrame}) {
 // In the performance-first low-resolution scene, the independent CSS
 // receiver masks are no longer part of the presentation. Keep the
 // floor/player shadow and depth response; avoid invisible mask work.
 const profile=sceneV2Profile(runtimeOptions.batch),sharp=profile?.sharpGpu===true||profile?.sharpCpu===true;
 if(profile&&!sharp)return {clearObjectShadows:()=>{},updateObjectShadows:()=>{}};
 const $=lookup,W=SCENE_WIDTH,H=SCENE_HEIGHT;
// Each receiving layer is composited immediately after its matching sprite, at the
// same z-index. Its mask is the exact sprite alpha, not the bounding rectangle.
// The rug is already a floor receiver, so do not darken it a second time.
const objectShadowToggle=$('layered-object-shadow-toggle');
const cropShadows=runtimeOptions.shadow==='crop'&&document.documentElement.dataset.sceneRender==='light';
const objectShadows=Object.keys(layoutBases).filter(id=>id!=='rocket'&&id!=='koi-pond').map(id=>{
 const im=$('layered-'+id),el=document.createElement('span');
 el.className='layered-object-shadow';el.dataset.receiver=id;el.hidden=true;
 el.setAttribute('aria-hidden','true');im.after(el);
 return {id,im,el,z:getComputedStyle(im).zIndex,src:null,geometry:null};
});
let shadowKey='';
function publishShadows(samples){
 if(!sharp)return;
 const key=JSON.stringify([...samples].map(([el,p])=>[el.id,p]));
 if(key===shadowKey)return;shadowKey=key;stage.sceneV2ShadowSamples=samples;stage.sceneV2ShadowRevision=(stage.sceneV2ShadowRevision??0)+1;
}
function clearObjectShadows(){for(const {el} of objectShadows)el.hidden=true;stage.dataset.shadowReceivers='';publishShadows(new Map());}
function shadowSample(x,y,roll,overlap){
 // Small offset suggests the warm overhead light; hovering broadens and softens.
 return {x:x+4,y:y+(overlap?4:roll?1:10),rx:overlap?24:roll?21:29,ry:overlap?13:roll?10:14,alpha:overlap?.25:roll?.30:.23};
}
function localShadow(sample,box,deg){
 const [x,y,w,h]=box,cx=x+w/2,cy=y+h/2,a=-deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=sample.x-cx,dy=sample.y-cy;
 const u=w/2+c*dx-s*dy,v=h/2+s*dx+c*dy;
 // Conservative bounding radius, only to cull off-object shadows. The alpha mask
 // performs exact silhouette clipping, including transparent holes.
 const reach=Math.max(sample.rx,sample.ry);
 if(u+reach<0||v+reach<0||u-reach>w||v-reach>h)return null;
 return {u:u/w*100,v:v/h*100,rx:sample.rx/w*100,ry:sample.ry/h*100};
}
function updateObjectShadows(x,y,roll,overlap){
 const shadowLayout=getLayout();
 if(!maskSupported||!objectShadowToggle.checked||!enabled()||cursor.hidden){clearObjectShadows();return}
 const sample=shadowSample(x,y,roll,overlap),active=[],samples=sharp?new Map():null;
 for(const o of objectShadows){
  const {id,im,el}=o,box=shadowLayout[id]||layoutBases[id],deg=shadowLayout.rotations?.[id]||0;
  const p=localShadow(sample,box,deg);
  if(!p){if(!el.hidden)el.hidden=true;continue}
  const src=im.getAttribute('src'),z=layerDepth(id);
  // The kitchen's upper-left corner is open sky above the rooftop stairs.
  const openSky=id==='kitchen'&&p&&p.u+p.rx<22&&p.v+p.ry<15;
  if(!p||openSky||behindSprite(id,x,y)||(id==='rug'&&z<layerDepth('player-fx'))||im.hidden||!src||!im.complete||!im.naturalWidth){el.hidden=true;continue}
  if(sharp){
   samples.set(im,{...p,alpha:sample.alpha});
   if(im.hasAttribute('data-scene-v2-source')){if(!el.hidden)el.hidden=true;active.push(id);continue;}
  }
  const crop=cropShadows?cropShadowGeometry(box,p,deg):null;
  const geometry=crop?.box||box;
  const key=geometry.join(',')+':'+deg+':'+z+':'+(crop?.origin.join(',')||'');
  if(o.geometry!==key){
   const [bx,by,bw,bh]=geometry;Object.assign(el.style,{left:bx/W*100+'%',top:by/H*100+'%',width:bw/W*100+'%',height:bh/H*100+'%',transform:'rotate('+deg+'deg)',zIndex:String(z)});
   if(crop){
    const pair=a=>a.map(v=>v+'%').join(' ');
    Object.assign(el.style,{transformOrigin:pair(crop.origin),maskSize:pair(crop.maskSize),webkitMaskSize:pair(crop.maskSize),maskPosition:pair(crop.maskPosition),webkitMaskPosition:pair(crop.maskPosition)});
   }
   o.geometry=key;
  }
  if(o.src!==src){const url='url("'+src+'")';el.style.maskImage=url;el.style.webkitMaskImage=url;o.src=src}
  const gradient=crop?.gradient||p;
  const background='radial-gradient(ellipse '+gradient.rx+'% '+gradient.ry+'% at '+gradient.u+'% '+gradient.v+'%, rgba(25,20,34,'+sample.alpha+') 0%, rgba(32,25,39,'+(sample.alpha*.45)+') 55%, rgba(32,25,39,0) 100%)';
  if(el.style.backgroundImage!==background)el.style.backgroundImage=background;
  el.hidden=false;active.push(id);
 }
 stage.dataset.shadowReceivers=active.join(' ');if(sharp)publishShadows(samples);
}
function refreshObjectShadows(){const last=getLast();if(last)requestFrame();if(last&&!cursor.hidden){const contact=getContacts(last.x,last.y),overlap=contact.blocked(last.x,last.y);updateObjectShadows(last.x,last.y,!overlap&&!!contact.surface(last.x,last.y),overlap)}else clearObjectShadows();}
objectShadowToggle.addEventListener('input',refreshObjectShadows);
const shadowObserver=new MutationObserver(refreshObjectShadows);
for(const {im} of objectShadows){shadowObserver.observe(im,{attributes:true,attributeFilter:sharp?['hidden','src','data-scene-v2-source']:['hidden','src']});im.addEventListener('load',refreshObjectShadows)}
 return {clearObjectShadows,updateObjectShadows};
}

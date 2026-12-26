import {SCENE_WIDTH,SCENE_HEIGHT} from "../../engine/core/scene-space.js";

// Shadows have their own receiver geometry and source-alpha masks; the
// controller consumes movement and depth decisions without owning them.
export function createObjectShadows({stage,lookup,cursor,layoutBases,maskSupported,
 getLayout,getLast,enabled,layerDepth,behindSprite,getContacts,requestFrame}) {
 const $=lookup,W=SCENE_WIDTH,H=SCENE_HEIGHT;
// Each receiving layer is composited immediately after its matching sprite, at the
// same z-index. Its mask is the exact sprite alpha, not the bounding rectangle.
// The rug is already a floor receiver, so do not darken it a second time.
const objectShadowToggle=$('layered-object-shadow-toggle');
const objectShadows=Object.keys(layoutBases).filter(id=>id!=='rocket'&&id!=='koi-pond').map(id=>{
 const im=$('layered-'+id),el=document.createElement('span');
 el.className='layered-object-shadow';el.dataset.receiver=id;el.hidden=true;
 el.setAttribute('aria-hidden','true');im.after(el);
 return {id,im,el,z:getComputedStyle(im).zIndex,src:null,geometry:null};
});
function clearObjectShadows(){for(const {el} of objectShadows)el.hidden=true;stage.dataset.shadowReceivers=''}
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
 const sample=shadowSample(x,y,roll,overlap),active=[];
 for(const o of objectShadows){
  const {id,im,el}=o,box=shadowLayout[id]||layoutBases[id],deg=shadowLayout.rotations?.[id]||0,src=im.getAttribute('src');
  const p=localShadow(sample,box,deg);
  if(!p){if(!el.hidden)el.hidden=true;continue}
  const z=layerDepth(id);
  // The kitchen's upper-left corner is open sky above the rooftop stairs.
  const openSky=id==='kitchen'&&p&&p.u+p.rx<22&&p.v+p.ry<15;
  if(!p||openSky||behindSprite(id,x,y)||(id==='rug'&&z<layerDepth('player-fx'))||im.hidden||!src||!im.complete||!im.naturalWidth){el.hidden=true;continue}
  const key=box.join(',')+':'+deg+':'+z;
  if(o.geometry!==key){const [bx,by,bw,bh]=box;Object.assign(el.style,{left:bx/W*100+'%',top:by/H*100+'%',width:bw/W*100+'%',height:bh/H*100+'%',transform:'rotate('+deg+'deg)',zIndex:String(z)});o.geometry=key}
  if(o.src!==src){const url='url("'+src+'")';el.style.maskImage=url;el.style.webkitMaskImage=url;o.src=src}
  el.style.backgroundImage='radial-gradient(ellipse '+p.rx+'% '+p.ry+'% at '+p.u+'% '+p.v+'%, rgba(25,20,34,'+sample.alpha+') 0%, rgba(32,25,39,'+(sample.alpha*.45)+') 55%, rgba(32,25,39,0) 100%)';
  el.hidden=false;active.push(id);
 }
 stage.dataset.shadowReceivers=active.join(' ');
}
function refreshObjectShadows(){const last=getLast();if(last)requestFrame();if(last&&!cursor.hidden){const contact=getContacts(),overlap=contact.blocked(last.x,last.y);updateObjectShadows(last.x,last.y,!overlap&&!!contact.surface(last.x,last.y),overlap)}else clearObjectShadows();}
objectShadowToggle.addEventListener('input',refreshObjectShadows);
const shadowObserver=new MutationObserver(refreshObjectShadows);
for(const {im} of objectShadows){shadowObserver.observe(im,{attributes:true,attributeFilter:['hidden','src']});im.addEventListener('load',refreshObjectShadows)}
 return {clearObjectShadows,updateObjectShadows};
}

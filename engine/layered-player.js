(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),toggle=$('layered-player-toggle'),motion=$('layered-motion-toggle'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const W=1344,H=756;
// The stage is centered in the viewport. Read its bounds once per layout,
// before pointer placement, masks and rail windows write styles.
let bounds=null;
function stageRect(){return bounds??=stage.getBoundingClientRect()}
stage.playerBounds=stageRect;
function invalidateBounds(){bounds=null}
new ResizeObserver(invalidateBounds).observe(stage);
new MutationObserver(invalidateBounds).observe(stage,{attributes:true,attributeFilter:['style']});
window.addEventListener('resize',invalidateBounds);
window.addEventListener('scroll',invalidateBounds,true);
stage.addEventListener('layered-layout-change',invalidateBounds);
stage.addEventListener('layered-edit-mode',invalidateBounds);

// Manually registered polygons on the approved raw house, in native image coordinates.
// Narrow stair and roof surfaces have separate receiver IDs to prevent trails bridging tiers.
const surfaces=[
 ['roof',[[977,253],[1083,223],[1298,248],[1180,292]]],
 ['upper',[[80,374],[152,333],[348,303],[418,306],[508,289],[530,278],[705,247],[833,255],[833,434],[925,401],[1007,433],[1190,480],[1298,446],[1313,448],[1058,555],[789,505],[696,487],[650,512],[484,480],[328,433],[330,377],[225,359],[158,378],[80,357]]],
 ['garden-walk',[[100,358],[328,357],[372,456],[320,527],[75,525]]],
 ['lounge',[[47,513],[162,495],[229,475],[324,446],[475,389],[673,441],[760,492],[645,520],[604,568],[426,630],[298,637],[197,606],[24,525]]],
 ['main-stairs',[[675,505],[764,518],[669,659],[578,641]]],
 ['landing',[[511,657],[578,637],[669,660],[697,682],[647,706],[505,673]]],
 ['basement',[[700,677],[782,624],[855,603],[974,640],[1059,685],[989,728],[904,711],[841,751],[765,733],[648,713]]]
];
const baseFootprints=[
 ...($('layered-kitchen')?[['kitchen',[[48,316],[169,292],[239,292],[355,295],[350,346],[208,367],[50,348]],367,4]]:[]),
 ['sofa',[[290,436],[310,416],[462,393],[628,417],[627,450],[582,465],[503,439],[469,437],[354,485],[291,463]],485,5],
 ['coffee-table',[[420,477],[517,477],[539,498],[501,513],[420,497]],511,6],
 ['workstation',[[860,441],[995,393],[1138,441],[1091,461],[1061,448],[1061,428],[997,407],[938,428],[938,448],[905,461]],461,5],
 ['desk-chair',[[976,445],[1007,445],[1017,460],[1003,467],[979,463],[971,454]],467,7],
 ['potted-plant',[[1163,415],[1170,411],[1179,411],[1186,416],[1185,421],[1174,424],[1164,421]],424,7],
 ['blossom-tree',[[99,496],[139,475],[185,481],[197,489],[172,503],[133,510],[105,506]],510,7],
 ['media-console',[[201,461],[305,436],[320,468],[231,493],[204,488]],493,6],
 ['koi-pond',[[21,533],[165,506],[337,511],[441,550],[423,611],[294,635],[209,621],[42,552]],635,8]
];
let footprints=baseFootprints;
const layoutBases={...($('layered-kitchen')?{kitchen:[27,0,523,424]}:{}),"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"workstation":[857,341,284,121],"desk-monitors":[919,332,150,56],"desk-chair":[969,400,49,67],"potted-plant":[1145,362,55,62],"blossom-tree":[42,335,190,176],"koi-pond":[12,484,448,256],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]};
// Traced contact paths follow the feet of the posts, not the full rail bounding boxes.
const railPaths=[
 {id:'garden-vines',box:[961,210,316,146],paths:[[[965,255],[1179,292],[1254,262]]]},
 {id:'stair-rail-left',z:9,paths:[[[585,630],[508,668],[635,707]]]},
 {id:'stair-rail-right',z:10,paths:[[[773,514],[668,648],[698,678]]]},
 // Follow the curved rear sill through the lantern posts.
 {id:'observatory-rail',box:[543,193,312,90],paths:[[[552,271],[610,260],[670,253],[745,250],[810,253],[845,256]]]}
];
// Ground contact in local percentages. Sloped fronts can have several feet,
// particularly the inside corners of the sectional and the study desk.
// Each row shares one depth line, but uses every part's own live silhouette.
const depthGroups=[
 ['sofa napping-cat',[[0,82],[18,99],[27,91],[57,57],[87,82],[100,68]]],
 ['coffee-table',[[0,66],[47,99],[100,71]]],
 ['lounge-books',95],
 ['media-console mountain-screen',[[0,80],[25,98],[100,78]]],
 ['blossom-tree',96],['tree-roots',94],['pond-turtle',78],['pond-lamp',96],['pond-frog',91],
 ['workstation desk-monitors desk-keys desk-keyboard-left desk-mug desk-succulent',
  [[0,88],[15,99],[45,70],[85,99],[100,86]]],
 ['desk-chair',96],['portrait',98],
 ['crystal-cabinet cabinet-globe cabinet-drawer-0 cabinet-drawer-1',96],
 ['lectern open-journal',94],['brass-scope',96],
 ['garden-table tea-light',95],['reading-chair',95],
 ['lab-bench lab-drawers lab-puppy lab-tools',[[0,74],[58,99],[100,78]]],
 ['server-rack',98],['lab-vials',96],['lab-core',97],['lab-bin',98],
 ['mailbox mail-post mail-door mail-letter mail-flag mail-garden',94],
 ...['study-palm','potted-plant','balcony-palm','lab-planter']
   .map(id=>[id,96])
].map(([names,front])=>({ids:names.split(' '),front}));
function contactY(front,u){
 if(typeof front==='number')return front;
 for(let i=1;i<front.length;i++){
  const [x0,y0]=front[i-1],[x1,y1]=front[i];
  if(u<=x1)return y0+(y1-y0)*Math.max(0,(u-x0)/(x1-x0));
 }
 return front[front.length-1][1];
}
function frontGap(box,front,x,y){
 const [l,t,w,h]=box;
 return t+h*contactY(front,100*(x-l)/w)/100-y;
}
function behindSprite(id,x,y){
 const group=depthGroups.find(row=>row.ids.includes(id));
 const box=group&&shadowLayout[group.ids[0]];
 return box&&frontGap(box,group.front,x,y)>0;
}
let shadowLayout=layoutBases;
function railSegments(layout){
 const extra=Object.entries(stage.terraceSpans||{}).map(([id,{box,paths,contactPaths}])=>({id,box,paths:contactPaths||paths}));
 return [...railPaths,...extra].map(({id,z,paths,box})=>{
  const b=box||layoutBases[id],q=layout[id]||b,sx=q[2]/b[2],sy=q[3]/b[3],cx=q[0]+q[2]/2,cy=q[1]+q[3]/2,a=(layout.rotations?.[id]||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const project=([x,y])=>{const u=q[0]+(x-b[0])*sx-cx,v=q[1]+(y-b[1])*sy-cy;return [cx+c*u-s*v,cy+s*u+c*v]};
  return {id,z,box:b,width:Math.max(3,6*Math.min(sx,sy)),height:Math.max(15,(stage.terraceSpans?.[id]?.lamp?94:46)*sy),segments:paths.flatMap(path=>{const p=path.map(project);return p.slice(1).map((v,i)=>[p[i],v])})}
 })
}
let activeRails=railSegments(layoutBases);
function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/d)):0;return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)}
function railContact(x,y,rail){return rail.segments.some(([a,b])=>segmentDistance(x,y,a,b)<=rail.width)}
stage.addEventListener('layered-layout-change',e=>{const boxes=e.detail;shadowLayout=boxes;activeRails=railSegments(boxes);footprints=baseFootprints.map(([id,p,front,z])=>{const b=layoutBases[id],q=boxes[id];if(!b||!q)return [id,p,front,z];const sx=q[2]/b[2],sy=q[3]/b[3],cx=q[0]+q[2]/2,cy=q[1]+q[3]/2,a=(boxes.rotations?.[id]||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);const points=p.map(([x,y])=>{const dx=q[0]+(x-b[0])*sx-cx,dy=q[1]+(y-b[1])*sy-cy;return [cx+c*dx-s*dy,cy+s*dx+c*dy]});const delta=(front-Math.max(...p.map(v=>v[1])))*sy;return [id,points,Math.max(...points.map(v=>v[1]))+delta,z]})});
function inside(x,y,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes}return yes}
function surface(x,y){for(const [id,p] of surfaces)if(inside(x,y,p))return id;return null}
function layerDepth(id){const el=$('layered-'+id);return el?Number(el.style.zIndex||getComputedStyle(el).zIndex)||0:0}
function physicalLayer(id){return !!$('layered-'+id)&&!$('layered-'+id).hidden&&layerDepth(id)>layerDepth('house')}
function intersectingObjects(x,y){return [...footprints.filter(([id,p])=>physicalLayer(id)&&inside(x,y,p)).map(([id])=>id),...activeRails.filter(r=>physicalLayer(r.id)&&railContact(x,y,r)).map(r=>r.id)]}
function blocked(x,y){return intersectingObjects(x,y).length>0}
function receiver(x,y){return blocked(x,y)?null:surface(x,y)}
function projection(x,y){const direct=receiver(x,y);if(direct)return {x,y,id:direct,dist:0};for(let dy=3;dy<=112;dy+=3){const id=receiver(x,y+dy);if(id)return {x,y:y+dy,id,dist:dy}}return null}
const cursor=document.createElement('span');cursor.id='layered-player';cursor.hidden=true;cursor.setAttribute('aria-hidden','true');cursor.dataset.drive='flight';cursor.innerHTML='<span class="bot-trail"></span><span class="bot-wheel bot-wheel-left"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-wheel bot-wheel-right"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-thruster"></span>';
cursor.insertAdjacentHTML('beforeend',`<svg class="pointer-pal" viewBox="0 0 35 36" width="35" height="36" style="position:absolute;left:0;top:0;overflow:visible;z-index:4" stroke="#241d31" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
 <g class="pointer-arrow" style="transform-origin:15px 14px;transform:rotate(var(--arrow-turn))">
  <path fill="#fffbed" d="M15 -5L30 23 19 20 19 30 11 30 11 20 0 23Z"/>
  <path fill="#86dcd4" stroke="none" d="M2 21L7 13 5 19 12 18 12 28 18 28 18 29 12 29 12 19Z M18 18L25 19 22 10 28 21Z"/>
 </g>
 <g transform="translate(4.5 0)">
  <path stroke="#ff9981" d="M4.7 17h1M16.3 16.7h1"/>
  <g class="pointer-gaze">
   <g class="pointer-eyes" fill="#232137" stroke="none">
    <rect x="5.6" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <rect x="12.4" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <circle fill="white" cx="6.7" cy="12.5" r=".65"/><circle fill="white" cx="13.5" cy="12.5" r=".65"/>
   </g>
   <path class="pointer-happy" opacity="0" d="M5.5 14.5Q7 10.5 9 14.5M12 14.5Q14 10.5 15.5 14.5" fill="none" stroke-width="1.7"/>
   <path d="M9.4 16.8Q10.8 18.6 12.1 16.7" fill="none" stroke-width="1.25"/>
  </g>
  <g style="transform:var(--cap-pose)"><g class="pointer-hat" stroke-width="1.45">
   <g transform="rotate(23 15 8)">
    <path d="M9 8L10 2Q14 -.8 20 2L21 8Z" fill="#d78949"/>
    <path d="M12 2.8L16 2" stroke="#ffdc8e"/>
    <path d="M10 5.5H20" stroke="#533348" stroke-width="2.4"/>
    <path fill="#ffce78" d="M6 7Q15 6 24 7L23 9Q14 10 7 9Z"/>
   </g>
  </g>
 </g>
 </g>
</svg>`);
const wiiRemote=document.createElementNS('http://www.w3.org/2000/svg','svg');
wiiRemote.classList.add('wii-remote');wiiRemote.setAttribute('viewBox','0 0 35 36');
wiiRemote.setAttribute('aria-hidden','true');wiiRemote.style.cssText='position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;pointer-events:none;z-index:5';
wiiRemote.hidden=true;wiiRemote.style.display='none';
wiiRemote.innerHTML=`<g class="wii-swing">
 <path d="M8 24Q2 25-2 19" fill="none" stroke="#1b1724" stroke-width="2.1" stroke-linecap="round"/>
 <g transform="translate(-4 16) rotate(-36)">
  <path d="M-2 9Q-8 12-5 15" fill="none" stroke="#b5b3c8" stroke-width=".75"/>
  <rect x="-3.3" y="-8.5" width="6.6" height="18" rx="2" fill="#fbfaff" stroke="#423c5a" stroke-width="1"/>
  <path d="M-.1-6v3m-1.5-1.5h3" stroke="#636080" stroke-width="1" stroke-linecap="round"/>
  <circle cy="-1.4" r=".76" fill="#8194ad"/><circle cy="4.8" r=".61" fill="#7e7298"/>
  <circle cx="-1.55" cy="7.1" r=".63" fill="#20a5ff"/>
  <path d="M-4.6 2Q-3.9 .9-2.9 1.3L-1.6 2.8Q-.4 3.7-1 4.8Q-1.6 6.1-3.6 6.2Q-5.8 6-5.6 3.9Z" fill="#fffbed" stroke="#38253d" stroke-width="1"/>
 </g>
 </g>`;
cursor.append(wiiRemote);
const wiiDisc=document.createElementNS('http://www.w3.org/2000/svg','svg');
wiiDisc.classList.add('wii-disc');wiiDisc.setAttribute('viewBox','0 0 35 36');
wiiDisc.setAttribute('aria-hidden','true');
wiiDisc.style.cssText='display:none;position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;pointer-events:none;z-index:5';
wiiDisc.innerHTML=`<path class="disc-arm" fill="none" stroke="#201728" stroke-width="2.1" stroke-linecap="round"/>
 <g class="disc-hand">
  <path fill="#fff9e9" stroke="#33263f" stroke-width=".85" d="M3-.7Q4-2 5-1L6.3.7Q6.8 1.9 5.6 2.2L3.2 2.1Q2.2 1.3 3-.7Z"/>
  <g class="disc-platter" transform="rotate(-16)">
   <ellipse rx="5.5" ry="2.65" fill="#d9dcf8" stroke="#625175" stroke-width=".75"/>
   <path d="M-3.8.9Q-1.7-1.5 1.8-1.9M1.4 1.7L4.1.8" fill="none" stroke="#f6fffa" stroke-width=".75"/>
   <ellipse rx="1.13" ry=".58" fill="#8f82ac"/>
  </g>
 </g>
 <g class="disc-ready" opacity="0" transform="translate(6 14)">
  <ellipse rx="6.3" ry="2.4" fill="#77cfff" opacity=".28"/>
  <path d="M-3.2 0L3.2-1.2" stroke="#a9ebff" stroke-width="1.45" stroke-linecap="round"/>
 </g>`;
cursor.append(wiiDisc);
const discArm=wiiDisc.querySelector('.disc-arm'),discHand=wiiDisc.querySelector('.disc-hand'),
 discPlatter=wiiDisc.querySelector('.disc-platter'),discReady=wiiDisc.querySelector('.disc-ready');
let wiiLoadFrame=0;
function clearWiiLoad(){
 cancelAnimationFrame(wiiLoadFrame);wiiLoadFrame=0;
 if(stage.dataset.wiiLoading){
  delete stage.dataset.wiiLoading;
  wiiDisc.style.display='none';cursor.style.translate='';
 }
}
function bootWii(now){
 if(stage.wiiBootAt!=null)return;
 stage.wiiBootAt=now;stage.wiiStartedAt=now+1380;
 stage.dispatchEvent(new Event('lounge-wii-change'));
}
function setWii(playing){
 if((stage.dataset.loungeWii==='playing')===playing&&stage.wiiBootAt==null)return;
 stage.dataset.loungeWii=playing?'playing':'idle';
 wiiRemote.style.display=playing?'':'none';wiiRemote.hidden=!playing;
 if(playing){
  const now=performance.now();
  if(stage.wiiBootAt==null||!animate()){stage.wiiBootAt=null;stage.wiiStartedAt=now}
  cursor.style.setProperty('--wii-wait',Math.max(0,stage.wiiStartedAt-now)+'ms');
 }else{
  stage.wiiBootAt=null;
  cursor.style.removeProperty('--wii-wait');
 }
 stage.dispatchEvent(new Event('lounge-wii-change'));
}
// Each receiving layer is composited immediately after its matching sprite, at the
// same z-index. Its mask is the exact sprite alpha, not the bounding rectangle.
// The rug is already a floor receiver, so do not darken it a second time.
const objectShadowToggle=$('layered-object-shadow-toggle');
const maskSupported=CSS.supports('mask-image','url("x")')||CSS.supports('-webkit-mask-image','url("x")');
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
function refreshObjectShadows(){if(last)requestFrame();if(last&&!cursor.hidden)updateObjectShadows(last.x,last.y,!!receiver(last.x,last.y),blocked(last.x,last.y));else clearObjectShadows();}
objectShadowToggle.addEventListener('input',refreshObjectShadows);
const shadowObserver=new MutationObserver(refreshObjectShadows);
for(const {im} of objectShadows){shadowObserver.observe(im,{attributes:true,attributeFilter:['hidden','src']});im.addEventListener('load',refreshObjectShadows)}
const canvas=document.createElement('canvas');canvas.id='layered-player-fx';canvas.width=W;canvas.height=H;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');stage.append(canvas,cursor);const g=canvas.getContext('2d');
// Mask the pointer itself, so a moving branch can pass across its face
// without copying any floor, glow or furniture back over the scene.
// Sample only 48 x 56 CSS pixels, including the hat, tip and hover ring.
// Read the same frame displayed on the stage, including while the pointer is still.
const blossoms=$('layered-blossom-tree');
blossoms.addEventListener('sway-frame',()=>{
 if(!last||cursor.hidden)return;
 const box=shadowLayout['blossom-tree'];
 if(!box)return;
 const [x,y,w,h]=box,pad=56*W/(stageRect().width||W);
 if(last.x>=x-pad&&last.x<=x+w+pad&&last.y>=y-pad&&last.y<=y+h+pad)requestFrame();
});
const stencil=document.createElement('canvas');
stencil.width=96;stencil.height=112;
const ink=stencil.getContext('2d',{willReadFrequently:true});
const maskDefs=document.createElementNS('http://www.w3.org/2000/svg','svg');
maskDefs.setAttribute('aria-hidden','true');
maskDefs.style.cssText='position:absolute;width:0;height:0;pointer-events:none';
maskDefs.innerHTML=`<defs>
 <mask id="pointer-depth" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="-9" y="-12" width="48" height="56" mask-type="luminance">
  <rect x="-9" y="-12" width="48" height="56" fill="white"/>
  <g transform="translate(-9 -12) scale(.5)" fill="black">
   <path opacity=".20"/><path opacity=".43"/><path opacity=".62"/>
  </g>
 </mask>
</defs>`;
stage.append(maskDefs);
const maskPaths=[...maskDefs.querySelectorAll('path')];
let liveDepth=false;
function clearDepth(){
 liveDepth=false;
 if(cursor.style.maskImage||cursor.style.webkitMaskImage){
  cursor.style.maskImage='';cursor.style.webkitMaskImage='';
 }
 delete cursor.dataset.objectOverlap;
}
// Ignore soft shadow pixels. Three strengths preserve anti-aliased edges
// and leave a dim locator when the entire arrow is behind a solid sprite.
// Sample fixed artwork once at stencil resolution. Build one image per idle
// callback, falling back to normal drawing until its alpha plane is ready.
const alphaPlanes=new WeakMap(),pendingPlanes=new Map();
const alphaBuffer=new Uint8Array(96*112);
let planeTask=false;
function buildPlane(){
 planeTask=false;
 const item=pendingPlanes.entries().next().value;
 if(!item)return;
 const [el,{src,w,h}]=item;
 pendingPlanes.delete(el);
 if(el.complete&&el.naturalWidth&&el.src===src){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(el,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);
  for(let i=0;i<alpha.length;i++)alpha[i]=data[4*i+3];
  alphaPlanes.set(el,{src,w,h,alpha});
  c.width=c.height=0;
 }
 schedulePlane();
}
function schedulePlane(){
 if(planeTask||!pendingPlanes.size||document.hidden)return;
 planeTask=true;
 if(window.requestIdleCallback)requestIdleCallback(buildPlane,{timeout:1200});
 else setTimeout(buildPlane,40);
}
function staticPlane(el,box,s){
 const w=Math.round(2*s*box[2]),h=Math.round(2*s*box[3]),src=el.src;
 if(!src||w<1||h<1||w*h>1200000)return null;
 const cached=alphaPlanes.get(el);
 if(cached&&cached.src===src&&cached.w===w&&cached.h===h)return cached;
 pendingPlanes.set(el,{src,w,h});schedulePlane();return null;
}
function warmPlanes(){
 const scale=stageRect().width/W;
 for(const {ids} of depthGroups)for(const id of ids){
  const el=$('layered-'+id),box=shadowLayout[id];
  if(el instanceof HTMLImageElement&&el!==blossoms&&box&&el.complete&&el.naturalWidth)staticPlane(el,box,scale);
 }
}
window.addEventListener('load',warmPlanes,{once:true});
document.addEventListener('visibilitychange',schedulePlane);
function addPlane({alpha,w,h},x,y,opacity){
 const x0=Math.max(0,x),x1=Math.min(96,x+w),y1=Math.min(112,y+h);
 for(let j=Math.max(0,y);j<y1;j++){
  let src=(j-y)*w+x0-x,dst=j*96+x0;
  for(let i=x0;i<x1;i++,src++,dst++){
   const a=alpha[src]*opacity;
   alphaBuffer[dst]=Math.round(a+alphaBuffer[dst]*(1-a/255));
  }
 }
}
function applyDepth(fixed,dynamic){
 const {width:w,height:h}=stencil;
 const pixels=dynamic?ink.getImageData(0,0,w,h).data:null,lines=['','','',''];
 let covered=0;
 for(let j=0;j<h;j++){
  let start=0,level=0;
  for(let i=0;i<=w;i++){
   const offset=j*w+i;
   const live=pixels&&i<w?pixels[offset*4+3]:0;
   const alpha=fixed&&i<w?live+alphaBuffer[offset]*(1-live/255):live;
   const k=alpha<78?0:alpha<139?1:alpha<206?2:3;
   if(k&&(i-48)**2+(j-52)**2<529)covered+=k;
   if(level===k)continue;
   if(level)lines[level]+='M'+start+' '+j+'h'+(i-start)+'v1H'+start+'Z';
   start=i;level=k;
  }
 }
 if(!lines[1]&&!lines[2]&&!lines[3]){
  cursor.style.maskImage='';cursor.style.webkitMaskImage='';
 }else{
  maskPaths.forEach((p,i)=>{if(p.getAttribute('d')!==lines[i+1])p.setAttribute('d',lines[i+1])});
  const url='url("#pointer-depth")';
  cursor.style.webkitMaskImage=url;cursor.style.maskImage=url;
 }
 // Give the exposed portion a subtle fade only on a substantial overlap.
 cursor.toggleAttribute('data-object-overlap',covered>600);
}
let bistro=null,kitchenParts=[];
function drawObjectDepth(rect){
 if(!last||cursor.hidden||!maskSupported||cursor.dataset.greenhouseExit==='seat'){clearDepth();return}
 const {x,y}=last,s=rect.width/W;
 if(!s){clearDepth();return}
 const left=x*s-23,top=y*s-44;
 let painted=false,fixed=false;
 liveDepth=false;
 function paint(el,box,gap){
  if(!el||el.hidden||!box||gap<=0)return;
  const [bx,by,w,h]=box;
  if(bx*s>=left+48||by*s>=top+56||(bx+w)*s<=left||(by+h)*s<=top)return;
  if(el===blossoms&&blossoms.swayCanvas)el=blossoms.swayCanvas;
  else if(el instanceof HTMLImageElement){
   if(!el.complete||!el.naturalWidth)return;
   const plane=staticPlane(el,box,s);
   if(plane){
    if(!fixed)alphaBuffer.fill(0);
    fixed=true;
    addPlane(plane,Math.round(2*(bx*s-left)),Math.round(2*(by*s-top)),Math.min(1,gap*s/8));
    return;
   }
  }else if(el instanceof HTMLCanvasElement)liveDepth=true;
  else return;
  if(!painted){
   ink.resetTransform();ink.clearRect(0,0,96,112);
   ink.setTransform(2*s,0,0,2*s,-2*left,-2*top);
   painted=true;
  }
  ink.globalAlpha=Math.min(1,gap*s/8);
  ink.drawImage(el.depthSprite||el,bx,by,w,h);
 }
 for(const {ids,front} of depthGroups){
  // A seated departure moves out from the cushion, not through its backrest.
  if(cursor.hasAttribute('data-greenhouse-exit')&&ids[0]==='reading-chair')continue;
  // The desk mesh supplies its own current foreground surfaces. Never mask
  // the rider or the push-off using the (now invisible) old chair silhouette.
  if(cursor.hasAttribute('data-desk-motion')&&ids[0]==='desk-chair')continue;
  const base=shadowLayout[ids[0]];
  if(!base)continue;
  const gap=frontGap(base,front,x,y);
  if(gap<=0)continue;
  for(const id of ids)paint($('layered-'+id),shadowLayout[id],gap);
 }
 // The island and stools live inside the independently scaled bistro.
 if(x<385+24/s&&x>140-24/s&&y>185&&y<380){
  const room=$('arched-kitchen');
  if(!room||room.parentElement.hidden)return finishDepth();
  if(room!==bistro){
   bistro=room;
   kitchenParts=room.querySelectorAll(':is([data-kitchen-part^="cherry-stool-"],[data-kitchen-part="walnut-island"],[data-kitchen-part="fruit-bowl"],[data-kitchen-part="cookie-tray"],[data-kitchen-part="pastry-chef"],[data-kitchen-part="tangerine"])');
  }
  const kitchen=shadowLayout.kitchen;
  for(const el of kitchenParts){
   const id=el.dataset.kitchenPart,stool=id.startsWith('cherry-stool-');
   let box;
   // Static bistro geometry is authored in the kitchen atlas. A moving
   // stool or rotated kitchen still needs its current screen rectangle.
   if(kitchen&&el.atlasBox&&!shadowLayout.rotations?.kitchen&&!parseFloat(el.style.rotate)){
    const [x0,y0,w,h]=el.atlasBox,[kx,ky,kw,kh]=kitchen;
    box=[kx+(9+x0*.744-27)*kw/523,ky+(14+y0*.714)*kh/424,w*.744*kw/523,h*.714*kh/424];
   }else{
    const r=el.getBoundingClientRect();
    if(!r.width)continue;
    box=[(r.left-rect.left)/s,(r.top-rect.top)/s,r.width/s,r.height/s];
   }
   const gap=stool?frontGap(box,100*(5+66*.92)/78,x,y):frontGap([159,275,210,96],[[0,76],[29,98],[100,64]],x,y);
   paint(el,box,gap);
  }
 }
 finishDepth();
 function finishDepth(){
  if(fixed||painted)applyDepth(fixed,painted);
  else if(cursor.style.maskImage||cursor.hasAttribute('data-object-overlap'))clearDepth();
 }
}
// Keep the rails fully solid. Drawing a small window of the
// original layer preserves open spaces, editable transforms and lit rails.
const railWindow=document.createElement('canvas');
railWindow.width=96;railWindow.height=136;railWindow.hidden=true;
railWindow.setAttribute('aria-hidden','true');
railWindow.style.cssText='position:absolute;width:48px;height:68px;pointer-events:none;z-index:2147483647';
stage.append(railWindow);
const fg=railWindow.getContext('2d');
const landingFace=new Path2D('M0 149H18L21 152V159L17 162H21L29 164 40 167 43 166 51 168 56 172 69 175 76 171H190V236H0Z M30 173L44 177V182L31 185Z');
const stairReturn=new Path2D('M0 127H17V154L34 165 50 163V211H0Z');
function drawRailWindow(rect){
 railWindow.hidden=true;
 if(!last||cursor.hidden)return;
 const {x,y}=last,s=rect.width/W;
 // The library/observatory rear wall must never receive a foreground rail window.
 const rear=shadowLayout['observatory-rail']||[543,193,312,90];
 if(x>=rear[0]-24&&x<=rear[0]+rear[2]+24&&y>=rear[1]-30&&y<=rear[1]+rear[3]+70)return;
 const left=x*s-20,top=y*s-54;
 fg.setTransform(1,0,0,1,0,0);fg.clearRect(0,0,96,136);
 const foreground=[];
 for(const r of activeRails){
  // The observatory balustrade is the rear sill, not a foreground fence.
  if(r.id==='observatory-rail')continue;
  const el=$('layered-'+r.id);
  if(!el||el.hidden||el.complete===false||!physicalLayer(r.id))continue;
  const inBack=r.segments.map(([a,b])=>{
   const dx=b[0]-a[0],f=Math.abs(dx)<.001?.5:Math.max(0,Math.min(1,(x-a[0])/dx));
   const side=Math.abs(x-a[0]-f*dx),gap=a[1]+(b[1]-a[1])*f-y;
   return side<r.width+11/s&&gap>0&&gap<r.height+14/s;
  });
  if(!inBack.some(Boolean))continue;
  const [bx,by,w,h]=shadowLayout[r.id]||r.box;
  fg.save();fg.setTransform(2*s,0,0,2*s,-2*left,-2*top);
  fg.translate(bx+w/2,by+h/2);fg.rotate((shadowLayout.rotations?.[r.id]||0)*Math.PI/180);
  fg.translate(-w/2,-h/2);
  // In the pocket between two runs, only the near return is in front.
  if(r.id==='stair-rail-left'&&!inBack[0]){
   fg.scale(w/190,h/236);fg.clip(landingFace,'evenodd');fg.drawImage(el,0,0,190,236);
  }else if(r.id==='stair-rail-right'){
   fg.scale(w/150,h/211);
   if(!inBack[0])fg.clip(stairReturn);
   fg.drawImage(el,0,0,121,211,0,0,121,211);
  }else fg.drawImage(el,0,0,w,h);
  fg.restore();foreground.push(r.id);
  // A mounted lantern shares its post's depth, including above the beam.
  const lamp=stage.terraceSpans?.[r.id]?.lamp;
  if(lamp){
   const light=$('layered-'+lamp),bounds=shadowLayout[lamp];
   if(bounds&&physicalLayer(lamp)){
    fg.save();fg.setTransform(2*s,0,0,2*s,-2*left,-2*top);
    fg.drawImage(light,...bounds);fg.restore();
   }
  }
 }
 if(foreground.length){
  railWindow.style.left=left+'px';railWindow.style.top=top+'px';railWindow.hidden=false;
 }
}
let travelX=0,travelY=0;
let last=null,shadow=null,particles=[],raf=null,angle=0,carry=0,lastKind=null,idleTimer=null,serial=0;
const exhaustPalette={r:"#a74736",o:"#f07836",y:"#ffbf51",w:"#fff0a8",d:"#4c5264",s:"#a8aab0",l:"#e6e2db"};
const exhaustCels={
 flame:[
 ["...r...","...o...","..oy.r.","..owy..",".royyo.",".oywyo.","royyyor",".orrro."],
 [".r.....",".o..r..",".yo.o..",".yowyo.","roywyo.","royyyor",".orrr.."],
 ["....r..","..r.o..","..o.y..",".oyoyo.",".oywyo.","royyyor",".orrro."],
 ["..r....","..o....",".oy..r.",".yw.oo.","roywyo.","royyyor",".orrro."]],
 smoke:[
 ["..dd...","..sld..",".dsssd.",".dssdd.","..dd..."],
 ["..ddd..",".dslsd.","dssllsd","dsssssd",".dssdd.","..ddd.."],
 [".ddd...","dssld..","dsslsdd",".dssssd","..dddd."]],
 ember:[[".y.","ywy",".o."],[".o.","oyo",".r."]]
};
function exhaustProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 // Speed is CSS pixels per millisecond: only deliberate fast swipes ignite.
 if(v<1.2)return {fire:0,spacing:Infinity,size:0};
 const fire=Math.max(.35,Math.min(1,(v-1.2)/1.6+.35));
 return {fire,spacing:5-1.5*fire,size:1+fire*1.25};
}
// Smoke is a softer, distance-sampled trail at ordinary rolling speeds.
function smokeProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 if(v<.12||exhaustProfile(v).fire)return {active:false,spacing:Infinity,energy:0};
 const energy=Math.min(1,(v-.12)/.9);
 return {active:true,spacing:6-2*energy,energy};
}
function trailSamples(previous,current,spacing,carry,limit=64){
 const dx=current.x-previous.x,dy=current.y-previous.y,d=Math.hypot(dx,dy);
 if(d<.1)return {points:[],carry};
 let offset=spacing-Math.min(carry,spacing);
 if(d-offset>spacing*(limit-1))offset+=Math.floor((d-offset)/spacing-(limit-1))*spacing;
 const points=[];
 for(;offset<=d&&points.length<limit;offset+=spacing){const t=offset/d;points.push({x:previous.x+dx*t,y:previous.y+dy*t,t});}
 return {points,carry:(carry+d)%spacing};
}
function wheelTravelAngle(angle,dx,dy,radius=4.5){
 const sign=Math.abs(dx)>=Math.abs(dy)*.2?Math.sign(dx):Math.sign(dy);
 return (angle+sign*Math.hypot(dx,dy)*180/(Math.PI*radius))%360;
}
// Eight authored cel-like wheel poses. Distance selects the frame, not time,
// so stationary wheels never spin and reversing travel reverses the sequence.
function cartoonWheelPose(angle){
 const frame=Math.floor(((angle%360+360)%360)/45);
 const poses=[
  [0,1,1,0,0],[45,.86,1.17,1,-2],[90,1.24,.80,2,1.5],[135,1.08,.94,3,.75],
  [180,1,1,4,0],[225,.86,1.17,5,-2],[270,1.24,.80,6,1.5],[315,1.08,.94,7,.75]
 ];
 const [rotation,wide,tall,tread,bounce]=poses[frame];
 return {frame,rotation,wide,tall,tread,bounce};
}
// Eight screen-space travel poses. N is away (rear), S is toward (front).
// Wheel faces are perpendicular to the direction of travel in the floor plane.
// Head-on wheels show their tread edge, not a sideways circular hub.
// Filter the motion vector over a few pixels so slow diagonal travel
// doesn't alternate between individual horizontal and vertical samples.
let heading=-Math.PI*.75,target=heading,turnTime=null;
function steer(dx,dy,now){
 const distance=Math.hypot(dx,dy);
 if(!distance)return;
 const decay=Math.exp(-distance/3.5);
 travelX=travelX*decay+dx/distance*(1-decay);
 travelY=travelY*decay+dy/distance*(1-decay);
 if(Math.hypot(travelX,travelY)<.14)return;
 target=Math.atan2(travelY,travelX);
 if(turnTime===null)turnTime=now;
}
function stepTurn(now){
 const dt=Math.max(0,Math.min(50,now-turnTime));
 const delta=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
 const step=animate()?delta*(1-Math.exp(-dt/45)):delta;
 if(Math.abs(delta-step)<.003){
  heading=target;turnTime=null;
 }else{
  heading+=step;turnTime=now;
 }
 applyPlayerFacing(heading);
}
function applyPlayerFacing(angle){
 const dx=Math.cos(angle),dy=Math.sin(angle),side=Math.abs(dx);
 const set=(k,v)=>cursor.style.setProperty('--'+k,String(v));
 cursor.dataset.heading=String(angle*180/Math.PI);
 set('arrow-turn',(angle+Math.PI/2)+'rad');
 const lean=-Math.tanh(3*dx);
 set('cap-pose','translate('+(lean*5-4.5)+'px,'+(-1+Math.min(0,dy))+ 'px) rotate('+(lean*21-23)+'deg)');
 set('look-x',dx*.85+'px');set('look-y',dy*.55+'px');
 set('wheel-perspective',.52+.48*side);
 set('wheel-slant',16*dx*dy+'deg');
 set('hub-visible',side);set('tread-visible',1-side);
 set('left-wheel-scale',1-.16*Math.max(0,dx));
 set('right-wheel-scale',1+.16*Math.min(0,dx));
}
applyPlayerFacing(heading);
// The overlay uses the same filtered heading and cap pose as the scene cursor.
// A quick feeding gesture stays attached to the cursor, not the pond layer.
const feedArm=document.createElementNS('http://www.w3.org/2000/svg','svg');
feedArm.setAttribute('viewBox','0 0 35 36');
feedArm.setAttribute('aria-hidden','true');
feedArm.style.cssText='position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;z-index:5;pointer-events:none;opacity:0';
feedArm.innerHTML='<g transform="translate(22 22)"><g><path d="M0 0Q5.4 3.7 10 .4" fill="none" stroke="#211a2b" stroke-width="2.2" stroke-linecap="round"/><path d="M9.5 1.5Q8.6-.7 10.5-1.4l1.3.3 1.8-1.2q1-.5 1.4.2.3.6-.5 1.4l1.9-.55q.95-.15 1 .55t-1 1.2l-1.8.8q1.3.1 1.1.75-.15.7-1.3.92l-2.2.25q-1.4.15-2.7-1.12Z" fill="#fffbed" stroke="#262033" stroke-width="1.05"/></g></g>';
cursor.append(feedArm);
const feedHand=feedArm.querySelector('g g');
let feedAnimation;
stage.tossPondFood=(event,x,y)=>{
 if(cursor.hidden||event.pointerType==='touch'||!animate())return null;
 const matrix=feedHand.parentElement.getScreenCTM();
 if(!matrix)return null;
 const shoulder=new DOMPoint(0,0).matrixTransform(matrix);
 const turn=Math.atan2(y-shoulder.y,x-shoulder.x)*180/Math.PI;
 feedHand.setAttribute('transform','rotate('+turn.toFixed(1)+')');
 const hand=feedHand.getScreenCTM();
 if(!hand)return null;
 const origin=new DOMPoint(16,.6).matrixTransform(hand);
 feedAnimation?.cancel();
 feedAnimation=feedArm.animate([{opacity:1},{opacity:1,offset:.56},{opacity:0}],{duration:460,easing:'ease-out'});
 return origin;
};
stage.playerMenuFacing={
 steer,
 step(now){
  if(turnTime!==null)stepTurn(now);
  return {heading,turning:turnTime!==null,cap:cursor.style.getPropertyValue('--cap-pose'),
          lookX:cursor.style.getPropertyValue('--look-x'),lookY:cursor.style.getPropertyValue('--look-y')};
 },
 rest(){travelX=travelY=0},
 location(){return pointerLocation},
 resumeMouse(x,y){last=null;move({clientX:x,clientY:y,pointerType:'mouse',type:'menuhandoff'})}
};

function drawExhaustCel(g,cel,x,y,scale,alpha){
 g.globalAlpha=alpha;const left=Math.round(x-cel[0].length*scale/2),top=Math.round(y-cel.length*scale);
 for(let j=0;j<cel.length;j++)for(let i=0;i<cel[j].length;i++){const color=exhaustPalette[cel[j][i]];if(!color)continue;g.fillStyle=color;g.fillRect(left+i*scale,top+j*scale,scale,scale);}
}

function enabled(){return !stage.classList.contains('layout-editing')&&toggle.checked&&stage.dataset.foundation==='raw'&&!$('layered-house').hidden}
function animate(){return motion.checked&&!reduce.matches}
function trace(g,p){g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);g.closePath()}
const floorClip=new Path2D();
for(const [,points] of surfaces)trace(floorClip,points);
const profiling=new URLSearchParams(location.search).get('debug')==='1';
const perfSamples=[];let lastFrameTime=null;
if(profiling)stage.playerPerformance=()=>{const a=perfSamples.slice();const sorted=a.map(v=>v.work).sort((a,b)=>a-b);return {samples:a.length,meanWorkMs:a.length?a.reduce((n,v)=>n+v.work,0)/a.length:0,p95WorkMs:sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0,slowFrames:a.filter(v=>v.gap>25&&v.gap<100).length,depthMs:a.length?a.reduce((n,v)=>n+v.depth,0)/a.length:0}};
// Work in integer scene pixels. Keep a small padded window around the
// shadow and all living trail cels, including distant particles after a dash.
let fxLeft=0,fxTop=0;
function beginEffects(){
 let l=W,t=H,r=0,b=0;
 if(shadow){
  const radius=Math.ceil(18*(1+shadow.dist/180));
  l=shadow.x-radius;r=shadow.x+radius;t=shadow.y-radius;b=shadow.y+radius;
 }
 for(const p of particles){
  // The largest cel is 7 by 8 at 2x. Smoke also rises by eight pixels.
  l=Math.min(l,p.x-10);r=Math.max(r,p.x+10);
  t=Math.min(t,p.y-26);b=Math.max(b,p.y+2);
 }
 if(r<=l||b<=t){canvas.hidden=true;return false}
 l=Math.max(0,Math.floor(l));t=Math.max(0,Math.floor(t));
 r=Math.min(W,Math.ceil(r));b=Math.min(H,Math.ceil(b));
 // Grow immediately, shrink only after a wide trail clears.
 function fit(size,need,limit){
  if(need<=size&&need>size/3)return size;
  return Math.min(limit,Math.max(128,Math.ceil((need+32)/128)*128));
 }
 const w=fit(canvas.width,r-l,W),h=fit(canvas.height,b-t,H);
 const resized=w!==canvas.width||h!==canvas.height;
 if(w!==canvas.width){canvas.width=w;canvas.style.width=w/W*100+'%'}
 if(h!==canvas.height){canvas.height=h;canvas.style.height=h/H*100+'%'}
 if(resized||l<fxLeft||r>fxLeft+w||t<fxTop||b>fxTop+h){
  fxLeft=Math.max(0,Math.min(W-w,Math.floor((l+r-w)/2)));
  fxTop=Math.max(0,Math.min(H-h,Math.floor((t+b-h)/2)));
  canvas.style.transform='translate('+fxLeft/w*100+'%,'+fxTop/h*100+'%)';
 }
 if(canvas.hidden)canvas.hidden=false;
 g.setTransform(1,0,0,1,-fxLeft,-fxTop);
 g.clearRect(fxLeft,fxTop,w,h);
 return true;
}
function drawFrame(now){
 const begin=profiling?performance.now():0,gap=lastFrameTime===null?0:now-lastFrameTime;lastFrameTime=now;
 raf=null;
 const rect=stageRect();
 if(turnTime!==null&&last&&!cursor.hidden){
  stepTurn(performance.now());
  if(rect.width&&rect.height)Object.assign(last,placePlayer(last.cx-rect.left,last.cy-rect.top,rect));
  if(turnTime!==null)requestFrame();
 }
 const depthStart=profiling?performance.now():0;drawObjectDepth(rect);drawRailWindow(rect);const depthMs=profiling?performance.now()-depthStart:0;if(!enabled()||cursor.hidden){canvas.hidden=true;return}
 particles=particles.filter(p=>now-p.born<p.life);
 if(beginEffects()){
 g.save();g.clip(floorClip);if(shadow){const width=17*(1+shadow.dist/180);g.save();g.translate(shadow.x,shadow.y);g.scale(1,.40);const grad=g.createRadialGradient(0,0,0,0,0,width);grad.addColorStop(0,'rgba(30,25,35,'+Math.max(.25,.7-shadow.dist/190)*(shadow.edge??1)+')');grad.addColorStop(.65,'rgba(35,29,39,.22)');grad.addColorStop(1,'rgba(35,29,39,0)');g.fillStyle=grad;g.fillRect(-width,-width,width*2,width*2);g.restore()}
// A pointer event can arrive after the frame timestamp but before its callback.
for(const p of particles){
 const elapsed=Math.max(0,now-p.born),age=elapsed/p.life,frames=exhaustCels[p.kind];
 const frame=p.kind==='smoke'?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor(elapsed/58)+p.seed)%frames.length;
 drawExhaustCel(g,frames[frame],p.x,p.y-(p.kind==='smoke'?8*age:0),p.kind==='smoke'?(age>.65?2:1):p.scale,p.kind==='smoke'?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32))}
g.restore();g.globalAlpha=1;
 }
 if(profiling){perfSamples.push({work:performance.now()-begin,gap,depth:depthMs});if(perfSamples.length>240)perfSamples.shift();canvas.dataset.fire=String(particles.filter(p=>p.kind==='flame').length);canvas.dataset.smoke=String(particles.filter(p=>p.kind==='smoke').length)}
 if(particles.length||((!railWindow.hidden||liveDepth)&&animate()))requestFrame()}
stage.addEventListener('layered-layout-change',requestFrame);
const railObserver=new MutationObserver(requestFrame);
function watchRails(){
 for(const {ids} of depthGroups)for(const id of ids){
  const el=$('layered-'+id);
  if(el)railObserver.observe(el,{attributes:true,attributeFilter:['hidden']});
 }
 for(const r of activeRails){
  const el=$('layered-'+r.id);
  if(el)railObserver.observe(el,{attributes:true,attributeFilter:['hidden']});
 }
}
watchRails();stage.addEventListener('layered-layout-change',watchRails);
document.addEventListener('input',requestFrame);
function requestFrame(){if(raf===null)raf=requestAnimationFrame(drawFrame)}
let exitFrame=0,exitTarget=null,pointerLocation=null,viewportPoint=null,viewportFrame=0;
function hide(preserveDesk=false){
 stopPetting();stopSip();leaveViewport();pointerLocation=null;delete cursor.dataset.greenhouseExit;
 seat?.release?.();
 cancelAnimationFrame(exitFrame);exitFrame=0;exitTarget=null;cursor.style.scale='';
 if(preserveDesk===true){cancelAnimationFrame(deskSwivel);deskSwivel=0;deskModel?.canvas.classList.remove('desk-chair-swivel')}
 else if(deskRider||deskSwivel)stopDeskSwivel();
 if(seat?.wii){clearWiiLoad();setWii(false);delete cursor.dataset.wii}
 if(seat?.sofa){
  clearLanding();
  delete cursor.dataset.lounge;
  cursor.querySelector('.pointer-arrow').getAnimations().forEach(a=>a.cancel());
 }
 seat=null;delete cursor.dataset.seat;cursor.getAnimations().forEach(a=>a.cancel());turnTime=null;target=heading;stage.classList.remove('behind-chart');travelX=travelY=0;delete cursor.dataset.cheer;railWindow.hidden=true;clearObjectShadows();delete cursor.dataset.stairDirection;delete cursor.dataset.stairCorner;clearDepth();cursor.hidden=true;stage.classList.remove('player-active');document.documentElement.classList.remove('realm-mouse');shadow=null;last=null;particles=[];carry=0;lastKind=null;if(raf!==null)cancelAnimationFrame(raf);raf=null;if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=null;g.clearRect(0,0,W,H);canvas.hidden=true;canvas.dataset.fire=canvas.dataset.smoke='0'}
// Lift the actual painted mugs, leaving a matching patch of table underneath.
const loungeMugs=[
 {name:'left',box:[449,435,478,463],source:[44,57,59,51],path:'M46 70L56 66L58 60L84 59 91 63 92 68 99 69 102 75 100 87 91 94 86 104 62 105 56 98 53 92 47 88 45 82Z',x:463.5,y:450},
 {name:'right',box:[541,438,560,460],source:[220,62,40,39],path:'M223 74L226 66 232 63 246 64 251 68 256 69 258 73 258 85 251 94 247 99 230 99 224 95Z',x:550.5,y:450}
];
const sipArt=document.createElementNS('http://www.w3.org/2000/svg','svg');
sipArt.setAttribute('viewBox','0 0 35 36');sipArt.setAttribute('aria-hidden','true');
sipArt.style.cssText='display:none;position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;pointer-events:none;z-index:5';
sipArt.innerHTML=`<path class="sip-arm" fill="none" stroke="#282033" stroke-width="1.65" stroke-linecap="round"/>
 <g class="sip-mug"><image preserveAspectRatio="none"/></g>
 <g class="sip-grip">
 <path d="M-2.5 .9Q-2.8-.7-1.4-1.2L-.4-1.1Q.1-2.3 1.1-1.7L1.7-.6Q2.8 0 2.2 1.2L1.5 2.1Q-.45 3.25-1.9 2Z" fill="#fff6e7" stroke="#39283a" stroke-width=".68"/>
 <path d="M.2-.8L.8.15M1.3-.5L1.75.35" fill="none" stroke="#ab9294" stroke-width=".38"/></g>`;
cursor.append(sipArt);
const sipArm=sipArt.querySelector('.sip-arm'),sipMug=sipArt.querySelector('.sip-mug'),sipMugImage=sipMug.querySelector('image'),sipGrip=sipArt.querySelector('.sip-grip');
const faceEyes=cursor.querySelector('.pointer-eyes');
const clearedTable=document.createElement('canvas');clearedTable.setAttribute('aria-hidden','true');
const mugImages=new Map();
let sip=null,sipFrame=0;
window.addEventListener("resize",()=>{if(sip)hide()},{passive:true});
function stopSip(){
 if(!sip)return;
 cancelAnimationFrame(sipFrame);sipFrame=0;
 sip.table.style.opacity=sip.opacity;clearedTable.remove();sipArt.style.display='none';
 faceEyes.style.scale='';faceEyes.style.transformBox='';faceEyes.style.transformOrigin='';
 delete cursor.dataset.loungeDrink;delete stage.dataset.loungeLiftedMug;sip=null;
}
function mugAssets(table,mug){
 const previous=mugImages.get(mug);
 if(previous&&previous.src===table.src)return previous;
 const [x,y,w,h]=mug.source,art=new Path2D(mug.path);
 const cup=document.createElement('canvas');cup.width=w;cup.height=h;
 const c=cup.getContext('2d');c.translate(-x,-y);c.clip(art);c.drawImage(table,0,0);
 const clean=document.createElement('canvas');clean.width=table.naturalWidth;clean.height=table.naturalHeight;
 const g=clean.getContext('2d');g.drawImage(table,0,0);
 // Rebuild the table edge AND the footprint. Match the raster between
 // the two intact shoulders of each mug instead of leaving a cutout or
 // painting a new straight silhouette across the whole table.
 const {width,height}=clean,base=g.getImageData(0,0,width,height),out=g.getImageData(0,0,width,height);
 const [left,right,y0,y1]=mug.name==='left'?[40,109,55,114]:[216,266,59,109];
 const rim=px=>{
  for(let py=y0;py<103;py++)if(base.data[(py*width+px)*4+3]>145)return py;
  return 82;
 };
 const edgeLeft=rim(left),edgeRight=rim(right);
 const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
 for(let i=left+1;i<right;i++){
  const f=(i-left)/(right-left),edge=edgeLeft+(edgeRight-edgeLeft)*f;
  for(let j=y0;j<y1;j++){
   const k=(j*width+i)*4,row=j-Math.round(edge),l=((row+edgeLeft)*width+left)*4,r=((row+edgeRight)*width+right)*4;
   const alpha=smooth(Math.min(i-left,right-i)/4)*smooth((y1-j)/14);
   for(let c=0;c<4;c++){
    const replacement=base.data[l+c]*(1-f)+base.data[r+c]*f;
    out.data[k+c]+=alpha*(replacement-base.data[k+c]);
   }
  }
 }
 g.putImageData(out,0,0);
 // Sample the tabletop after removing the lifted cup. The cup protrudes
 // behind the slanted tabletop, but is not an obstacle to approaching it.
 const rearEdge=new Uint16Array(width);
 for(let i=0;i<width;i++){
  let j=0;while(j<height&&out.data[(j*width+i)*4+3]<96)j++;
  rearEdge[i]=j;
 }
 const result={src:table.src,cup:cup.toDataURL(),clean,rearEdge};
 mugImages.set(mug,result);return result;
}
function drinkLoungeMug(mug){
 const table=$('layered-coffee-table');
 if(!enabled()||!table?.naturalWidth||table.hidden)return;
 const assets=mugAssets(table,mug),box=stageRect(),side=mug.name==='left'?1:-1;
 const frame=table.getBoundingClientRect(),w=mug.source[2]*frame.width/assets.clean.width,h=mug.source[3]*frame.height/assets.clean.height;
 const mugX=frame.left-box.left+(mug.source[0]+mug.source[2]/2)*frame.width/assets.clean.width;
 const mugY=frame.top-box.top+(mug.source[1]+mug.source[3]/2)*frame.height/assets.clean.height;
 // Stand beside the mug at the rear diagonal, not all the way outside
 // the tabletop's bounding box. Fit the whole body above the real edge;
 // the arm can then take a short reach down to the handle.
 const bodyWidth=35,bodyHeight=35,gap=2.25;
 const tableLeft=frame.left-box.left,tableTop=frame.top-box.top;
 const clearTop=left=>{
  const lo=Math.max(0,Math.floor((left-tableLeft-1)*assets.clean.width/frame.width));
  const hi=Math.min(assets.clean.width-1,Math.ceil((left+bodyWidth-tableLeft+1)*assets.clean.width/frame.width));
  let edge=assets.clean.height;
  for(let col=lo;col<=hi;col++)edge=Math.min(edge,assets.rearEdge[col]);
  return tableTop+edge*frame.height/assets.clean.height-bodyHeight-gap;
 };
 const step=Math.max(11,Math.min(16,frame.width*.088));
 const restingX=mugX-side*step-15;
 const restingY=Math.min(mugY-18,clearTop(restingX));
 const previous=cursor.hidden||cursor.parentElement!==stage?null:cursor.getBoundingClientRect();
 hide();
 const token={table,opacity:table.style.opacity,x:mug.x,y:mug.y};
 sip=token;
 cursor.hidden=false;stage.classList.add('player-active');
 cursor.dataset.drive='rest';cursor.dataset.animate=String(animate());cursor.dataset.loungeDrink=mug.name;
 heading=target=-Math.PI/2+.16*side;applyPlayerFacing(heading);resetWheel();
 faceEyes.style.transformBox='fill-box';faceEyes.style.transformOrigin='center';
 const start=performance.now(),moving=animate();
 // A pointer over the tabletop can't be used as an approach origin.
 const previousX=previous?previous.left-box.left:restingX;
 const adjacent=previous&&Math.abs(previousX-restingX)<8&&Math.abs(previous.top-box.top-restingY)<16&&
  previous.top-box.top<=clearTop(previousX);
 const fromX=adjacent?previousX:restingX-2.5*side;
 const fromY=adjacent?previous.top-box.top:restingY-5;
 let holding=false;
 function hold(value){
  if(holding===value)return;
  holding=value;
  if(!value){table.style.opacity=token.opacity;clearedTable.remove();delete stage.dataset.loungeLiftedMug;return}
  clearedTable.width=assets.clean.width;clearedTable.height=assets.clean.height;
  clearedTable.style.cssText='position:absolute;pointer-events:none;left:'+(frame.left-box.left)+'px;top:'+(frame.top-box.top)+'px;width:'+frame.width+'px;height:'+frame.height+'px;z-index:'+getComputedStyle(table).zIndex;
  clearedTable.getContext('2d').drawImage(assets.clean,0,0);
  table.after(clearedTable);table.style.opacity='0';stage.dataset.loungeLiftedMug=mug.name;
  sipMugImage.setAttribute('href',assets.cup);
  sipMugImage.setAttribute('x',-w/2);sipMugImage.setAttribute('y',-h/2);
  sipMugImage.setAttribute('width',w);sipMugImage.setAttribute('height',h);
 }
 const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 function draw(now){
  if(sip!==token)return;
  const t=now-start;
  if(t>(moving?2000:750)){stopSip();return}
  const approach=moving?ease(t/265):1;
  const lift=moving?(t<310?0:t<795?ease((t-310)/485):t<1280?1:1-ease((t-1280)/465)):1;
  const reach=moving?(t<310?ease((t-150)/160):t<1745?1:1-ease((t-1745)/235)):1;
  const left=fromX+(restingX-fromX)*approach+side*1.7*lift;
  const top=Math.min(fromY+(restingY-fromY)*approach-.7*lift,clearTop(left));
  cursor.style.left=left+'px';cursor.style.top=top+'px';
  const contact=moving?ease((t-640)/155)*(1-ease((t-1260)/135)):1;
  const angle=-side*(.50*lift+.12*contact);
  const sinA=Math.sin(angle),cosA=Math.cos(angle),rimX=-side*w*.13,rimY=-h*.40;
  // The lip rotates up to the mouth, with the bulk of the cup remaining off the face.
  const drinkX=15.4+side*2.4-(rimX*cosA-rimY*sinA);
  const drinkY=17.6-(rimX*sinA+rimY*cosA);
  const x=mugX-left+(drinkX-(mugX-left))*lift+side*2.7*Math.sin(Math.PI*lift);
  const y=mugY-top+(drinkY-(mugY-top))*lift-6.5*Math.sin(Math.PI*lift);
  hold(!moving||(t>=310&&t<1745));
  sipArt.style.display=reach>0?'':'none';
  sipMug.style.display=holding?'':'none';
  sipMug.setAttribute('transform','translate('+x+' '+y+') rotate('+(angle*180/Math.PI)+')');
  const ax=15+side*7.8,ay=20.2,gripX=-side*w*.34,gripY=h*.17;
  const gx=ax+(x+gripX*cosA-gripY*sinA-ax)*reach;
  const gy=ay+(y+gripX*sinA+gripY*cosA-ay)*reach;
  const elbowX=ax+(gx-ax)*.56;
  const elbowY=ay+(gy-ay)*.45+3.2*reach;
  sipArm.setAttribute('d','M'+ax+' '+ay+' Q'+elbowX+' '+elbowY+' '+gx+' '+gy);
  sipGrip.setAttribute('transform','translate('+gx+' '+gy+') rotate('+(angle*180/Math.PI)+') scale('+(reach*.92)+')');
  faceEyes.style.scale='1 '+(1-.68*contact);
  sipFrame=requestAnimationFrame(draw);
 }
 draw(start);
}
function resetWheel(){for(const k of ['--tire-wide','--tire-tall','--body-wide','--body-tall'])cursor.style.setProperty(k,'1');cursor.style.setProperty('--wheel-suspension','0px');cursor.dataset.dashing='false'}
function emit(from,to,speed,now){const fire=exhaustProfile(speed),smoke=smokeProfile(speed),kind=fire.fire?'flame':smoke.active?'smoke':null;if(!kind||!from||from.id!==to.id||Math.hypot(to.x-from.x,to.y-from.y)>180){carry=0;lastKind=null;return}if(kind!==lastKind)carry=0;lastKind=kind;const result=trailSamples(from,to,kind==='flame'?fire.spacing:smoke.spacing,carry,48);carry=result.carry;for(const p of result.points){if(receiver(p.x,p.y)!==to.id)continue;particles.push({x:p.x,y:p.y,kind,born:now,life:kind==='flame'?430+fire.fire*180:480+smoke.energy*180,scale:kind==='flame'?Math.round(fire.size):1,seed:serial++%12})}if(particles.length>120)particles.splice(0,particles.length-120)}
// Recompute the axle and all depth tests during turns, even after the
// mouse stops. Only real pointer movement emits particles.
function placePlayer(u,v,rect){
const left=u-15-19*Math.cos(heading),top=v-14-19*Math.sin(heading);
const x=(left+14)*W/rect.width,y=(top+32)*H/rect.height;
const box=shadowLayout['star-projector'];
if(box){
 const [bx,by,w,h]=box,theta=-(shadowLayout.rotations?.['star-projector']||0)*Math.PI/180;
 const localY=(x-bx-w/2)*Math.sin(theta)+(y-by-h/2)*Math.cos(theta);
 stage.classList.toggle('behind-chart',localY<h*.16);
}
const id=receiver(x,y),roll=!!id,prior=cursor.dataset.drive;
cursor.hidden=false;if(!stage.classList.contains('player-active'))stage.classList.add('player-active');cursor.style.left=left+'px';cursor.style.top=top+'px';cursor.dataset.animate=String(animate());cursor.dataset.drive=roll?'roll':'flight';cursor.dataset.flight=roll?'ground':'hover';cursor.dataset.groundSupport=id||'none';
if(prior!==cursor.dataset.drive)cursor.dataset.driveAnim=roll?'land':'launch';
const overlap=blocked(x,y);
updateObjectShadows(x,y,roll,overlap);
shadow=overlap?null:projection(x,y);
if(shadow&&shadow.y>257&&shadow.y<431&&shadow.x<834){
 // Keep the whole penumbra on the floor beside the study pillar.
 shadow.edge=Math.min(1,(834-shadow.x)/20);
 shadow.x=Math.min(816,shadow.x);
}
cursor.dataset.shadowSurface=shadow?.id||'none';
if(!roll||!animate()){particles=[];carry=0;lastKind=null;resetWheel()}
return {x,y,id};
}
// Continuous seat bands in native scene coordinates, from the blanket
// across the inside bend to the far arm. Backrest clicks use the same x.
const sofaArea=[317,328,674,464];
const cushionRows=[
 [340,404,409],[357,400,413],[382,395,415],[404,394,409],
 [430,387,402],[463,379,394],[486,376,388],[513,372,383],
 [524,372,383],[547,377,388],[576,383,395],[606,389,401],
 [621,392,402],[638,390,398],[654,386,393]
];
function cushionAt(x,y){
 const sx=Math.max(340,Math.min(654,x));
 const back=contactY(cushionRows,sx)-2;
 const edge=contactY(cushionRows.map(([u,,v])=>[u,v]),sx)+2;
 const t=Math.min(1,Math.max(0,(sx-486)/59));
 const dir=-1.03-.97*t*t*(3-2*t);
 return {x:sx,y:Math.min(edge,Math.max(back,y)),area:sofaArea,dir,sofa:true};
}
const hitPixel=document.createElement('canvas');
hitPixel.width=hitPixel.height=1;
const hitCtx=hitPixel.getContext('2d',{willReadFrequently:true});
function onArt(id,e){
 const image=$('layered-'+id);
 if(!image||image.hidden||image.complete===false)return false;
 const r=image.getBoundingClientRect();
 if(!r.width||!r.height||e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom)return false;
 const sx=(e.clientX-r.left)*(image.naturalWidth||image.width)/r.width;
 const sy=(e.clientY-r.top)*(image.naturalHeight||image.height)/r.height;
 hitCtx.clearRect(0,0,1,1);hitCtx.drawImage(image,Math.floor(sx),Math.floor(sy),1,1,0,0,1,1);
 return hitCtx.getImageData(0,0,1,1).data[3]>70;
}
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
 cancelAnimationFrame(petFrame);petFrame=0;petHandArt.style.display='none';
 restoreCatDepth();
 delete cursor.dataset.petCat;delete stage.dataset.loungePet;
}
function startPetting(place,delay){
 const cat=$('layered-napping-cat'),start=performance.now();
 if(!cat||cat.hidden)return;
 const left=place.x<455;
 function render(now){
  if(seat!==place||cat.hidden){stopPetting();return}
  if(!left&&now-start>=delay*.68)setCatInFront(cat);
  if(now-start<delay){petFrame=requestAnimationFrame(render);return}
  const moving=animate(),elapsed=now-start-delay,phase=(elapsed%1080)/1080;
  const b=cursor.getBoundingClientRect(),k=cat.getBoundingClientRect(),side=left?1:-1;
  if(!left){
   const rect=stageRect();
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
  cursor.dataset.petCat='';stage.dataset.loungePet=left?'left':'right';petHandArt.style.display=reach?'':'none';
  if(!left)petShoulderArt.style.display=reach?'':'none';
  petArm.setAttribute('d','M'+ax+' '+ay+' Q'+(ax+(x-ax)*.51)+' '+(ay+2.8*reach-release)+' '+(x-side*1.5*reach)+' '+y);
  petGlove.setAttribute('transform','translate('+x+' '+y+') rotate('+side*(7-7*release)+') scale('+(side*reach)+' '+reach+')');
  const heart=(elapsed%3240-1350)/810;
  petHeart.setAttribute('transform','translate('+(targetX+3*heart)+' '+(targetY-5-12*heart)+') scale(.78)');
  petHeart.setAttribute('opacity',moving&&heart>0&&heart<1?.65*Math.sin(Math.PI*heart):0);
  if(moving)petFrame=requestAnimationFrame(render);
 }
 render(start);
}
// Press just the fabric under the player. Work from the isolated sofa
// once per landing, so the nearby cat, pillows and rug stay independent.
const dip=document.createElement('canvas');
dip.width=136;dip.height=84;dip.hidden=true;dip.setAttribute('aria-hidden','true');
dip.style.cssText='position:absolute;width:68px;height:42px;pointer-events:none';
stage.append(dip);
const fabric=dip.getContext('2d',{willReadFrequently:true});
let landingFrame=0;
function clearLanding(){
 cancelAnimationFrame(landingFrame);landingFrame=0;dip.hidden=true;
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
 const start=performance.now();
 const clamp=u=>Math.max(0,Math.min(1,u));
 function render(now){
  const time=ms&&animate()?(now-start)/ms:2;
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
  dip.hidden=false;
  if(time<1.4)landingFrame=requestAnimationFrame(render);
 }
 render(start);
}
let seat=null;
function landOnSofa(from,angle,prev){
 const bounds=cursor.getBoundingClientRect();
 const dx=from?from.left+from.width/2-bounds.left-bounds.width/2:0;
 const dy=from?from.top+from.height/2-bounds.top-bounds.height/2:-12;
 const span=Math.hypot(dx,dy);
 const duration=animate()?Math.round(640+Math.min(220,span*1.05)):0;
 cursor.style.setProperty('--sit-time',duration+'ms');
 pressCushion(seat,duration);
 if(!duration)return 0;
 const lift=prev?Math.min(28,8+span*.14):Math.min(22,11+span*.09);
 const sign=dx>0?-1:1;
 // Use the displayed position on each click, even halfway through a hop.
 // Arrive at 69% of the motion, in sync with the cushion compression.
 const frame=(offset,x,y,turn,sx,sy,easing='ease-in-out')=>({
  offset,translate:x+'px '+y+'px',rotate:turn+'deg',scale:sx+' '+sy,easing
 });
 const timing={duration};
 cursor.animate([
  frame(0,dx,dy,0,1,1,'cubic-bezier(.3,0,.36,1)'),
  frame(.30,dx*.65,dy*.65-lift*.8,sign*4,.98,1.035,'ease-in-out'),
  frame(.46,dx*.32,dy*.32-lift,sign*3,.98,1.035,'cubic-bezier(.42,0,.8,.7)'),
  frame(.69,0,2.1,-sign*2,1.075,.925,'ease-out'),
  frame(.84,0,-1,sign*1.5,.984,1.02),
  frame(1,0,0,0,1,1)
 ],timing);
 const arrow=cursor.querySelector('.pointer-arrow');
 const delta=Math.atan2(Math.sin(angle-seat.dir),Math.cos(angle-seat.dir));
 arrow.animate([{transform:'rotate('+(seat.dir+Math.PI/2+delta)+'rad)'},{transform:'rotate('+(seat.dir+Math.PI/2)+'rad)'}],
  {duration:duration*.72,easing:'cubic-bezier(.21,.59,.29,1)'});
 return duration;
}
function startWiiLoad(from,place){
 const settle=()=>{
  clearWiiLoad();
  cursor.dataset.seat='seated';cursor.dataset.wii='playing';setWii(true);
 };
 if(!animate()){settle();return}
 const base=cursor.getBoundingClientRect(),room=stageRect();
 const dx=from?from.left-base.left:0,dy=from?from.top-base.top:-6;
 // Match the blue slot on the recessed Wii shelf. The cursor stays the
 // same size as the UI scales, so solve the hand offset in screen pixels.
 const dockX=room.left+259*room.width/W-base.left-6;
 const dockY=room.top+462*room.height/H-base.top-14;
 const start=performance.now(),ease=p=>p*p*(3-2*p);
 const mix=(a,b,p)=>a+(b-a)*p;
 cursor.dataset.seat='loading';stage.dataset.wiiLoading='approach';
 wiiDisc.style.display='';
 function run(now){
  if(seat!==place)return;
  if(!animate()){settle();return}
  const elapsed=now-start;
  if(elapsed>=880)bootWii(now);
  if(elapsed>=1640){settle();return}
  let x=dockX,y=dockY,slide=0,show=1,pulse=0;
  const phase=elapsed<600?'approach':elapsed<1060?'insert':'return';
  if(stage.dataset.wiiLoading!==phase)stage.dataset.wiiLoading=phase;
  if(phase==='approach'){
   const p=Math.max(0,elapsed/600),q=ease(p);
   x=mix(dx,dockX,q);y=mix(dy,dockY,q)-5*Math.sin(Math.PI*p);
  }else if(phase==='insert'){
   const p=(elapsed-600)/460;
   slide=ease(Math.min(1,p/.61));
   show=1-Math.max(0,(slide-.52)/.48);
   pulse=p>.56?Math.sin(Math.PI*(p-.56)/.44):0;
  }else{
   const p=(elapsed-1060)/580,q=ease(p);
   x=mix(dockX,0,q);y=mix(dockY,0,q)-10*Math.sin(Math.PI*p)+1.15*Math.sin(2*Math.PI*p);
   show=0;
  }
  cursor.style.translate=x+'px '+y+'px';
  const hx=slide*6,hy=17-slide*3;
  discHand.setAttribute('transform','translate('+hx+' '+hy+')');
  discHand.setAttribute('opacity',String(phase==='return'?0:1));
  discArm.setAttribute('d','M9 24Q3 25 '+(hx+4)+' '+(hy+1));
  discArm.setAttribute('opacity',String(phase==='return'?0:1));
  discPlatter.setAttribute('opacity',String(show));
  discReady.setAttribute('opacity',String(Math.max(0,pulse)));
  wiiLoadFrame=requestAnimationFrame(run);
 }
 run(start);
}
// One permanently mounted chair, with the same upholstery at home and at
// every point of the swivel. Keep the original image as its material atlas.
const deskModelChair=$('layered-desk-chair');
const deskHomeYaw=-.72,deskCircle=2*Math.PI;
let deskSwivel=0,deskModel=null,deskAngle=0,deskAngularSpeed=0,deskRider=null;
const deskClamp=n=>Math.max(0,Math.min(1,n));
const deskEase=t=>t*t*(3-2*t);
const deskMix=(a,b,t)=>a+(b-a)*t;
const deskTurnDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function newDeskModel(chair){
 const canvas=document.createElement('canvas'),foreground=document.createElement('canvas');
 canvas.id='desk-chair-pose';foreground.id='desk-chair-foreground';
 for(const layer of [canvas,foreground]){
  layer.width=240;layer.height=276;
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',pointerEvents:'none'});
 }
 chair.after(canvas);stage.append(foreground);
 const sync=()=>{
  for(const layer of [canvas,foreground]){
   for(const k of ['left','top','width','height','transform','transformOrigin'])layer.style[k]=chair.style[k];
  }
  canvas.style.zIndex=chair.style.zIndex;
  foreground.style.zIndex='2147483647';
  canvas.hidden=chair.hidden;foreground.hidden=chair.hidden||!deskRider?.occlude;
 };
 new MutationObserver(sync).observe(chair,{attributes:true,attributeFilter:['style','hidden']});sync();
 const rear=canvas.getContext('2d'),front=foreground.getContext('2d');
 for(const context of [rear,front]){context.scale(3,3);context.lineJoin='round'}
 let ctx=rear;
 // Unskew the chair's painted panels once into surface maps. A tiny
 // square from the cushion won't carry the lip highlight or worn leather
 // through a turn, and repeating one swatch on each face draws false seams.
 const originalW=chair.naturalWidth,originalH=chair.naturalHeight;
 const atlas=document.createElement('canvas');atlas.width=originalW;atlas.height=originalH;
 const atlasCtx=atlas.getContext('2d',{willReadFrequently:true});atlasCtx.drawImage(chair,0,0);
 const pigment=atlasCtx.getImageData(0,0,originalW,originalH).data;
 function unskew(rows,w=96,h=96){
  const tile=document.createElement('canvas');tile.width=w;tile.height=h;
  const painter=tile.getContext('2d'),data=painter.createImageData(w,h);
  for(let y=0;y<h;y++){
   const v=(y+.5)/h;
   let n=1;while(n<rows.length-1&&v>rows[n][0])n++;
   const [v0,l0,t0,r0,b0]=rows[n-1],[v1,l1,t1,r1,b1]=rows[n];
   const f=deskClamp((v-v0)/(v1-v0)),l=deskMix(l0,l1,f),r=deskMix(r0,r1,f);
   const t=deskMix(t0,t1,f),b=deskMix(b0,b1,f);
   for(let x=0;x<w;x++){
    const u=(x+.5)/w;
    const sx=Math.round(deskMix(l,r,u)),sy=Math.round(deskMix(t,b,u));
    const a=(sy*originalW+sx)*4,d=(y*w+x)*4;
    for(let c=0;c<3;c++)data.data[d+c]=pigment[a+c];
    data.data[d+3]=255;
   }
  }
  painter.putImageData(data,0,0);return tile;
 }
 // Rows are picked in native sprite coordinates. The rear map omits the
 // painted-in arm attachment, which already turns on its own geometry.
 const cushionSurface=unskew([
  [0,73,156,103,151],[.21,62,162,112,155],[.52,61,176,119,172],
  [.77,61,186,138,186],[1,71,197,133,197]]);
 const shellSurface=unskew([
  [0,151,36,249,25],[.16,149,43,254,32],[.34,143,61,249,55],
  [.61,132,91,241,92],[.81,130,113,233,113],[1,127,127,233,125]]);
 const frontLeather=unskew([
  [0,67,163,113,153],[.18,68,164,112,155],[.43,67,170,119,161],
  [.67,69,181,122,173],[.87,73,188,126,185],[1,76,194,131,192]]);
 const leatherWelt=unskew([
  [0,127,80,140,57],[.38,124,95,137,79],[.74,121,112,132,97],
  [1,119,131,128,115]],96,24);
 const backRoll=unskew([
  [0,151,31,252,24],[.31,146,42,250,27],[.79,139,62,248,33],[1,139,68,246,37]],96,24);
 const seatRoll=unskew([
  [0,68,213,137,220],[.55,70,206,140,212],
  [.86,73,196,133,198],[1,71,189,132,191]],96,24);
 const darkTrim=unskew([
  [0,70,225,134,228],[.42,69,220,136,226],[1,67,211,137,217]],96,24);
 const armTrim=unskew([
  [0,23,122,80,130],[.32,20,123,84,132],[.79,21,130,83,138],[1,24,134,81,140]],48,32);
 const armSteel=unskew([
  [0,46,148,57,147],[.43,46,159,61,163],[1,49,200,62,207]],20,48);
 function paint(yaw,rider){
  const sn=Math.sin(yaw),cs=Math.cos(yaw),faces=[];
  const point=([x,y,h])=>[38+x*cs-y*sn,54+.42*(x*sn+y*cs)-h];
  const depth=([x,y,h])=>x*sn+y*cs+h*.24;
  const shape=(coords,material,base,origin,ux,uy,shade=0,span=null)=>{
   faces.push({coords,material,base,origin,ux,uy,shade,span,
    depth:coords.reduce((s,p)=>s+depth(p),0)/coords.length});
  };
  function edge(p,q,r,s,material,tint,shade,span){
   shape([p,q,s,r],material,tint,p,q,r,shade,span);
  }
  const smoothLoop=pts=>pts.flatMap(([x,y],i)=>{
   const [u,v]=pts[(i+1)%pts.length];
   return [[.81*x+.19*u,.81*y+.19*v],[.19*x+.81*u,.19*y+.81*v]];
  });
  const rim=smoothLoop([[-20,-12],[-17,-17],[-9,-19],[10,-19],[17,-16],[20,-11],
   [20,8],[17,13],[10,16],[-9,16],[-17,13],[-20,8]]);
  const low=rim.map(([x,y])=>[x*.94,y*.94,-4]),mid=rim.map(([x,y])=>[x,y,1]),
   upper=rim.map(([x,y])=>[x*.95,y*.93,4]);
  for(let i=0;i<rim.length;i++){
   const j=(i+1)%rim.length,side=(rim[i][0]+rim[j][0])/40;
   edge(low[i],low[j],mid[i],mid[j],darkTrim,'#382b3e',.04+side*.055,[i/rim.length,(i+1)/rim.length]);
   edge(mid[i],mid[j],upper[i],upper[j],seatRoll,'#853d47',.04+side*.055,[i/rim.length,(i+1)/rim.length]);
  }
  shape(upper,cushionSurface,'#b74a48',[-21,-20,4],[21,-20,4],[-21,17,4]);
  const outside=smoothLoop([[-17,5],[-19,11],[-20,34],[-19,42],[-15,47],[-9,49],[10,49],
   [16,46],[20,40],[20,23],[18,11],[14,5],[9,3],[-8,3]]);
  const inset=smoothLoop([[-16,8],[-17,13],[-18,34],[-17,41],[-14,45],[-8,47],[9,47],
   [15,44],[18,39],[18,23],[16,12],[12,8],[8,6],[-7,6]]);
  const back=(pts,d)=>pts.map(([x,h])=>[x,11+.23*h+d,h]);
  const padded=back(outside,1),outer=back(inset,4),inner=back(inset,-3);
  const backCorners=(d)=>[[-20,11+.23*50+d,50],[20,11+.23*50+d,50],[-20,11+.23*3+d,3]];
  for(let i=0;i<outside.length;i++){
   const j=(i+1)%outside.length,h=(outside[i][1]+outside[j][1])/98;
   const span=[i/outside.length,(i+1)/outside.length];
   edge(inner[i],inner[j],padded[i],padded[j],leatherWelt,'#873f49',h>0.7?-.018:.10,span);
   edge(padded[i],padded[j],outer[i],outer[j],backRoll,'#5e3e56',h>0.7?-.025:.09,span);
  }
  // Draw the visible face only; both are painted from the original textile
  // highlights and the thin bevel occupies a real three-dimensional width.
  if(cs+.42*sn*.23>=0)shape(outer,shellSurface,'#57445d',...backCorners(4));
  else shape(inner,frontLeather,'#aa4745',...backCorners(-3),.085);
  for(const x of [-20,20]){
   const postY=-2, l=x-1.6,r=x+1.6;
   const post=(h,d)=>[[l,postY-2+d,h],[r,postY-2+d,h],[r,postY+2+d,h],[l,postY+2+d,h]];
   const bottom=post(-1,4),top=post(13,0);
   for(let i=0;i<4;i++){
    const j=(i+1)%4;
    edge(bottom[i],bottom[j],top[i],top[j],armSteel,'#463a47',i===1?.14:0);
   }
   const pad=(h)=>[[x-2.8,-11,h],[x+2.8,-11,h],[x+4,-8,h],[x+4,5,h],
    [x+2.8,8,h],[x-2.8,8,h],[x-4,5,h],[x-4,-8,h]];
   const bot=pad(12),cap=pad(14.8);
   for(let i=0;i<cap.length;i++){
    const j=(i+1)%cap.length;
    edge(bot[i],bot[j],cap[i],cap[j],darkTrim,'#503a43',.08);
   }
   shape(cap,armTrim,'#947364',[x-4,-11,14.8],[x+4,-11,14.8],[x-4,8,14.8]);
  }
  for(const {coords,material,base,origin,ux,uy,shade,span} of faces.sort((a,b)=>a.depth-b.depth)){
   ctx=rider&&coords.reduce((sum,p)=>sum+p[0]*sn+p[1]*cs,0)/coords.length>7?front:rear;
   const points=coords.map(point),[o,u,v]=[origin,ux,uy].map(point);
   const [ax,ay]=[u[0]-o[0],u[1]-o[1]], [bx,by]=[v[0]-o[0],v[1]-o[1]];
   ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
   // A subpixel mesh weld stops the rug showing through antialiased faces.
   ctx.lineWidth=.24;ctx.strokeStyle=base;ctx.stroke();
   ctx.fillStyle=base;ctx.fill();
   if(Math.abs(ax*by-ay*bx)>.095){
    ctx.save();ctx.clip();
    ctx.transform(ax,ay,bx,by,o[0],o[1]);
    const u0=span?span[0]:0,u1=span?span[1]:1;
    // Wrap one continuous strip around the lip rather than restarting
    // the same square of texture on every segment of the rounded edge.
    ctx.drawImage(material,u0*material.width,0,(u1-u0)*material.width,material.height,0,0,1,1);
    if(shade){ctx.fillStyle=shade>0?'rgba(35,22,38,'+shade+')':'rgba(251,165,103,'+(-shade)+')';ctx.fillRect(0,0,1,1)}
    ctx.restore();
   }
  }
 }
 // At the home angle use the exact painted chair, including the rounded
 // shoulder, stitched rim, specular arm detail and original silhouette.
 // For the first/last degrees, register the two outlines before replacing
 // the material sample. There are never two cards fading over one another.
 const width=canvas.width,height=canvas.height,split=200;
 const plate=(w=width,h=height)=>{
  const node=document.createElement('canvas');node.width=w;node.height=h;
  return node.getContext('2d',{willReadFrequently:true});
 };
 const original=plate();
 original.drawImage(chair,0,0,width,height);
 const originalPixels=original.getImageData(0,0,width,split);
 const originalFront=plate(width,split);
 originalFront.scale(3,3);originalFront.fillStyle='#fff';
 originalFront.fill(new Path2D('M33 34Q37 10 44 6Q51 3 67 1Q79 1 78 13L78 38Q76 46 70 50L65 57 54 60 49 57 52 47Q41 47 33 42Z'));
 const frontSource=originalFront.getImageData(0,0,width,split).data;
 const combined=plate(width,split),nearFace=plate(width,split);
 const aligned=combined.createImageData(width,split),occluding=nearFace.createImageData(width,split);
 const index=(x,y)=>(Math.max(0,Math.min(split-1,y))*width+Math.max(0,Math.min(width-1,x)))*4;
 function contour(pixels){
  const left=new Int16Array(split),right=new Int16Array(split);
  left.fill(width);right.fill(-1);
  let top=0;
  for(let y=0;y<split;y++){
   const row=y*width*4;
   for(let x=0;x<width;x++)if(pixels[row+4*x+3]>10){
    left[y]=Math.min(left[y],x);right[y]=x;
   }
   if(right[y]<0&&top===y)top++;
  }
  const softLeft=new Float32Array(left),softRight=new Float32Array(right);
  // Feather the registration coordinates, not the pixels. A pad or arm
  // ending on one raster row must not shear the back behind it.
  for(let y=top;y<split;y++){
   let w=0,l=0,r=0;
   for(let dy=-9;dy<=9;dy++){
    const j=y+dy;
    if(j<top||j>=split||left[j]>right[j])continue;
    const q=10-Math.abs(dy);
    w+=q;l+=left[j]*q;r+=right[j]*q;
   }
   if(w){softLeft[y]=l/w;softRight[y]=r/w}
  }
  return {left,right,softLeft,softRight,top};
 }
 const paintedBorder=contour(originalPixels.data);
 function registerHome(signedDistance,rider){
  const t=deskEase(deskClamp(Math.abs(signedDistance)/.64));
  if(!t){
   rear.clearRect(0,0,80,92);front.clearRect(0,0,80,92);
   rear.drawImage(original.canvas,0,0,80,92);
   if(!rider)return;
   aligned.data.set(originalPixels.data);occluding.data.fill(0);
   for(let i=3;i<frontSource.length;i+=4)if(frontSource[i]>112){
    for(let c=i-3;c<=i;c++)occluding.data[c]=aligned.data[c];
    aligned.data[i]=0;
   }
   rear.putImageData(aligned,0,0);front.putImageData(occluding,0,0);
   return;
  }
  combined.clearRect(0,0,width,split);
  nearFace.clearRect(0,0,width,split);
  combined.drawImage(canvas,0,0);
  if(rider){combined.drawImage(foreground,0,0);nearFace.drawImage(foreground,0,0)}
  const next=combined.getImageData(0,0,width,split).data;
  const fore=rider?nearFace.getImageData(0,0,width,split).data:null;
  const nextBorder=contour(next);
  const start=Math.round(deskMix(paintedBorder.top,nextBorder.top,t));
  const older=originalPixels.data,dest=aligned.data,over=occluding.data;
  dest.fill(0);if(rider)over.fill(0);
  for(let y=start;y<split;y++){
   // Register along the silhouette from upper edge to fixed seat column.
   const progress=(y-start)/Math.max(1,split-1-start);
   const pin=1-deskEase(deskClamp((y-145)/46));
   const aY=Math.round(deskMix(y,deskMix(paintedBorder.top,split-1,progress),pin));
   const bY=Math.round(deskMix(y,deskMix(nextBorder.top,split-1,progress),pin));
   const noA=paintedBorder.left[aY]>paintedBorder.right[aY];
   const noB=nextBorder.left[bY]>nextBorder.right[bY];
   if((noA&&t<.48)||(noB&&t>.52)||(noA&&noB))continue;
   const aL=paintedBorder.softLeft[aY],aR=paintedBorder.softRight[aY];
   const bL=nextBorder.softLeft[bY],bR=nextBorder.softRight[bY];
   const l=noA?bL:noB?aL:deskMix(aL,bL,t),r=noA?bR:noB?aR:deskMix(aR,bR,t);
   const rowLeft=Math.max(0,Math.min(paintedBorder.left[aY],nextBorder.left[bY])-14);
   const rowRight=Math.min(width-1,Math.max(paintedBorder.right[aY],nextBorder.right[bY])+14);
   for(let x=rowLeft;x<=rowRight;x++){
    const u=(x-l)/Math.max(1,r-l);
    const a=index(Math.round(deskMix(aL,aR,u)),aY);
    const b=index(Math.round(deskMix(bL,bR,u)),bY);
    // Hand off registered texels along the turning surface instead of
    // compositing translucent arms from two poses. The handoff follows
    // the leading edge; the old and new geometry never share a pixel.
    const lead=deskClamp(signedDistance>0?1-u:u);
    const contact=y>104&&y<168;
    const strip=(x*13+y*7)%11*.0024;
    const threshold=(contact?.30:.37)+.22*lead+.12*y/split+strip;
    const useNew=t>=threshold||noA;
    const src=useNew?next:older,k=useNew?b:a;
    if((useNew&&noB)||!src[k+3])continue;
    const inFront=rider&&(useNew?fore?.[b+3]:frontSource[a+3])>112;
    const out=inFront?over:dest,i=(y*width+x)*4;
    for(let c=0;c<4;c++)out[i+c]=src[k+c];
   }
  }
  rear.putImageData(aligned,0,0);
  if(rider)front.putImageData(occluding,0,0);
 }
 let paintedAngle=null,paintedRider=null;
 return {canvas,draw(angle,rider=false){
  if(paintedAngle===angle&&paintedRider===rider)return;
  paintedAngle=angle;paintedRider=rider;
  rear.clearRect(0,0,80,92);front.clearRect(0,0,80,92);
  rear.drawImage(chair,0,originalH*.635,originalW,originalH*.365,0,58.42,80,33.58);
  foreground.hidden=chair.hidden||!rider;
  const signedDistance=Math.atan2(Math.sin(angle),Math.cos(angle)),distance=Math.abs(signedDistance);
  if(distance>1e-7)paint(angle+deskHomeYaw,rider);
  if(distance<.64)registerHome(distance<1e-7?0:signedDistance,rider);
 }};
}
function ensureDeskModel(){
 if(deskModel||!deskModelChair?.naturalWidth)return deskModel;
 deskModel=newDeskModel(deskModelChair);
 deskModel.draw(0);
 deskModelChair.style.opacity='0';
 return deskModel;
}
deskModelChair?.addEventListener('load',ensureDeskModel);
if(deskModelChair?.complete)ensureDeskModel();
function deskPose(angle,speed=0,occlude=false){
 deskAngle=angle;deskAngularSpeed=speed;
 if(deskRider)deskRider.occlude=occlude;
 deskModel?.draw(angle,occlude);
}
function stopDeskSwivel(){
 cancelAnimationFrame(deskSwivel);deskSwivel=0;deskRider=null;
 if(deskModel){
  deskModel.canvas.classList.remove('desk-chair-swivel');
  deskPose(0);
 }
 delete cursor.dataset.deskMotion;
}
function startDeskSwivel(place,from,approach,travel,resume){
 const model=ensureDeskModel();
 if(!model||deskModelChair.hidden)return;
 const bounds=stageRect(),ox=place.x/W*bounds.width-19,oy=place.y/H*bounds.height-30;
 if(!animate()){
  cursor.style.left=ox+'px';cursor.style.top=oy+'px';
  cursor.dataset.deskMotion='settled';deskRider={occlude:true};deskPose(0,0,true);return;
 }
 const sx=from?from.left-bounds.left:ox,sy=from?from.top-bounds.top:oy-9,span=Math.hypot(ox-sx,oy-sy);
 const land=430+Math.min(140,span*.75),turn=1420,start=performance.now();
 const lift=12+Math.min(11,span*.105),absorb=132;
 const early=resume?.angle||0,earlyEnd=early>deskCircle/2?deskCircle:0;
 const earlyImpulse=Math.min(1.65,(resume?.speed||0)*land);
 const ingress=(p,from,to,velocity)=>{
  const d=to-from,m=Math.sign(d)===Math.sign(velocity)?Math.sign(d)*Math.min(Math.abs(d)*1.25,Math.abs(velocity)):0;
  return from+d*deskEase(p)+m*p*(1-p)*(1-p);
 };
 const landFacing=approach+deskTurnDelta(approach,place.dir);
 model.canvas.classList.add('desk-chair-swivel');
 deskRider={occlude:false};
 // Mutate position, facing and chair together: there is no second landing
 // animation to restart when momentum is handed to the swivel.
 function frame(now){
  if(!deskRider||seat!==place)return;
  if(!animate()||deskModelChair.hidden){
   stopDeskSwivel();heading=target=place.dir;applyPlayerFacing(heading);
   cursor.style.left=ox+'px';cursor.style.top=oy+'px';cursor.style.scale='';
   cursor.dataset.deskMotion='settled';deskRider={occlude:true};deskPose(0,0,true);return;
  }
  const elapsed=Math.max(0,now-start),p=deskClamp(elapsed/land),v=Math.max(0,elapsed-land),q=deskClamp(v/turn);
  const phase=q*q*(3-2*q)+.23*q*(1-q)*(1-q);
  const omega=deskCircle*(6*q*(1-q)+.23*(1-q)*(1-3*q))/turn;
  const angle=deskCircle*phase,hop=4*lift*p*(1-p);
  const compression=(4*lift/land)*v*(1-deskClamp(v/absorb))**2;
  const x=ingress(p,sx,ox,travel.x)+2.6*Math.sin(angle)+3.6*(1-Math.cos(angle));
  const y=ingress(p,sy,oy,travel.y)-hop+compression+.9*(1-Math.cos(angle));
  const priorX=deskRider.x??x,priorY=deskRider.y??y,dt=Math.max(1,now-(deskRider.time??now));
  deskRider={x,y,time:now,vx:(x-priorX)/dt,vy:(y-priorY)/dt,occlude:p>.87};
  cursor.style.left=x+'px';cursor.style.top=y+'px';
  cursor.style.scale=(1+.028*compression-.024*hop/lift)+' '+(1-.034*compression+.041*hop/lift);
  cursor.dataset.deskMotion=p<.83?'approach':p<1||v<absorb?'contact':q<1?'swivel':'settled';
  cursor.dataset.drive=p<.83?'flight':'rest';
  if(p<.83)cursor.dataset.flight='hover';
  heading=target=deskMix(approach,landFacing,deskEase(p))+angle;applyPlayerFacing(heading);
  if(p<1&&early){
   const coast=deskMix(early,earlyEnd,deskEase(p))+earlyImpulse*p*(1-p)**2;
   deskPose(coast,0,p>.87);
  }else if(p>.87)deskPose(q<1?angle:0,q<1?omega:0,true);
  if(q<1)deskSwivel=requestAnimationFrame(frame);
  else{
   deskSwivel=0;model.canvas.classList.remove('desk-chair-swivel');
   heading=target=place.dir;applyPlayerFacing(heading);cursor.style.scale='';
  }
 }
 frame(start);
}
function leaveDesk(e,rect){
 const bounds=cursor.getBoundingClientRect(),sx=parseFloat(cursor.style.left),sy=parseFloat(cursor.style.top);
 const startX=Number.isFinite(sx)&&!cursor.style.left.includes('calc')?sx:bounds.left-rect.left;
 const startY=Number.isFinite(sy)&&!cursor.style.top.includes('calc')?sy:bounds.top-rect.top;
 const [scaleX=1,scaleY=1]=cursor.style.scale.split(' ').map(Number).filter(Boolean);
 const face=heading,a=deskAngle,w=Math.max(0,deskAngularSpeed),prior=deskRider;
 const exitAngle=a<.46&&w<.003?0:deskCircle;
 const distance=exitAngle-a;
 const settle=Math.min(900,Math.max(340,Math.abs(distance)/Math.max(.003,w)*1.1));
 const angularIn=distance>0?Math.min(distance*2.8,w*settle):0;
 hide(true);exitTarget={cx:e.clientX,cy:e.clientY};
 cursor.hidden=false;stage.classList.add('player-active');
 cursor.dataset.seat='seated';cursor.dataset.deskMotion='push';
 cursor.dataset.drive='rest';
 deskRider={occlude:true};
 const start=performance.now(),duration=650;
 const initialDX=e.clientX-rect.left-startX-15,sign=Math.sign(initialDX)||1;
 const driftX=Math.max(-5,Math.min(5,(prior?.vx||0)*78));
 const driftY=Math.max(-4,Math.min(4,(prior?.vy||0)*68));
 function tick(now){
  if(!exitTarget||!enabled()){hide();return}
  const r=stageRect(),{cx,cy}=exitTarget,elapsed=Math.max(0,now-start);
  const p=animate()?deskClamp(elapsed/duration):1,s=animate()?deskClamp(elapsed/settle):1;
  const q=deskEase(p),hold=1-p,push=4*p*hold;
  const targetFacing=Math.atan2(cy-r.top-startY-14,cx-r.left-startX-15);
  heading=target=face+deskTurnDelta(face,targetFacing)*deskEase(deskClamp((p-.10)/.70));
  applyPlayerFacing(heading);
  const tx=cx-r.left-15-19*Math.cos(heading),ty=cy-r.top-14-19*Math.sin(heading);
  const x=deskMix(startX,tx,q)+driftX*p*hold**2+sign*8*push*hold;
  const lift=Math.sin(Math.PI*p)*10;
  const y=deskMix(startY,ty,q)+driftY*p*hold**2+(17*hold-3)*push-lift;
  if(p>=.22){delete cursor.dataset.seat;cursor.dataset.deskMotion='depart'}
  {
   const pos=placePlayer(x+15+19*Math.cos(heading),y+14+19*Math.sin(heading),r);
   if(p<.22)cursor.dataset.drive='rest';
   else if(p<.75){cursor.dataset.drive='flight';cursor.dataset.flight='hover'}
   cursor.style.scale=(deskMix(scaleX,1,q)+.052*push*hold)+' '+(deskMix(scaleY,1,q)-.065*push*hold);
   last={...pos,cx,cy,t:now};requestFrame();
  }
  deskPose(s<1?deskMix(a,exitAngle,deskEase(s))+angularIn*s*(1-s)**2:0,0,p<.24);
  if(p<1)exitFrame=requestAnimationFrame(tick);
  else{
   exitFrame=0;exitTarget=null;cursor.style.scale='';delete cursor.dataset.deskMotion;resetWheel();
   function rollOut(time){
    if(!animate()||!deskRider){stopDeskSwivel();return}
    const f=deskClamp((time-start)/settle);
    deskPose(f<1?deskMix(a,exitAngle,deskEase(f))+angularIn*f*(1-f)**2:0);
    if(f<1)deskSwivel=requestAnimationFrame(rollOut);else stopDeskSwivel();
   }
   if(s<1)deskSwivel=requestAnimationFrame(rollOut);else stopDeskSwivel();
  }
 }
 tick(start);
}
stage.addEventListener('sit',({detail})=>{
 if(detail.kitchenStool!=null&&seat?.kitchenStool===detail.kitchenStool)return;
 if(detail.desk&&seat?.desk)return;
 if(detail.beanbag&&seat?.beanbag&&Boolean(detail.wii)===Boolean(seat.wii))return;
 const from=!cursor.hidden?cursor.getBoundingClientRect():null,prev=seat?.sofa,angle=heading;
 const travel={x:travelX*26,y:travelY*24};
 const resume=detail.desk&&deskAngle!==0?{angle:deskAngle,speed:deskAngularSpeed}:null;
 hide(resume!==null);seat=detail;cursor.hidden=false;if(!stage.classList.contains('player-active'))stage.classList.add('player-active');
 cursor.dataset.seat='seated';cursor.dataset.drive='rest';cursor.dataset.animate=String(animate());
 heading=target=seat.dir;applyPlayerFacing(heading);resetWheel();
 cursor.style.left='calc('+seat.x/W*100+'% - 15px)';cursor.style.top='calc('+seat.y/H*100+'% - 28px)';
 if(seat.desk){startDeskSwivel(seat,from,angle,travel,resume);return}
 if(seat.wii){startWiiLoad(from,seat);return}
 if(seat.kitchenStool!=null){
  if(animate()){
   const box=cursor.getBoundingClientRect(),dx=from?from.left-box.left:0,dy=from?from.top-box.top:-8;
   cursor.animate([
    {translate:dx+'px '+dy+'px',easing:'cubic-bezier(.24,.2,.44,1)'},
    {translate:dx*.29+'px '+(dy*.29-12)+'px',offset:.43,easing:'cubic-bezier(.5,0,.9,.8)'},
    {translate:'0 2px',scale:'1.05 .94',offset:.78,easing:'ease-out'},
    {translate:'0 0',scale:'1 1'}
   ],{duration:440});
   seat.settle();
  }
  return;
 }
 if(seat.sofa){
  cursor.dataset.lounge='true';
  const cat=$('layered-napping-cat');
  const byCat=cat&&!cat.hidden&&seat.x>=406&&seat.x<=507;
  const delay=landOnSofa(from,angle,prev);
  if(byCat)startPetting(seat,delay||0);
 }else if(animate())cursor.animate([{translate:'0 -9px'},{translate:'0 2px',offset:.7},{translate:'0 0'}],{duration:310,easing:'ease-out'});
});
new ResizeObserver(()=>{if(sip)stopSip();if(seat?.sofa){pressCushion(seat,0);if(stage.dataset.loungePet&&!animate())startPetting(seat,0)}}).observe(stage);
const beanbagSeat={area:[306,449,367,492],x:328,y:466,dir:Math.atan2(410-466,266-328),beanbag:true};
const wiiConsoleArea=[242,452,273,471];
const seats=[
 beanbagSeat,
 {area:sofaArea,x:393,y:402,dir:-1.03,sofa:true},
 {area:[961,381,1023,457],x:991,y:427,dir:-2,desk:true},
 {area:[1107,184,1172,248],x:1137,y:224,dir:-2.3,greenhouse:true}
];
function sitAt(detail){stage.dispatchEvent(new CustomEvent('sit',{detail}))}
function focusTarget(label,[l,t,r,b],activate){
 const el=document.createElement('button');el.type='button';el.setAttribute('aria-label',label);
 el.style.cssText='position:absolute;pointer-events:none;z-index:2000;background:transparent;border:0;padding:0';
 Object.assign(el.style,{left:l/W*100+'%',top:t/H*100+'%',width:(r-l)/W*100+'%',height:(b-t)/H*100+'%'});
 el.addEventListener('click',e=>{e.stopPropagation();activate()});stage.append(el);return el
}
for(const [i,place] of seats.entries()){
 focusTarget(['Sit on beanbag','Sit on sofa','Sit in desk chair','Sit in greenhouse'][i],place.area,()=>sitAt(place));
}
// Audio is created only within the player's first speaker click/tap.
const riffNotes=[
 [0,43,.65],[.15,55,.38],[.30,59,.48],[.47,62,.46],[.65,66,.58],[.92,62,.39],
 [1.10,48,.63],[1.23,55,.39],[1.39,60,.49],[1.57,64,.48],[1.74,67,.63],[2.02,64,.39],
 [2.23,50,.55],[2.38,57,.43],[2.53,62,.51],[2.73,66,.54],
 [3,43,.58],[3.04,55,.52],[3.08,59,.40],[3.12,62,.36],[3.16,67,.43]
];
const leftSpeaker=[207,409,237,453],rightSpeaker=[293,394,312,437],tvBox=[227,381,293,440];
const within=(box,x,y)=>x>=box[0]&&x<=box[2]&&y>=box[1]&&y<=box[3];
const cabinetVisible=()=>!stage.classList.contains('layout-editing')&&!$('layered-media-console')?.hidden;
let riffContext,activeRiff=null;
const strings=new Map();
function guitarString(ctx,midi){
 if(strings.has(midi))return strings.get(midi);
 const rate=ctx.sampleRate,hz=440*2**((midi-69)/12),delay=rate/hz-.5;
 const length=Math.ceil(delay)+2,wire=new Float32Array(length);
 let seed=midi*9689,prev=0;
 for(let i=0;i<length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  prev=.56*prev+.44*(seed/2147483648-1);
  wire[i]=prev;
 }
 const channel=ctx.createBuffer(1,Math.round(rate*(midi<53?1.64:1.48)),rate),data=channel.getChannelData(0);
 let body=0,prior=0;
 for(let i=0;i<data.length;i++){
  const head=i%length,read=(head+length-delay)%length,k=Math.floor(read),f=read-k;
  const vibration=wire[k]*(1-f)+wire[(k+1)%length]*f;
  wire[head]=(.57*vibration+.43*prior)*(midi<53?.996:.994);prior=vibration;
  body=.965*body+.035*vibration;
  const attack=Math.min(1,i/(rate*.003)),tail=Math.min(1,(data.length-i)/(rate*.14));
  data[i]=(vibration*.72+body*.32)*attack*tail;
 }
 strings.set(midi,channel);return channel;
}
function endRiff(run,cancel=false){
 if(activeRiff!==run)return;
 activeRiff=null;delete stage.dataset.loungeRiff;
 if(cancel)for(const source of run.notes)source.stop();
}
function playGuitarRiff(){
 if(activeRiff||!cabinetVisible())return;
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)return;
 try{riffContext??=new AC()}catch{return}
 const ctx=riffContext,run={notes:[]};
 activeRiff=run;
 ctx.resume().then(()=>{
  if(activeRiff!==run||document.hidden){endRiff(run);return}
  const volume=ctx.createGain(),warmth=ctx.createBiquadFilter();
  volume.gain.value=.34;
  warmth.type='lowpass';warmth.frequency.value=3950;warmth.Q.value=.3;
  warmth.connect(volume);volume.connect(ctx.destination);
  const start=ctx.currentTime+.018;
  stage.dataset.loungeRiff='playing';
  for(const [i,[at,midi,velocity]] of riffNotes.entries()){
   const note=ctx.createBufferSource(),touch=ctx.createGain();
   note.buffer=guitarString(ctx,midi);touch.gain.value=velocity;
   note.connect(touch);touch.connect(warmth);run.notes.push(note);
   note.onended=()=>{
    note.disconnect();touch.disconnect();
    if(i===riffNotes.length-1){
     warmth.disconnect();volume.disconnect();endRiff(run);
    }
   };
   note.start(start+at);
  }
 }).catch(()=>endRiff(run,true));
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&activeRiff)endRiff(activeRiff,true)});
const tvPowerKey='personalRealm.loungeTvPower';
const tvControl=focusTarget('Toggle TV power',tvBox,()=>{if(cabinetVisible())toggleLoungeTv()});
let tvInitiallyOn=true;
try{tvInitiallyOn=localStorage.getItem(tvPowerKey)!=='off'}catch{}
setLoungeTv(tvInitiallyOn);
focusTarget('Play guitar riff on left speaker',leftSpeaker,playGuitarRiff);
focusTarget('Play guitar riff on right speaker',rightSpeaker,playGuitarRiff);
function toggleLoungeTv(){
 const on=stage.dataset.loungeTv==='off';
 setLoungeTv(on);
 // Waking the TV for the Wii does not change the player's saved choice.
 try{localStorage.setItem(tvPowerKey,on?'on':'off')}catch{}
}
function setLoungeTv(on){
 stage.dataset.loungeTv=on?'on':'off';
 tvControl.setAttribute('aria-pressed',String(on));
 stage.dispatchEvent(new Event('lounge-tv-change'));
}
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
focusTarget('Sit beside and pet the cat',[403,365,425,410],()=>sitAt(cushionAt(412,402)));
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
 if(onArt('lounge-wii-console',e)){playWii(x,y);return}
 const stool=stage.kitchenStoolSeat?.(e);
 if(stool){sitAt(stool);return}
 for(const place of seats){
  const [l,t,r,b]=place.area;
  if(!place.sofa&&(x<l||x>r||y<t||y>b))continue;
  if(place.beanbag&&!onArt('lounge-beanbag',e))continue;
  if(place.sofa){
   if(!onArt('sofa',e))continue;
   if(onArt('napping-cat',e)||onArt('coffee-table',e)||onArt('lounge-books',e))return;
   sitAt({...cushionAt(x,y),pointer:{x,y}});
  }else sitAt(place);
  break;
 }
});
function leaveCushion(e,rect){
 const b=cursor.getBoundingClientRect(),startX=b.left-rect.left,startY=b.top-rect.top;
 const lowSeat=seat?.beanbag===true||seat?.kitchenStool!=null;
 const greenhouse=seat?.greenhouse===true;
 const face=heading;
 hide();exitTarget={cx:e.clientX,cy:e.clientY};
 cursor.hidden=false;if(!stage.classList.contains('player-active'))stage.classList.add('player-active');
 cursor.dataset.animate='true';cursor.dataset.drive='rest';
 if(greenhouse){cursor.dataset.seat='seated';cursor.dataset.greenhouseExit='seat';}
 cursor.style.left=startX+'px';cursor.style.top=startY+'px';
 const start=performance.now(),duration=greenhouse?660:lowSeat?480:520;
 const smooth=t=>t*t*(3-2*t);
 function tick(now){
  if(!exitTarget||!enabled()){hide();return}
  const r=stageRect(),{cx,cy}=exitTarget;
  const u=cx-r.left,v=cy-r.top,t=animate()?Math.max(0,Math.min(1,(now-start)/duration)):1;
  if(greenhouse){
   // Gather on the cushion, push forward past the chair arms, then steer to
   // the pointer. Keep the seated silhouette until the actual push-off.
   const push=Math.min(1,t/.24),p=smooth(Math.max(0,(t-.15)/.85));
   const tx=u-15-19*Math.cos(face),ty=v-14-19*Math.sin(face);
   const front=Math.sign(tx-startX)||1,release=Math.sin(Math.PI*p);
   const squash=t<.24?Math.sin(Math.PI*push):0;
   const left=startX+(tx-startX)*p+front*3.5*release;
   const top=startY+(ty-startY)*p+3.6*squash+Math.sin(Math.PI*p)*(10*(1-p)-7*p);
   if(t>=.18)delete cursor.dataset.seat;
   if(t>=.34)cursor.dataset.greenhouseExit='depart';
   const pos=placePlayer(left+15+19*Math.cos(heading),top+14+19*Math.sin(heading),r);
   if(t<.18)cursor.dataset.drive='rest';
   else if(t<.69){cursor.dataset.drive='flight';cursor.dataset.flight='hover'}
   cursor.style.scale=(1+.067*squash-.033*release)+' '+(1-.075*squash+.064*release);
   last={...pos,cx,cy,t:now};requestFrame();
   if(t<1)exitFrame=requestAnimationFrame(tick);
   else{exitFrame=0;exitTarget=null;cursor.style.scale='';delete cursor.dataset.greenhouseExit;resetWheel()}
   return;
  }
  const tx=u-15-19*Math.cos(heading),ty=v-14-19*Math.sin(heading);
  const p=smooth(Math.max(0,(t-.13)/.87));
  const lift=(lowSeat?18:23)*Math.sin(Math.PI*p);
  const squash=t<.16?Math.sin(Math.PI*t/.16):0;
  const left=startX+(tx-startX)*p,top=startY+(ty-startY)*p-lift+3*squash;
  const pos=placePlayer(left+15+19*Math.cos(heading),top+14+19*Math.sin(heading),r);
  cursor.style.scale=(1+.075*squash-.035*Math.sin(Math.PI*p))+' '+(1-.09*squash+.055*Math.sin(Math.PI*p));
  if(t<.16)cursor.dataset.drive='rest';
  else if(t<.85){cursor.dataset.drive='flight';cursor.dataset.flight='hover'}
  last={...pos,cx,cy,t:now};requestFrame();
  if(t<1)exitFrame=requestAnimationFrame(tick);
  else{exitFrame=0;exitTarget=null;cursor.style.scale='';resetWheel()}
 }
 exitFrame=requestAnimationFrame(tick);
}
function leaveViewport(){
 if(cursor.parentElement!==document.body)return;
 stage.append(cursor);delete cursor.dataset.viewportOnly;
 cancelAnimationFrame(viewportFrame);viewportFrame=0;viewportPoint=null;
}
function drawViewportFacing(now){
 viewportFrame=0;
 if(!viewportPoint||cursor.parentElement!==document.body)return;
 if(turnTime!==null)stepTurn(now);
 const {x,y}=viewportPoint;
 cursor.style.left=(x-15-19*Math.cos(heading))+'px';
 cursor.style.top=(y-14-19*Math.sin(heading))+'px';
 if(turnTime!==null)viewportFrame=requestAnimationFrame(drawViewportFacing);
}
function placeViewport(x,y,e){
 if(cursor.parentElement!==document.body){
  if(seat||exitTarget)hide();
  last=null;particles=[];carry=0;shadow=null;clearDepth();clearObjectShadows();railWindow.hidden=true;canvas.hidden=true;
  cursor.dataset.animate=String(animate());cursor.dataset.drive='flight';cursor.dataset.flight='hover';
  delete cursor.dataset.driveAnim;delete cursor.dataset.cheer;
  cursor.dataset.viewportOnly='';document.body.append(cursor);stage.classList.remove('player-active');
 }
 const now=performance.now();
 if(viewportPoint&&e.type==='pointermove')steer(x-viewportPoint.x,y-viewportPoint.y,now);
 viewportPoint={x,y};pointerLocation={x,y};cursor.hidden=false;document.documentElement.classList.add('realm-mouse');
 cancelAnimationFrame(viewportFrame);drawViewportFacing(now);
}
function move(e){if(!enabled()||e.pointerType==='touch'){hide();return}const rect=stageRect();if(!rect.width||!rect.height)return;const u=e.clientX-rect.left,v=e.clientY-rect.top;
pointerLocation={x:e.clientX,y:e.clientY};document.documentElement.classList.add('realm-mouse');
if(u<0||v<0||u>rect.width||v>rect.height||e.target?.closest?.('#hud')){
 placeViewport(e.clientX,e.clientY,e);return;
}
leaveViewport();
if(exitTarget){exitTarget={cx:e.clientX,cy:e.clientY};return}
if(sip){
 if(Math.hypot(u-sip.x*rect.width/W,v-sip.y*rect.height/H)<19)return;
 hide();
}
if(seat){
 const [l,t,r,b]=seat.area,x=u*W/rect.width,y=v*H/rect.height;
 if(seat.sofa){
  const anchor=seat.pointer||{x:seat.x,y:seat.y};
  if(Math.hypot((x-anchor.x)*rect.width/W,(y-anchor.y)*rect.height/H)<18)return;
  if(animate()){leaveCushion(e,rect);return}
 }else{
  // Keep the sequence running if the mouse stays where the Wii was
  // clicked, even though the character ends up sitting across the room.
  if(seat.wii&&Math.hypot(u-seat.pointer.x*rect.width/W,v-seat.pointer.y*rect.height/H)<18)return;
  if(x>=l-5&&x<=r+5&&y>=t-5&&y<=b+5)return;
  if(seat.desk&&animate()){leaveDesk(e,rect);return}
  if((seat.beanbag||seat.kitchenStool!=null||seat.greenhouse)&&cursor.dataset.seat==='seated'&&animate()){
   leaveCushion(e,rect);return;
  }
 }
 hide();
}
const now=performance.now();
if(last&&e.type==='pointermove'){
 steer(e.clientX-last.cx,e.clientY-last.cy,now);
 if(turnTime!==null)stepTurn(now);
}
pointerLocation={x:e.clientX,y:e.clientY};document.documentElement.classList.add('realm-mouse');
const {x,y,id}=placePlayer(u,v,rect),roll=!!id;
if(last){const dx=e.clientX-last.cx,dy=e.clientY-last.cy,dt=Math.max(8,now-last.t),speed=Math.hypot(dx,dy)/dt;if(roll&&last.id&&animate()){angle=wheelTravelAngle(angle,dx,dy);const pose=cartoonWheelPose(angle),energy=Math.min(1,.35+speed*.8);cursor.dataset.wheelFrame=String(pose.frame);for(const [k,v] of Object.entries({'--wheel-pose':pose.rotation+'deg','--tread-y':pose.tread+'px','--tire-wide':1+(pose.wide-1)*energy,'--tire-tall':1+(pose.tall-1)*energy,'--wheel-suspension':pose.bounce*energy+'px','--body-wide':1+(pose.wide-1)*energy*.22,'--body-tall':1+(pose.tall-1)*energy*.22}))cursor.style.setProperty(k,String(v));emit(last,{x,y,id},speed,now)}}
last={x,y,id,cx:e.clientX,cy:e.clientY,t:now};if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=setTimeout(()=>{travelX=travelY=0;resetWheel();cursor.style.removeProperty("--look-x");cursor.style.removeProperty("--look-y")},140);requestFrame()}
stage.addEventListener('open-mailbox',hide);stage.addEventListener('layered-edit-mode',hide);let pendingMove=null,moveFrame=0;
function queueMove(e){
 pendingMove=e;
 if(!moveFrame)moveFrame=requestAnimationFrame(()=>{
  moveFrame=0;const event=pendingMove;pendingMove=null;
  if(event)move(event);
 });
}
function cancelMove(){cancelAnimationFrame(moveFrame);moveFrame=0;pendingMove=null}
document.documentElement.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'&&!stage.hasAttribute('data-daily-dive-open')){cancelMove();hide()}});
window.addEventListener('blur',cancelMove);
window.addEventListener('pointercancel',cancelMove);
window.addEventListener('pointermove',event=>{if(!stage.hasAttribute('data-daily-dive-open'))queueMove(event)},{passive:true});stage.addEventListener('pointerdown',e=>{
 cancelMove();move(e);
 if(cursor.hidden||!animate()||e.button!==0)return;
 if(!seat?.sofa)cursor.dataset.cheer='true';
});
cursor.addEventListener('animationend',e=>{if(e.animationName==='hatHop')delete cursor.dataset.cheer});window.addEventListener('blur',hide);window.addEventListener('pointercancel',hide);document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});toggle.addEventListener('input',hide);motion.addEventListener('input',()=>{particles=[];carry=0;lastKind=null;cursor.dataset.animate=String(animate());resetWheel();requestFrame()});reduce.addEventListener('change',()=>{particles=[];cursor.dataset.animate=String(animate());requestFrame()});$('layered-house-select').addEventListener('change',hide);cursor.addEventListener('animationend',e=>{if(e.animationName==='cartoonWheelLand'||e.animationName==='cartoonWheelLaunch')delete cursor.dataset.driveAnim});
})();
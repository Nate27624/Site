(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),toggle=$('layered-player-toggle'),motion=$('layered-motion-toggle'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const W=1344,H=756;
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
 ['blossom-tree',96],['tree-roots',94],['pond-lamp',96],
 ['workstation desk-monitors desk-keys desk-keyboard-left desk-mug desk-succulent',
  [[0,88],[15,99],[45,70],[85,99],[100,86]]],
 ['desk-chair',96],['portrait',98],
 ['crystal-cabinet cabinet-globe cabinet-drawer-0 cabinet-drawer-1',96],
 ['lectern open-journal',94],['brass-scope',96],
 ['garden-table tea-light',95],['reading-chair',95],
 ['lab-bench lab-drawers lab-puppy lab-tools',[[0,74],[58,99],[100,78]]],
 ['server-rack',98],['lab-vials',96],['lab-core',97],['lab-bin',98],
 ['mailbox mail-post mail-door mail-letter mail-flag mail-garden',94],
 ...['lounge-palm','study-palm','potted-plant','balcony-palm','terrace-fern','lab-planter']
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
 const extra=Object.entries(stage.terraceSpans||{}).map(([id,{box,paths}])=>({id,box,paths}));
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
  const p=localShadow(sample,box,deg),z=layerDepth(id);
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
// The breeze swaps the image URL at 20 fps. During a swap Chrome can
// display the previous image but draw an empty one into a canvas. Sample
// the most recently loaded frame until its replacement is ready.
const blossoms=$('layered-blossom-tree');
const canopy=document.createElement('canvas');
canopy.width=0;
function cacheCanopy(){
 if(!blossoms.complete||!blossoms.naturalWidth)return;
 if(canopy.width!==blossoms.naturalWidth||canopy.height!==blossoms.naturalHeight){
  canopy.width=blossoms.naturalWidth;canopy.height=blossoms.naturalHeight;
 }
 const ctx=canopy.getContext('2d');
 ctx.globalCompositeOperation='copy';
 ctx.drawImage(blossoms,0,0);
}
blossoms.addEventListener('load',cacheCanopy);
cacheCanopy();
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
function applyDepth(){
 const {width:w,height:h}=stencil;
 const pixels=ink.getImageData(0,0,w,h).data,lines=['','','',''];
 let covered=0;
 for(let j=0;j<h;j++){
  let start=0,level=0;
  for(let i=0;i<=w;i++){
   const alpha=i<w?pixels[(j*w+i)*4+3]:0;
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
function drawObjectDepth(){
 if(!last||cursor.hidden||!maskSupported){clearDepth();return}
 const {x,y}=last,rect=stage.getBoundingClientRect(),s=rect.width/W;
 if(!s){clearDepth();return}
 const left=x*s-23,top=y*s-44;
 let painted=false;
 liveDepth=false;
 function paint(el,box,gap){
  if(!el||el.hidden||!box||gap<=0)return;
  const [bx,by,w,h]=box;
  if(bx*s>=left+48||by*s>=top+56||(bx+w)*s<=left||(by+h)*s<=top)return;
  if(el===blossoms&&canopy.width)el=canopy;
  else if(el instanceof HTMLImageElement){
   if(!el.naturalWidth)return;
  }else if(el instanceof HTMLCanvasElement)liveDepth=true;
  else return;
  if(!painted){
   ink.resetTransform();ink.clearRect(0,0,96,112);
   ink.setTransform(2*s,0,0,2*s,-2*left,-2*top);
   painted=true;
  }
  ink.globalAlpha=Math.min(1,gap*s/8);
  ink.drawImage(el,bx,by,w,h);
 }
 for(const {ids,front} of depthGroups){
  const base=shadowLayout[ids[0]];
  if(!base)continue;
  const gap=frontGap(base,front,x,y);
  if(gap<=0)continue;
  for(const id of ids)paint($('layered-'+id),shadowLayout[id],gap);
 }
 // The island and stools live inside the independently scaled bistro.
 if(x<385+24/s&&x>140-24/s&&y>185&&y<380){
  const parts=stage.querySelectorAll('#arched-kitchen [data-kitchen-part]');
  for(const el of parts){
   const id=el.dataset.kitchenPart,stool=id.startsWith('cherry-stool-');
   if(!stool&&!['walnut-island','fruit-bowl','cookie-tray','pastry-chef','tangerine'].includes(id))continue;
   const r=el.getBoundingClientRect();
   if(!r.width)continue;
   const box=[(r.left-rect.left)/s,(r.top-rect.top)/s,r.width/s,r.height/s];
   const gap=stool?frontGap(box,92,x,y):frontGap([159,275,210,96],[[0,76],[29,98],[100,64]],x,y);
   paint(el,box,gap);
  }
 }
 if(painted)applyDepth();else clearDepth();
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
function drawRailWindow(){
 railWindow.hidden=true;
 if(!last||cursor.hidden)return;
 const {x,y}=last,s=stage.getBoundingClientRect().width/W;
 const left=x*s-20,top=y*s-54;
 fg.setTransform(1,0,0,1,0,0);fg.clearRect(0,0,96,136);
 const foreground=[];
 for(const r of activeRails){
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

function drawExhaustCel(g,cel,x,y,scale,alpha){
 g.globalAlpha=alpha;const left=Math.round(x-cel[0].length*scale/2),top=Math.round(y-cel.length*scale);
 for(let j=0;j<cel.length;j++)for(let i=0;i<cel[j].length;i++){const color=exhaustPalette[cel[j][i]];if(!color)continue;g.fillStyle=color;g.fillRect(left+i*scale,top+j*scale,scale,scale);}
}

function enabled(){return !stage.classList.contains('layout-editing')&&toggle.checked&&stage.dataset.foundation==='raw'&&!$('layered-house').hidden}
function animate(){return motion.checked&&!reduce.matches}
function trace(p){g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);g.closePath()}
function drawFrame(now){
 raf=null;
 if(turnTime!==null&&last&&!cursor.hidden){
  stepTurn(performance.now());
  const rect=stage.getBoundingClientRect();
  if(rect.width&&rect.height)Object.assign(last,placePlayer(last.cx-rect.left,last.cy-rect.top,rect));
  if(turnTime!==null)requestFrame();
 }
 drawObjectDepth();drawRailWindow();g.clearRect(0,0,W,H);if(!enabled()||cursor.hidden){canvas.hidden=true;return}canvas.hidden=false;g.save();g.beginPath();for(const [,p] of surfaces)trace(p);g.clip();if(shadow){const width=17*(1+shadow.dist/180);g.save();g.translate(shadow.x,shadow.y);g.scale(1,.40);const grad=g.createRadialGradient(0,0,0,0,0,width);grad.addColorStop(0,'rgba(30,25,35,'+Math.max(.25,.7-shadow.dist/190)*(shadow.edge??1)+')');grad.addColorStop(.65,'rgba(35,29,39,.22)');grad.addColorStop(1,'rgba(35,29,39,0)');g.fillStyle=grad;g.fillRect(-width,-width,width*2,width*2);g.restore()}
// A pointer event can arrive after the frame timestamp but before its callback.
particles=particles.filter(p=>now-p.born<p.life);
for(const p of particles){
 const elapsed=Math.max(0,now-p.born),age=elapsed/p.life,frames=exhaustCels[p.kind];
 const frame=p.kind==='smoke'?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor(elapsed/58)+p.seed)%frames.length;
 drawExhaustCel(g,frames[frame],p.x,p.y-(p.kind==='smoke'?8*age:0),p.kind==='smoke'?(age>.65?2:1):p.scale,p.kind==='smoke'?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32))}
g.restore();g.globalAlpha=1;canvas.dataset.fire=String(particles.filter(p=>p.kind==='flame').length);canvas.dataset.smoke=String(particles.filter(p=>p.kind==='smoke').length);if(particles.length||((!railWindow.hidden||liveDepth)&&animate()))requestFrame()}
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
function hide(){seat=null;delete cursor.dataset.seat;cursor.getAnimations().forEach(a=>a.cancel());turnTime=null;target=heading;stage.classList.remove('behind-chart');travelX=travelY=0;delete cursor.dataset.cheer;railWindow.hidden=true;clearObjectShadows();delete cursor.dataset.stairDirection;delete cursor.dataset.stairCorner;clearDepth();cursor.hidden=true;stage.classList.remove('player-active');shadow=null;last=null;particles=[];carry=0;lastKind=null;if(raf!==null)cancelAnimationFrame(raf);raf=null;if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=null;g.clearRect(0,0,W,H);canvas.hidden=true;canvas.dataset.fire=canvas.dataset.smoke='0'}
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
cursor.hidden=false;stage.classList.add('player-active');cursor.style.left=left+'px';cursor.style.top=top+'px';cursor.dataset.animate=String(animate());cursor.dataset.drive=roll?'roll':'flight';cursor.dataset.flight=roll?'ground':'hover';cursor.dataset.groundSupport=id||'none';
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
let seat=null;
stage.addEventListener('sit',({detail})=>{
 hide();seat=detail;cursor.hidden=false;stage.classList.add('player-active');
 cursor.dataset.seat='seated';cursor.dataset.drive='rest';cursor.dataset.animate=String(animate());
 heading=target=seat.dir;applyPlayerFacing(heading);resetWheel();
 cursor.style.left='calc('+seat.x/W*100+'% - 15px)';cursor.style.top='calc('+seat.y/H*100+'% - 28px)';
 if(animate())cursor.animate([{translate:'0 -9px'},{translate:'0 2px',offset:.7},{translate:'0 0'}],{duration:310,easing:'ease-out'});
});

const seats=[
  [[324,346,660,437],[[368,413],[418,404],[493,389],[552,385],[616,408]],-.95],
  [[961,381,1023,457],[[991,427]],-2],
  [[1107,184,1172,248],[[1137,224]],-2.3]
 ];
function focusTarget(label,[l,t,r,b],activate){
 const el=document.createElement('button');el.type='button';el.setAttribute('aria-label',label);
 el.style.cssText='position:absolute;pointer-events:none;z-index:2000;background:transparent;border:0;padding:0';
 Object.assign(el.style,{left:l/W*100+'%',top:t/H*100+'%',width:(r-l)/W*100+'%',height:(b-t)/H*100+'%'});
 el.addEventListener('click',e=>{e.stopPropagation();activate()});stage.append(el)
}
for(const [i,[area,spots,dir]] of seats.entries()){
 const [x,y]=spots[0];
 focusTarget(['Sit on sofa','Sit in desk chair','Sit in greenhouse'][i],area,()=>stage.dispatchEvent(new CustomEvent('sit',{detail:{x,y,area,dir}})))
}
focusTarget('Open mailbox',[701,646,766,735],()=>stage.dispatchEvent(new Event('open-mailbox')));
stage.addEventListener('click',e=>{
 const rect=stage.getBoundingClientRect(),x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;
 for(const [area,spots,dir] of seats){
  if(x<area[0]||x>area[2]||y<area[1]||y>area[3])continue;
  if((x>426&&x<490&&y>362&&y<398)||(x>422&&x<585&&y>405)||(x>570&&y>428))return;
  const [sx,sy]=spots.reduce((a,b)=>Math.abs(x-a[0])<Math.abs(x-b[0])?a:b);
  stage.dispatchEvent(new CustomEvent('sit',{detail:{x:sx,y:sy,area,dir}}));break
 }
});
function move(e){if(!enabled()||e.pointerType==='touch'){hide();return}const rect=stage.getBoundingClientRect();if(!rect.width||!rect.height)return;const u=e.clientX-rect.left,v=e.clientY-rect.top;
if(u<0||v<0||u>rect.width||v>rect.height){hide();return}
if(seat){const [l,t,r,b]=seat.area,x=u*W/rect.width,y=v*H/rect.height;if(x>=l-5&&x<=r+5&&y>=t-5&&y<=b+5)return;hide()}
const now=performance.now();
if(last&&e.type==='pointermove'){
 steer(e.clientX-last.cx,e.clientY-last.cy,now);
 if(turnTime!==null)stepTurn(now);
}
const {x,y,id}=placePlayer(u,v,rect),roll=!!id;
if(last){const dx=e.clientX-last.cx,dy=e.clientY-last.cy,dt=Math.max(8,now-last.t),speed=Math.hypot(dx,dy)/dt;if(roll&&last.id&&animate()){angle=wheelTravelAngle(angle,dx,dy);const pose=cartoonWheelPose(angle),energy=Math.min(1,.35+speed*.8);cursor.dataset.wheelFrame=String(pose.frame);for(const [k,v] of Object.entries({'--wheel-pose':pose.rotation+'deg','--tread-y':pose.tread+'px','--tire-wide':1+(pose.wide-1)*energy,'--tire-tall':1+(pose.tall-1)*energy,'--wheel-suspension':pose.bounce*energy+'px','--body-wide':1+(pose.wide-1)*energy*.22,'--body-tall':1+(pose.tall-1)*energy*.22}))cursor.style.setProperty(k,String(v));emit(last,{x,y,id},speed,now)}}
last={x,y,id,cx:e.clientX,cy:e.clientY,t:now};if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=setTimeout(()=>{travelX=travelY=0;resetWheel();cursor.style.removeProperty("--look-x");cursor.style.removeProperty("--look-y")},140);requestFrame()}
stage.addEventListener('open-mailbox',hide);stage.addEventListener('layered-edit-mode',hide);stage.addEventListener('pointermove',move);stage.addEventListener('pointerdown',e=>{
 move(e);
 if(cursor.hidden||!animate()||e.button!==0)return;
 cursor.dataset.cheer='true';
});
cursor.addEventListener('animationend',e=>{if(e.animationName==='hatHop')delete cursor.dataset.cheer});stage.addEventListener('pointerleave',hide);window.addEventListener('blur',hide);window.addEventListener('pointercancel',hide);document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});toggle.addEventListener('input',hide);motion.addEventListener('input',()=>{particles=[];carry=0;lastKind=null;cursor.dataset.animate=String(animate());resetWheel();requestFrame()});reduce.addEventListener('change',()=>{particles=[];cursor.dataset.animate=String(animate());requestFrame()});$('layered-house-select').addEventListener('change',hide);cursor.addEventListener('animationend',e=>{if(e.animationName==='cartoonWheelLand'||e.animationName==='cartoonWheelLaunch')delete cursor.dataset.driveAnim});
})();
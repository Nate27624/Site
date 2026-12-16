(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),toggle=$('layered-player-toggle'),motion=$('layered-motion-toggle'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const W=1344,H=756;
// Manually registered polygons on the approved raw house, in native image coordinates.
// Narrow stair and roof surfaces have separate receiver IDs to prevent trails bridging tiers.
const surfaces=[
 ['roof',[[977,253],[1083,223],[1298,248],[1180,292]]],
 ['upper',[[80,374],[152,333],[348,303],[418,306],[508,289],[530,278],[705,247],[817,255],[824,426],[925,401],[1007,433],[1190,480],[1298,446],[1313,448],[1058,555],[789,505],[696,487],[650,512],[484,480],[328,433],[330,377],[225,359],[158,378],[80,357]]],
 ['lounge',[[47,513],[162,495],[229,475],[324,446],[475,389],[673,441],[760,492],[645,520],[604,568],[426,630],[298,637],[197,606],[24,525]]],
 ['main-stairs',[[675,505],[764,518],[669,659],[578,641]]],
 ['landing',[[511,657],[578,637],[669,660],[697,682],[647,706],[505,673]]],
 ['basement',[[700,677],[782,624],[855,603],[974,640],[1059,685],[989,728],[904,711],[841,751],[765,733],[648,713]]]
];
const baseFootprints=[
 ...($('layered-kitchen')?[['kitchen',[[48,316],[169,292],[239,292],[326,317],[333,378],[198,421],[50,383]],421,4]]:[]),
 ['sofa',[[290,436],[310,416],[462,393],[628,417],[627,450],[582,465],[503,439],[469,437],[354,485],[291,463]],485,5],
 ['coffee-table',[[420,477],[517,477],[539,498],[501,513],[420,497]],511,6],
 ['workstation',[[860,441],[995,393],[1138,441],[1091,461],[1061,448],[1061,428],[997,407],[938,428],[938,448],[905,461]],461,5],
 ['desk-chair',[[976,445],[1007,445],[1017,460],[1003,467],[979,463],[971,454]],467,7],
 ['potted-plant',[[1163,415],[1170,411],[1179,411],[1186,416],[1185,421],[1174,424],[1164,421]],424,7],
 ['blossom-tree',[[99,496],[139,475],[185,481],[197,489],[172,503],[133,510],[105,506]],510,7],
 ['koi-pond',[[56,576],[172,520],[309,584],[305,598],[226,613],[151,611],[59,587]],613,8]
];
let footprints=baseFootprints;
const layoutBases={...($('layered-kitchen')?{kitchen:[27,0,523,424]}:{}),"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"workstation":[857,341,284,121],"desk-monitors":[919,332,150,56],"desk-chair":[969,400,49,67],"potted-plant":[1145,362,55,62],"blossom-tree":[42,335,190,176],"koi-pond":[55,520,255,178],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]};
// Traced contact paths follow the feet of the posts, not the full rail bounding boxes.
const railPaths=[
 {id:'stair-rail-left',z:9,paths:[[[667,516],[585,630],[508,668],[635,707]]]},
 {id:'stair-rail-right',z:10,paths:[[[797,517],[773,512],[668,648],[698,678]]]},
 // Replacement fence: trace the two stone-base branches; the pots are behind the rail.
 {id:'terrace-fence',z:8,paths:[[[537,316],[681,261],[833,327]]]}
];
let shadowLayout=layoutBases;
function railSegments(layout){
 const extra=Object.entries(stage.terraceSpans||{}).map(([id,{box,points}])=>({id,box,paths:[points]}));
 return [...railPaths,...extra].map(({id,z,paths,box})=>{
  const b=box||layoutBases[id],q=layout[id]||b,sx=q[2]/b[2],sy=q[3]/b[3],cx=q[0]+q[2]/2,cy=q[1]+q[3]/2,a=(layout.rotations?.[id]||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const project=([x,y])=>{const u=q[0]+(x-b[0])*sx-cx,v=q[1]+(y-b[1])*sy-cy;return [cx+c*u-s*v,cy+s*u+c*v]};
  return {id,z,width:Math.max(3,6*Math.min(sx,sy)),height:Math.max(15,46*sy),segments:paths.flatMap(path=>{const p=path.map(project);return p.slice(1).map((v,i)=>[p[i],v])})}
 })
}
let activeRails=railSegments(layoutBases);
function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/d)):0;return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)}
function railContact(x,y,rail){return rail.segments.some(([a,b])=>segmentDistance(x,y,a,b)<=rail.width)}
function behindRail(x,y,rail){
 // Each post-to-post segment has its own local depth threshold, so the
 // landing rail does not incorrectly occlude the upper stair flight.
 return rail.segments.some(([a,b])=>{
  if(x<Math.min(a[0],b[0])-rail.width||x>Math.max(a[0],b[0])+rail.width)return false;
  const dx=b[0]-a[0],t=Math.abs(dx)<.001?.5:Math.max(0,Math.min(1,(x-a[0])/dx)),edge=a[1]+(b[1]-a[1])*t;
  return y<edge&&y>edge-rail.height;
 })
}
// Direction-dependent upper near-rail terminal, adapted from the legacy stair
// renderer. Oblique coordinates separate along-flight movement from lateral
// movement, so crossing the stair sideways does not reverse the depth decision.
function stairPosition(x,y){
 const dx=-96,dy=138.5,ax=89,ay=13,px=x-719.5,py=y-511.5,d=dy*ax-dx*ay;
 return {t:(ax*py-ay*px)/d,side:(dy*px-dx*py)/d};
}
const emptyStairTravel=()=>({point:null,direction:null});
function advanceStairTravel(state,x,y){
 const p=stairPosition(x,y),local=p.t>=-.28&&p.t<=1.25&&Math.abs(p.side)<=1.05;
 if(!local)return emptyStairTravel();
 if(!state.point)return {point:p,direction:null};
 const dt=p.t-state.point.t,ds=p.side-state.point.side;
 const along=dt*Math.hypot(96,138.5),across=ds*Math.hypot(89,13);
 // Accumulate tiny moves against the last meaningful anchor; retain direction
 // during pauses and lateral motion. Reset on a teleport across the scene.
 if(Math.hypot(along,across)>185)return {point:p,direction:null};
 if(Math.hypot(along,across)<4)return state;
 const direction=Math.abs(along)>=4&&Math.abs(along)>Math.abs(across)*.75?(dt>0?'down':'up'):state.direction;
 return {point:p,direction};
}
let stairTravel=emptyStairTravel();
// The left sprite contains both the rear stair/landing rail and the front
// landing rail. A single z-index cannot represent a player between them.
// In this finite landing pocket render only the forward portion above the actor.
function landingRailPocket(x,y,layout){
 const b=layoutBases['stair-rail-left'],q=layout['stair-rail-left']||b;
 const a=-(layout.rotations?.['stair-rail-left']||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=x-q[0]-q[2]/2,dy=y-q[1]-q[3]/2;
 const u=b[0]+((c*dx-s*dy)/q[2]+.5)*b[2],v=b[1]+((s*dx+c*dy)/q[3]+.5)*b[3];
 if(u<510||u>638)return false;
 const rear=u<=585?668+(630-668)*(u-508)/77:630+(516-630)*(u-585)/82;
 const front=668+(707-668)*(u-508)/127;
 return v>rear-2&&v<front+2;
}
function stairCornerMode(x,y,direction,layout){
 // Map edited rail placement back to the native artwork coordinates.
 const b=layoutBases['stair-rail-right'],q=layout['stair-rail-right']||b;
 const a=-(layout.rotations?.['stair-rail-right']||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=x-q[0]-q[2]/2,dy=y-q[1]-q[3]/2;
 const nativeX=b[0]+((c*dx-s*dy)/q[2]+.5)*b[2],nativeY=b[1]+((s*dx+c*dy)/q[3]+.5)*b[3];
 const {t,side}=stairPosition(nativeX,nativeY);
 // At the lower right junction the actor's body extends left of the
 // post. Its contact can be on the stair side even outside the old
 // segment's horizontal bounds. Never let that post fall behind it.
 if(t>=.74&&t<=1.015&&side>=.08&&side<.38)return 'behind';
 // At the actual junction/seam, resolve the ambiguous depth by approach.
 // Without travel history choose the safe foreground rail.
 if(t>=.80&&t<=1.065&&side>=.38&&side<=.82)return direction==='up'?'front':'behind';
 // Once on the landing beyond the lower end plane, no forced occlusion.
 if(t>=1.09&&side>=.08&&side<=.82)return 'front';
 // Preserve the previous direction-dependent upper corner.
 if(direction&&t>=-.18&&t<=.22&&side>=.28&&side<=.94)return direction==='up'?'front':'behind';
 return null;
}
stage.addEventListener('layered-layout-change',e=>{const boxes=e.detail;shadowLayout=boxes;activeRails=railSegments(boxes);stairTravel=emptyStairTravel();footprints=baseFootprints.map(([id,p,front,z])=>{const b=layoutBases[id],q=boxes[id];if(!b||!q)return [id,p,front,z];const sx=q[2]/b[2],sy=q[3]/b[3],cx=q[0]+q[2]/2,cy=q[1]+q[3]/2,a=(boxes.rotations?.[id]||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);const points=p.map(([x,y])=>{const dx=q[0]+(x-b[0])*sx-cx,dy=q[1]+(y-b[1])*sy-cy;return [cx+c*dx-s*dy,cy+s*dx+c*dy]});const delta=(front-Math.max(...p.map(v=>v[1])))*sy;return [id,points,Math.max(...points.map(v=>v[1]))+delta,z]})});
function inside(x,y,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes}return yes}
function surface(x,y){for(const [id,p] of surfaces)if(inside(x,y,p))return id;return null}
function layerDepth(id){const el=$('layered-'+id);return el?Number(el.style.zIndex||getComputedStyle(el).zIndex)||0:0}
function actorFront(){return Math.max(12,...Object.keys(layoutBases).map(layerDepth),...activeRails.map(r=>layerDepth(r.id)),layerDepth('house'),layerDepth('greenhouse'),layerDepth('player-fx'),layerDepth('rails'),layerDepth('dome'))+2}
function physicalLayer(id){return !$('layered-'+id).hidden&&layerDepth(id)>layerDepth('house')}
function intersectingObjects(x,y){return [...footprints.filter(([id,p])=>physicalLayer(id)&&inside(x,y,p)).map(([id])=>id),...activeRails.filter(r=>physicalLayer(r.id)&&railContact(x,y,r)).map(r=>r.id)]}
function blocked(x,y){return intersectingObjects(x,y).length>0}
function receiver(x,y){return blocked(x,y)?null:surface(x,y)}
function projection(x,y){const direct=receiver(x,y);if(direct)return {x,y,id:direct,dist:0};for(let dy=3;dy<=112;dy+=3){const id=receiver(x,y+dy);if(id)return {x,y:y+dy,id,dist:dy}}return null}
const cursor=document.createElement('span');cursor.id='layered-player';cursor.hidden=true;cursor.setAttribute('aria-hidden','true');cursor.dataset.drive='flight';cursor.innerHTML='<span class="bot-trail"></span><span class="bot-wheel bot-wheel-left"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-wheel bot-wheel-right"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-shell"></span><span class="bot-face"><i></i><i></i></span><span class="bot-thruster"></span><span class="bot-hat"><span class="bot-hat-pin"></span></span><span class="bot-back"></span>';
// Each receiving layer is composited immediately after its matching sprite, at the
// same z-index. Its mask is the exact sprite alpha, not the bounding rectangle.
// The rug is already a floor receiver, so do not darken it a second time.
const objectShadowToggle=$('layered-object-shadow-toggle');
const maskSupported=CSS.supports('mask-image','url("x")')||CSS.supports('-webkit-mask-image','url("x")');
const objectShadows=Object.keys(layoutBases).filter(id=>id!=='rocket').map(id=>{
 const im=$('layered-'+id),el=document.createElement('span');
 el.className='layered-object-shadow';el.dataset.receiver=id;el.hidden=true;
 el.setAttribute('aria-hidden','true');im.after(el);
 return {id,im,el,z:getComputedStyle(im).zIndex,src:null,geometry:null};
});
// Reuse the original artwork, clipped into complementary masks at the
// shared purple post and the diagonal handrail. The editor still owns ONE
// left-rail object; this visual split follows its position, scale and angle.
const landingBase=$('layered-stair-rail-left');
const landingShadow=objectShadows.find(o=>o.id==='stair-rail-left').el;
const landingFront=document.createElement('img'),landingFrontShadow=document.createElement('span');
landingFront.id='layered-landing-foreground';landingFront.alt='';landingFront.setAttribute('aria-hidden','true');landingFront.hidden=true;
landingFrontShadow.className='layered-object-shadow';landingFrontShadow.dataset.receiver='landing-foreground';landingFrontShadow.setAttribute('aria-hidden','true');landingFrontShadow.hidden=true;
stage.append(landingFront,landingFrontShadow);
// Trace the actual front handrail on the 190 x 236 source. Keep the
// shared purple post whole. The exposed rear base between the first
// two foreground balusters is a separate rear island.
const landingSeam=[[0,149],[18,149],[21,152],[21,159],[17,162],[21,162],[29,164],[40,167],[43,166],[51,168],[56,172],[69,175],[76,171],[190,171]];
const landingRearIsland=[[30,173],[34,174],[40,176],[44,177],[44,182],[31,185],[30,184]];
const landingFrontOutline=[...landingSeam,[190,236],[0,236]];
const landingRearOutline=[[0,0],[190,0],...landingSeam.slice().reverse()];
function clipPolygon(outline,island){
 const points=[...outline,outline[0],...island,island[0],outline[0]];
 return 'polygon(evenodd,'+points.map(([x,y])=>x/190*100+'% '+y/236*100+'%').join(',')+')';
}
const landingRearClip=clipPolygon(landingRearOutline,landingRearIsland);
const landingFrontClip=clipPolygon(landingFrontOutline,landingRearIsland);
let landingForegroundActive=false;
function syncLandingForeground(on){
 on=!!on&&!landingBase.hidden&&enabled()&&!cursor.hidden&&!!landingBase.getAttribute('src');
 if(!on){
  if(landingForegroundActive){landingBase.style.clipPath='';landingShadow.style.clipPath='';landingFront.hidden=true;landingFrontShadow.hidden=true;delete cursor.dataset.landingDepth}
  landingForegroundActive=false;return;
 }
 landingForegroundActive=true;cursor.dataset.landingDepth='split';
 const src=landingBase.getAttribute('src');if(landingFront.getAttribute('src')!==src)landingFront.src=src;
 const [x,y,w,h]=shadowLayout['stair-rail-left']||layoutBases['stair-rail-left'],deg=shadowLayout.rotations?.['stair-rail-left']||0;
 Object.assign(landingFront.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',objectFit:'fill',transform:'rotate('+deg+'deg)',transformOrigin:'50% 50%',zIndex:String(Math.max(layerDepth('stair-rail-left')+1,Number(cursor.style.zIndex)+1)),clipPath:landingFrontClip});
 landingBase.style.clipPath=landingRearClip;landingShadow.style.clipPath=landingRearClip;landingFront.hidden=false;
 if(landingShadow.hidden){landingFrontShadow.hidden=true}else{
  landingFrontShadow.style.cssText=landingShadow.style.cssText;
  landingFrontShadow.style.zIndex=landingFront.style.zIndex;landingFrontShadow.style.clipPath=landingFrontClip;landingFrontShadow.hidden=false;
 }
}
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
  if(!p||openSky||(id==='rug'&&z<layerDepth('player-fx'))||im.hidden||!src||!im.complete||!im.naturalWidth){el.hidden=true;continue}
  const key=box.join(',')+':'+deg+':'+z;
  if(o.geometry!==key){const [bx,by,bw,bh]=box;Object.assign(el.style,{left:bx/W*100+'%',top:by/H*100+'%',width:bw/W*100+'%',height:bh/H*100+'%',transform:'rotate('+deg+'deg)',zIndex:String(z)});o.geometry=key}
  if(o.src!==src){const url='url("'+src+'")';el.style.maskImage=url;el.style.webkitMaskImage=url;o.src=src}
  el.style.backgroundImage='radial-gradient(ellipse '+p.rx+'% '+p.ry+'% at '+p.u+'% '+p.v+'%, rgba(25,20,34,'+sample.alpha+') 0%, rgba(32,25,39,'+(sample.alpha*.45)+') 55%, rgba(32,25,39,0) 100%)';
  el.hidden=false;active.push(id);
 }
 stage.dataset.shadowReceivers=active.join(' ');
}
function refreshObjectShadows(){if(last&&!cursor.hidden)updateObjectShadows(last.x,last.y,!!receiver(last.x,last.y),blocked(last.x,last.y));else clearObjectShadows();syncLandingForeground(landingForegroundActive)}
objectShadowToggle.addEventListener('input',refreshObjectShadows);
const shadowObserver=new MutationObserver(refreshObjectShadows);
for(const {im} of objectShadows){shadowObserver.observe(im,{attributes:true,attributeFilter:['hidden','src']});im.addEventListener('load',refreshObjectShadows)}
const canvas=document.createElement('canvas');canvas.id='layered-player-fx';canvas.width=W;canvas.height=H;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');stage.append(canvas,cursor);const g=canvas.getContext('2d');
let facingDir='s',last=null,shadow=null,particles=[],raf=null,angle=0,carry=0,lastKind=null,idleTimer=null,serial=0;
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
const playerDirections=["e","se","s","sw","w","nw","n","ne"];
const playerPoses={
 e: {heading:0,   axleX:0,  axleY:-6, faceX:8, faceWidth:.33,faceVisible:1,backVisible:0,backX:0,hatX:3,hatAngle:-3,hatPinX:4,jetX:-2,shellShade:-3,wheelPerspective:1,   wheelSlant:0, hub:1,   tread:0,   leftNear:false},
 se:{heading:45,  axleX:10, axleY:-3, faceX:5, faceWidth:.72,faceVisible:1,backVisible:0,backX:0,hatX:2,hatAngle:-5,hatPinX:2,jetX:-1,shellShade:-2,wheelPerspective:.73, wheelSlant:8, hub:.8,  tread:.35,leftNear:false},
 s: {heading:90,  axleX:11, axleY:0,  faceX:0, faceWidth:1,  faceVisible:1,backVisible:0,backX:0,hatX:0,hatAngle:-9,hatPinX:0,jetX:0, shellShade:0, wheelPerspective:.52, wheelSlant:0, hub:0,   tread:1,   leftNear:null},
 sw:{heading:135, axleX:10, axleY:3,  faceX:-5,faceWidth:.72,faceVisible:1,backVisible:0,backX:0,hatX:-2,hatAngle:-13,hatPinX:-2,jetX:1,shellShade:2,wheelPerspective:.73,wheelSlant:-8,hub:.8,tread:.35,leftNear:true},
 w: {heading:180, axleX:0,  axleY:6,  faceX:-8,faceWidth:.33,faceVisible:1,backVisible:0,backX:0,hatX:-3,hatAngle:-15,hatPinX:-4,jetX:2,shellShade:3,wheelPerspective:1,  wheelSlant:0,hub:1,tread:0,leftNear:true},
 nw:{heading:-135,axleX:-10,axleY:3,  faceX:0, faceWidth:.72,faceVisible:0,backVisible:1,backX:-5,hatX:-2,hatAngle:-13,hatPinX:0,jetX:1,shellShade:2,wheelPerspective:.73,wheelSlant:8,hub:.8,tread:.35,leftNear:true},
 n: {heading:-90, axleX:-11,axleY:0,  faceX:0, faceWidth:1,  faceVisible:0,backVisible:1,backX:0,hatX:0,hatAngle:-9,hatPinX:0,jetX:0,shellShade:0,wheelPerspective:.52,wheelSlant:0,hub:0,tread:1,leftNear:null},
 ne:{heading:-45, axleX:-10,axleY:-3, faceX:0, faceWidth:.72,faceVisible:0,backVisible:1,backX:5,hatX:2,hatAngle:-5,hatPinX:0,jetX:-1,shellShade:-2,wheelPerspective:.73,wheelSlant:-8,hub:.8,tread:.35,leftNear:false}
};
function playerDirection(dx,dy,previous="s"){
 if(Math.hypot(dx,dy)<1.5)return previous;
 const a=Math.atan2(dy,dx),step=Math.PI/4;
 const prev=playerPoses[previous];
 if(prev){
  const d=a-prev.heading*Math.PI/180;
  if(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<=step/2+Math.PI/36)return previous;
 }
 return playerDirections[(Math.round(a/step)+8)%8];
}

function applyPlayerFacing(dir){
 const f=playerPoses[dir];facingDir=dir;
 cursor.dataset.dir=dir;cursor.dataset.heading=String(f.heading);
 const props={"--axle-x":f.axleX+"px","--axle-y":f.axleY+"px","--face-x":f.faceX+"px","--face-width":f.faceWidth,"--face-visible":f.faceVisible,"--back-visible":f.backVisible,"--back-x":f.backX+"px","--hat-x":f.hatX+"px","--hat-angle":f.hatAngle+"deg","--hat-pin-x":f.hatPinX+"px","--jet-x":f.jetX+"px","--shell-shade":f.shellShade+"px","--wheel-perspective":f.wheelPerspective,"--wheel-slant":f.wheelSlant+"deg","--hub-visible":f.hub,"--tread-visible":f.tread,"--left-wheel-z":f.leftNear===false?0:2,"--right-wheel-z":f.leftNear===true?0:2,"--left-wheel-scale":f.leftNear===false?.84:1,"--right-wheel-scale":f.leftNear===true?.84:1};
 for(const [key,value] of Object.entries(props))cursor.style.setProperty(key,String(value));
}
applyPlayerFacing("s");

function drawExhaustCel(g,cel,x,y,scale,alpha){
 g.globalAlpha=alpha;const left=Math.round(x-cel[0].length*scale/2),top=Math.round(y-cel.length*scale);
 for(let j=0;j<cel.length;j++)for(let i=0;i<cel[j].length;i++){const color=exhaustPalette[cel[j][i]];if(!color)continue;g.fillStyle=color;g.fillRect(left+i*scale,top+j*scale,scale,scale);}
}

function enabled(){return !stage.classList.contains('layout-editing')&&toggle.checked&&stage.dataset.foundation==='raw'&&!$('layered-house').hidden}
function animate(){return motion.checked&&!reduce.matches}
function trace(p){g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);g.closePath()}
function drawFrame(now){raf=null;g.clearRect(0,0,W,H);if(!enabled()||cursor.hidden){canvas.hidden=true;return}canvas.hidden=false;g.save();g.beginPath();for(const [,p] of surfaces)trace(p);g.clip();if(shadow){const width=17*(1+shadow.dist/180);g.save();g.translate(shadow.x,shadow.y);g.scale(1,.40);const grad=g.createRadialGradient(0,0,0,0,0,width);grad.addColorStop(0,'rgba(30,25,35,'+Math.max(.25,.7-shadow.dist/190)+')');grad.addColorStop(.65,'rgba(35,29,39,.22)');grad.addColorStop(1,'rgba(35,29,39,0)');g.fillStyle=grad;g.fillRect(-width,-width,width*2,width*2);g.restore()}
particles=particles.filter(p=>now-p.born<p.life);for(const p of particles){const age=Math.max(0,(now-p.born)/p.life),frames=exhaustCels[p.kind],frame=p.kind==='smoke'?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor((now-p.born)/58)+p.seed)%frames.length;drawExhaustCel(g,frames[frame],p.x,p.y-(p.kind==='smoke'?8*age:0),p.kind==='smoke'?(age>.65?2:1):p.scale,p.kind==='smoke'?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32))}
g.restore();g.globalAlpha=1;canvas.dataset.fire=String(particles.filter(p=>p.kind==='flame').length);canvas.dataset.smoke=String(particles.filter(p=>p.kind==='smoke').length);if(particles.length)requestFrame()}
function requestFrame(){if(raf===null)raf=requestAnimationFrame(drawFrame)}
function hide(){clearObjectShadows();syncLandingForeground(false);stairTravel=emptyStairTravel();delete cursor.dataset.stairDirection;delete cursor.dataset.stairCorner;delete cursor.dataset.objectOverlap;cursor.hidden=true;stage.classList.remove('player-active');shadow=null;last=null;particles=[];carry=0;lastKind=null;if(raf!==null)cancelAnimationFrame(raf);raf=null;if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=null;g.clearRect(0,0,W,H);canvas.hidden=true;canvas.dataset.fire=canvas.dataset.smoke='0'}
function resetWheel(){for(const k of ['--tire-wide','--tire-tall','--body-wide','--body-tall'])cursor.style.setProperty(k,'1');cursor.style.setProperty('--wheel-suspension','0px');cursor.dataset.dashing='false'}
function emit(from,to,speed,now){const fire=exhaustProfile(speed),smoke=smokeProfile(speed),kind=fire.fire?'flame':smoke.active?'smoke':null;if(!kind||!from||from.id!==to.id||Math.hypot(to.x-from.x,to.y-from.y)>180){carry=0;lastKind=null;return}if(kind!==lastKind)carry=0;lastKind=kind;const result=trailSamples(from,to,kind==='flame'?fire.spacing:smoke.spacing,carry,48);carry=result.carry;for(const p of result.points){if(receiver(p.x,p.y)!==to.id)continue;particles.push({x:p.x,y:p.y,kind,born:now,life:kind==='flame'?430+fire.fire*180:480+smoke.energy*180,scale:kind==='flame'?Math.round(fire.size):1,seed:serial++%12})}if(particles.length>120)particles.splice(0,particles.length-120)}
function move(e){if(!enabled()||e.pointerType==='touch'){hide();return}const rect=stage.getBoundingClientRect();if(!rect.width||!rect.height)return;const x=(e.clientX-rect.left)*W/rect.width,y=(e.clientY-rect.top)*H/rect.height;if(x<0||x>W||y<0||y>H){hide();return}const now=performance.now(),id=receiver(x,y),roll=!!id,prior=cursor.dataset.drive;
cursor.hidden=false;stage.classList.add('player-active');cursor.style.left=x/W*100+'%';cursor.style.top=y/H*100+'%';cursor.dataset.animate=String(animate());cursor.dataset.drive=roll?'roll':'flight';cursor.dataset.flight=roll?'ground':'hover';cursor.dataset.groundSupport=id||'none';
if(prior!==cursor.dataset.drive)cursor.dataset.driveAnim=roll?'land':'launch';
shadow=projection(x,y);cursor.dataset.shadowSurface=shadow?.id||'none';
// Track approach direction before sorting the rails.
stairTravel=advanceStairTravel(stairTravel,x,y);cursor.dataset.stairDirection=stairTravel.direction||'none';
const nearRail=activeRails.find(r=>r.id==='stair-rail-right'&&physicalLayer(r.id)),cornerMode=nearRail?stairCornerMode(x,y,stairTravel.direction,shadowLayout):null;
if(cornerMode)cursor.dataset.stairCorner=cornerMode;else delete cursor.dataset.stairCorner;
const landingSplit=physicalLayer('stair-rail-left')&&landingRailPocket(x,y,shadowLayout);
// Independent furniture layers can conceal the actor when its contact is behind them.
let depth=actorFront();for(const [name,p,front,z] of footprints){if(!physicalLayer(name))continue;const xs=p.map(q=>q[0]),min=Math.min(...xs),max=Math.max(...xs);if(x>=min-12&&x<=max+12&&y<front&&y>Math.min(...p.map(q=>q[1]))-100)depth=Math.min(depth,layerDepth(name)-1)}for(const r of activeRails){if(!physicalLayer(r.id))continue;if(r.id==='stair-rail-left'&&landingSplit)continue;if(r===nearRail&&cornerMode){if(cornerMode==='behind')depth=Math.min(depth,layerDepth(r.id)-1);continue}if(behindRail(x,y,r))depth=Math.min(depth,layerDepth(r.id)-1)}const overlap=intersectingObjects(x,y);if(overlap.length){cursor.dataset.objectOverlap=overlap.join(' ');depth=cornerMode==='behind'?Math.min(depth,layerDepth(nearRail.id)-1):actorFront();shadow=null;cursor.dataset.shadowSurface='none'}else delete cursor.dataset.objectOverlap;cursor.style.zIndex=String(Math.max(layerDepth('house')+1,depth));updateObjectShadows(x,y,roll,overlap.length>0);syncLandingForeground(landingSplit);
if(!roll||!animate()){particles=[];carry=0;lastKind=null;resetWheel()}
if(last){const dx=e.clientX-last.cx,dy=e.clientY-last.cy,dt=Math.max(8,now-last.t),speed=Math.hypot(dx,dy)/dt;applyPlayerFacing(playerDirection(dx,dy,facingDir));if(roll&&last.id&&animate()){angle=wheelTravelAngle(angle,dx,dy);const pose=cartoonWheelPose(angle),energy=Math.min(1,.35+speed*.8);cursor.dataset.wheelFrame=String(pose.frame);for(const [k,v] of Object.entries({'--wheel-pose':pose.rotation+'deg','--tread-y':pose.tread+'px','--tire-wide':1+(pose.wide-1)*energy,'--tire-tall':1+(pose.tall-1)*energy,'--wheel-suspension':pose.bounce*energy+'px','--body-wide':1+(pose.wide-1)*energy*.22,'--body-tall':1+(pose.tall-1)*energy*.22}))cursor.style.setProperty(k,String(v));emit(last,{x,y,id},speed,now)}}
last={x,y,id,cx:e.clientX,cy:e.clientY,t:now};if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=setTimeout(resetWheel,100);requestFrame()}
stage.addEventListener('layered-edit-mode',hide);stage.addEventListener('pointermove',move);stage.addEventListener('pointerdown',move);stage.addEventListener('pointerleave',hide);window.addEventListener('blur',hide);window.addEventListener('pointercancel',hide);document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});toggle.addEventListener('input',hide);motion.addEventListener('input',()=>{particles=[];carry=0;lastKind=null;cursor.dataset.animate=String(animate());resetWheel();requestFrame()});reduce.addEventListener('change',()=>{particles=[];cursor.dataset.animate=String(animate());requestFrame()});$('layered-house-select').addEventListener('change',hide);cursor.addEventListener('animationend',e=>{if(e.animationName==='cartoonWheelLand'||e.animationName==='cartoonWheelLaunch')delete cursor.dataset.driveAnim});
})();
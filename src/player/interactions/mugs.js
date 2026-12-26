import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
// Own the lifted cup, cleaned table patch and sip timing. The player only
// supplies current presentation, movement eligibility and facing updates.
export function createMugInteraction({stage,lookup,cursor,stageRect,enabled,hide,animate,setFacing,resetWheel}) {
 const $=lookup;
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
// Reserve the lifted-table surface at startup. Showing an existing source
// changes only its pixels and visibility, never the scene compositor graph.
const clearedTable=document.createElement('canvas'),tableSource=$('layered-coffee-table');
clearedTable.id='realm-coffee-table-clear';clearedTable.hidden=true;clearedTable.setAttribute('aria-hidden','true');
clearedTable.width=300;clearedTable.height=216;registerVisualSurface(clearedTable);
function syncClearedTable(){
 if(!clearedTable.hidden)return;
 if(tableSource.naturalWidth&&(clearedTable.width!==tableSource.naturalWidth||clearedTable.height!==tableSource.naturalHeight)){
  clearedTable.width=tableSource.naturalWidth;clearedTable.height=tableSource.naturalHeight;
 }
 Object.assign(clearedTable.style,{position:'absolute',pointerEvents:'none',zIndex:getComputedStyle(tableSource).zIndex,
  left:tableSource.style.left,top:tableSource.style.top,width:tableSource.style.width,height:tableSource.style.height});
}
tableSource.after(clearedTable);syncClearedTable();
tableSource.addEventListener('load',syncClearedTable);
new MutationObserver(syncClearedTable).observe(tableSource,{attributes:true,attributeFilter:['style','hidden']});
const mugImages=new Map();
let tablePixelCache=null;
let sip=null,sipFrame=0;
window.addEventListener("resize",()=>{if(sip)hide()},{passive:true});
function stopSip(){
 if(!sip)return;
 cancelSceneFrame(sipFrame);sipFrame=0;
 sip.table.style.opacity=sip.opacity;clearedTable.hidden=true;sipArt.style.display='none';
 faceEyes.style.scale='';faceEyes.style.transformBox='';faceEyes.style.transformOrigin='';
 delete cursor.dataset.loungeDrink;delete stage.dataset.loungeLiftedMug;sip=null;
}
function mugAssets(table,mug){
 const previous=mugImages.get(mug);
 if(previous&&previous.src===table.src)return previous;
 const [x,y,w,h]=mug.source,art=new Path2D(mug.path);
 const cup=document.createElement('canvas');cup.width=w;cup.height=h;
 const c=canvas2D(cup);c.translate(-x,-y);c.clip(art);c.drawImage(table,0,0);
 const clean=document.createElement('canvas');clean.width=table.naturalWidth;clean.height=table.naturalHeight;
 const g=canvas2D(clean,{willReadFrequently:true});
 const {width,height}=clean;
 // Both cups come from the same immutable table pixels. Preserve one
 // exact CPU copy instead of reading the graphics pipeline twice for
 // each mug on its first lift. A new source always invalidates it.
 if(!tablePixelCache||tablePixelCache.src!==table.src||tablePixelCache.width!==width||tablePixelCache.height!==height){
  g.drawImage(table,0,0);
  tablePixelCache={src:table.src,width,height,base:g.getImageData(0,0,width,height)};
 }
 const base=tablePixelCache.base,out=g.createImageData(width,height);out.data.set(base.data);
 // Rebuild the table edge AND the footprint. Match the raster between
 // the two intact shoulders of each mug instead of leaving a cutout or
 // painting a new straight silhouette across the whole table.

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
 setFacing(-Math.PI/2+.16*side);resetWheel();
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
  if(!value){table.style.opacity=token.opacity;clearedTable.hidden=true;delete stage.dataset.loungeLiftedMug;return}
  if(clearedTable.width!==assets.clean.width||clearedTable.height!==assets.clean.height){
   clearedTable.width=assets.clean.width;clearedTable.height=assets.clean.height;
  }
  clearedTable.style.cssText='position:absolute;pointer-events:none;left:'+(frame.left-box.left)+'px;top:'+(frame.top-box.top)+'px;width:'+frame.width+'px;height:'+frame.height+'px;z-index:'+getComputedStyle(table).zIndex;
  const clean=canvas2D(clearedTable);clean.clearRect(0,0,clearedTable.width,clearedTable.height);
  clean.drawImage(assets.clean,0,0);notifyVisualPaint(clearedTable);
  clearedTable.hidden=false;table.style.opacity='0';stage.dataset.loungeLiftedMug=mug.name;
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
  sipFrame=requestSceneFrame(draw);
 }
 draw(start);
}
 return {loungeMugs,drinkLoungeMug,stopSip,get activeSip(){return sip;}};
}

import {runtimeOptions} from '../../app/runtime-options.js';
import {makePiece,joinedStair,cleanCoffeeTable} from "../../rooms/architecture/furniture-art.js";
import { assetUrl } from "../../app/asset-url.js";
export function initializeHouse(){if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),sky=$('layered-sky'),house=$('layered-house'),rails=$('layered-rails'),dome=$('layered-dome'),greenhouse=$('layered-greenhouse'),status=$('layered-status'),select=$('layered-house-select');
const sceneAsset=name=>assetUrl(name,'42'),urls={raw:sceneAsset('layered/raw.webp'),house:sceneAsset('layered/house.webp'),previous:sceneAsset('layered/previous.webp')};let ticket=0,loadedHouse=null,domeReady=false,greenhouseReady=false,houseError=false,skyError=false,cutoutReady=false;
const furniture=[{"id":"kitchen","width":900,"height":730},{"id":"rug","width":490,"height":159},{"id":"sofa","width":878,"height":346},{"id":"coffee-table","width":300,"height":216},{"id":"workstation","width":953,"height":406},{"id":"desk-monitors","width":771,"height":287},{"id":"desk-chair","width":279,"height":384},{"id":"potted-plant","width":89,"height":100},{"id":"blossom-tree","width":260,"height":241},{"id":"koi-pond","width":330,"height":230},{"id":"stair-rail-left","width":190,"height":236},{"id":"stair-rail-right","width":150,"height":211},{"id":"terrace-fence","width":648,"height":269},{"id":"rocket","width":473,"height":166}].filter(f=>$('layered-'+f.id)).map(f=>({...f,im:$('layered-'+f.id),toggle:$('layered-'+f.id+'-toggle'),ready:false}));
async function decode(src){const candidate=new Image();if(src===urls.raw)candidate.fetchPriority='high';candidate.src=src;await candidate.decode();if(candidate.naturalWidth!==1344||candidate.naturalHeight!==756)throw Error('Unexpected scene dimensions');return src}
async function load(im,src){im.src=await decode(src)}
// Continue the lounge tile plane through the former raised wall and stair bay.
const bay=document.createElement('canvas');
bay.width=375;bay.height=223;bay.hidden=true;
bay.id='layered-kitchen-foundation';bay.setAttribute('aria-hidden','true');
Object.assign(bay.style,{position:'absolute',left:54/1344*100+'%',top:294/756*100+'%',width:375/1344*100+'%',height:223/756*100+'%',pointerEvents:'none'});
house.after(bay);
function syncBay(){
 bay.style.zIndex=house.style.zIndex||'2';
 bay.hidden=house.hidden||stage.dataset.foundation!=='raw'||!house.complete||!house.naturalWidth;
}
let baySource=null;
function buildBay(){
 syncBay();if(bay.hidden||baySource===house.src)return;
 const g=bay.getContext('2d');g.setTransform(1,0,0,1,-54,-294);
 g.clearRect(54,294,375,223);
 // Carry a single run of travertine from the lounge through the breakfast bar.
 // Keep the outer stone edge intact, feather only over existing floor.
 g.save();
 g.clip(new Path2D('M57 346L134 323L246 297L406 310L423 363V463L348 489L151 509L109 480L96 468L84 450L73 432L67 419L62 388Z'));
 // Rebuild the missing course in the house's own two-axis projection.
 // Every row shares the same grout plane. Sample stone interiors from
 // the untouched floor instead of stretching whole tiles across the bay.
 const tileColors=[[187,130,97],[184,125,96],[180,121,94],[194,137,103],
  [176,122,93],[183,133,104],[191,133,99],[176,125,102]];
 const stoneSamples=[[408,469],[443,454],[473,463],[427,500],[497,483],[346,499],[385,506],[456,490]];
 g.save();
 g.transform(39,-13.2,24,9.6,302,489);
 g.fillStyle='#9f6957';g.fillRect(-17,-20,33,38);
 for(let row=-18;row<=13;row++){
  for(let col=-15;col<=11;col++){
   const seed=(col*73+row*109+col*row*13)>>>0;
   const n=(seed>>>3)%tileColors.length,[r,v,b]=tileColors[n], [sx,sy]=stoneSamples[n];
   const u=col+(row%2? .49 : 0),w=row;
   const tx=302+39*u+24*w,ty=489-13.2*u+9.6*w;
   if(tx+63<54||tx>429||ty+10<294||ty-14>517)continue;
   // Short breaks in the grout are chips, not jumps in tile position.
   const chip=(seed%5)*.009;
   const outline=new Path2D(`M${u+.02} ${w+.035}L${u+.95} ${w+.025}
    L${u+.985} ${w+.15+chip}L${u+.983} ${w+.94}
    L${u+.92} ${w+.973}L${u+.047} ${w+.975}
    L${u+.018} ${w+.86}Z`);
   g.save();g.clip(outline);
   g.fillStyle=`rgb(${r},${v},${b})`;g.fillRect(u,w,1,1);
   g.globalAlpha=.38;
   g.drawImage(house,sx,sy,13,6,u,w,1,1);
   g.globalAlpha=1;
   const face=g.createLinearGradient(u,w,u+.2,w+.8);
   face.addColorStop(0,'#efbd963c');face.addColorStop(.22,'#e1aa7411');
   face.addColorStop(.7,'#80443d0c');face.addColorStop(1,'#75413538');
   g.fillStyle=face;g.fillRect(u,w,1,1);
   g.restore();
  }
 }
 g.restore();
 const shade=g.createLinearGradient(240,318,267,485);
 shade.addColorStop(0,'#351e38a8');shade.addColorStop(.34,'#492d4162');shade.addColorStop(.72,'#4828362d');shade.addColorStop(1,'#3f292700');
 g.globalCompositeOperation='source-atop';g.fillStyle=shade;g.fillRect(54,294,375,223);
 function poolLight(x,y,w,h,color){
  g.save();g.translate(x,y);g.scale(w,h);
  const f=g.createRadialGradient(0,0,0,0,0,1);
  f.addColorStop(0,color);f.addColorStop(1,color.slice(0,7)+'00');
  g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore()
 }
 // The lantern lights the nearby floor; the island and canopy interrupt it.
 poolLight(203,377,114,99,'#37203444');
 poolLight(289,405,117,51,'#39173250');
 poolLight(176,472,85,39,'#ffb86535');
 poolLight(125,449,51,31,'#6d3f4a27');
 poolLight(237,436,81,37,'#75495529');
 g.globalCompositeOperation='destination-in';
 const fade=g.createLinearGradient(230,452,227,490);
 fade.addColorStop(0,'white');fade.addColorStop(1,'transparent');
 g.fillStyle=fade;g.fillRect(54,294,375,223);
 const east=g.createLinearGradient(329,400,406,400);
 east.addColorStop(0,'white');east.addColorStop(1,'transparent');
 g.fillStyle=east;g.fillRect(54,294,375,223);g.restore();baySource=house.src
}
house.addEventListener('load',buildBay);
new MutationObserver(syncBay).observe(house,{attributes:true,attributeFilter:['style','hidden']});
// Furniture completes independently. Avoid rewriting every unchanged
// hidden/style attribute on all the other objects after each decode; the
// existing source observers otherwise wake depth/shadow and layout work.
function setHidden(el,hidden){if(el.hidden!==hidden)el.hidden=hidden;}
function setClass(el,name,on){if(el.classList.contains(name)!==on)el.classList.toggle(name,on);}
const parserRaw=runtimeOptions.prime==='parserraw';
function visibility(){
 const selected=select.value,raw=loadedHouse==='raw';
 setClass(stage,'raw-foundation',raw);
 setHidden(sky,!$('layered-sky-toggle').checked);
 // Optional: retain the parser-requested raw artwork while its decode is
 // pending instead of blanking the first view. Player/room readiness still
 // depends on the verified foundation, and errors still hide the image.
 const prepaint=parserRaw&&!houseError&&!loadedHouse&&selected==='raw'&&house.src===urls.raw;
 setHidden(house,!prepaint&&(selected==='none'||!loadedHouse||loadedHouse!==selected));
 setHidden(rails,!$('layered-rails-toggle').checked||house.hidden||raw&&furniture.some(f=>f.id.startsWith('stair-rail-')&&f.ready&&f.toggle.checked));
 const opacity=String(Number($('layered-opacity').value)/100);
 if(rails.style.opacity!==opacity)rails.style.opacity=opacity;
 const active=domeReady&&!house.hidden&&(raw||loadedHouse==='house'&&cutoutReady)&&$('layered-dome-toggle').checked;
 setClass(house,'dome-cutout',active&&!raw);
 setHidden(dome,!active);
 setHidden(greenhouse,!(greenhouseReady&&raw&&!house.hidden&&$('layered-greenhouse-toggle').checked));
 for(const f of furniture)setHidden(f.im,!(f.ready&&raw&&!house.hidden&&f.toggle.checked));
}
// Room priming can finish before a late host image starts its first paint.
// A distinct visual-completeness mark waits for the requested foundation
// pieces as well as furniture and the actual registered source paints.
stage.realmFoundationPartsReady=()=>loadedHouse==='raw'&&!houseError&&
 (!$('layered-sky-toggle').checked||!skyError&&sky.complete&&sky.naturalWidth>0)&&
 (!$('layered-dome-toggle').checked||domeReady)&&(!$('layered-greenhouse-toggle').checked||greenhouseReady);
function report(){if(houseError||skyError)return;status.textContent=select.value==='none'?'Architecture hidden':loadedHouse==='raw'?'Raw architecture · '+(greenhouseReady?'observatory and greenhouse':'observatory · greenhouse loading')+' · '+furniture.filter(f=>f.ready).length+'/'+furniture.length+' scene object layers · '+Object.keys(stage.realmDefaults||{}).length+' animated sprites':'Earlier architecture · preview'}
async function selectHouse(){const selected=select.value,t=++ticket;visibility();if(selected==='none'){report();return}try{const src=selected==='raw'&&house.src===urls.raw?(await house.decode(),urls.raw):await decode(urls[selected]);if(t!==ticket)return;if(house.src!==src)house.src=src;loadedHouse=selected;stage.dataset.foundation=selected;houseError=false;visibility();buildBay();performance.mark('realm-house-ready');report()}catch(e){if(t===ticket){houseError=true;status.textContent='Could not load selected house: '+e.message;visibility()}}}
for(const id of ['layered-sky-toggle','layered-rails-toggle','layered-opacity','layered-dome-toggle','layered-greenhouse-toggle'])$(id).addEventListener('input',visibility);select.addEventListener('change',selectHouse);for(const f of furniture){f.toggle.checked=true;f.toggle.addEventListener('input',visibility)}
// Explicit default on every new navigation: do not inherit a browser-restored older shell.
select.value='raw';$('layered-dome-toggle').checked=true;$('layered-greenhouse-toggle').checked=true;$('layered-rails-toggle').checked=false;selectHouse();
load(sky,sceneAsset(sky.dataset.src)).then(visibility).catch(e=>{skyError=true;status.textContent='Sky load failed: '+e.message});
let railsRequested=false;function requestRails(){if(railsRequested||!$('layered-rails-toggle').checked)return;railsRequested=true;load(rails,sceneAsset(rails.dataset.src)).then(visibility).catch(()=>{$('layered-rails-toggle').disabled=true})}$('layered-rails-toggle').addEventListener('input',requestRails);
load(dome,sceneAsset(dome.dataset.src)).then(()=>{domeReady=true;visibility();report()}).catch(()=>{$('layered-dome-toggle').checked=false;$('layered-dome-toggle').disabled=true;visibility();report()});
load(greenhouse,sceneAsset(greenhouse.dataset.src)).then(()=>{greenhouseReady=true;visibility();report()}).catch(()=>{$('layered-greenhouse-toggle').checked=false;$('layered-greenhouse-toggle').disabled=true;visibility();status.textContent='Greenhouse asset unavailable'});
// Paint each piece once in concept coordinates, then use its own transparent
// image for both the editor and the player's alpha hit testing.
const furnitureArt=new Image();
furnitureArt.src=assetUrl('layered/realm-concept.webp');
const artReady=furnitureArt.decode();
// Avoid synchronously encoding large painted furniture on the startup
// thread. The exact native PNG remains the fallback. Blob URLs must stay
// alive for later CSS alpha masks and the independently painted interactions.
const furnitureMode=runtimeOptions.furniture;
const bakedFurniture=furnitureMode==='baked',asyncFurniture=bakedFurniture||furnitureMode==='async';
const bakedIds=new Set(['sofa','workstation','desk-chair','stair-rail-left','coffee-table']);
let bakedUsed=0;
const furnitureURLs=new Set();
async function encodeFurniture(canvas){
 if(asyncFurniture&&canvas.toBlob){
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(blob){const url=URL.createObjectURL(blob);furnitureURLs.add(url);return url;}
 }
 return canvas.toDataURL();
}
window.addEventListener('pagehide',event=>{
 if(!event.persisted)for(const url of furnitureURLs)URL.revokeObjectURL(url);
});
stage.dataset.furnitureEncoding=bakedFurniture?'baked-pending':asyncFurniture?'async':'native';
function furnitureReady(f){
 f.ready=true;visibility();report();
 if(!stage.hasAttribute('data-furniture-ready')&&furniture.every(piece=>piece.ready)){
  if(bakedFurniture)stage.dataset.furnitureEncoding=bakedUsed===bakedIds.size?'baked':'baked-fallback';
  stage.dataset.furnitureReady='true';performance.mark('realm-furniture-ready');
 }
}
async function prepareFurniture(f){
 if(bakedFurniture&&bakedIds.has(f.id)){
  try{
   const candidate=new Image();
   candidate.src=assetUrl('layered/prepared-furniture/'+f.id+'.png');
   await candidate.decode();
   if(candidate.naturalWidth!==f.width||candidate.naturalHeight!==f.height)throw Error('Unexpected prepared dimensions');
   bakedUsed++;return candidate.src;
  }catch{ /* Preserve the authored runtime fallback. */ }
 }
 if(['sofa','workstation','desk-chair'].includes(f.id)){
  // The scene editor registers the shared concept atlas after this script.
  const ready=f.id==='desk-chair'?new Promise(resolve=>{
   const start=()=>resolve(stage.accentAtlas.decode());
   if(stage.accentAtlas)start();else stage.addEventListener('accent-atlas-ready',start,{once:true});
  }):artReady;
  await ready;
  return encodeFurniture(makePiece(f,furnitureArt,stage.accentAtlas));
 }
 const candidate=new Image();candidate.src=sceneAsset(f.im.dataset.src);
 await candidate.decode();
 if(candidate.naturalWidth!==f.width||candidate.naturalHeight!==f.height)throw Error('Unexpected sprite dimensions');
 return f.id==='stair-rail-left'?encodeFurniture(joinedStair(candidate)):f.id==='coffee-table'?encodeFurniture(cleanCoffeeTable(candidate)):candidate.src;
}
for(const f of furniture)prepareFurniture(f).then(src=>{
 f.im.src=src;return f.im.decode();
}).then(()=>furnitureReady(f)).catch(err=>{
 console.error('Furniture artwork unavailable',f.id,err);f.toggle.checked=false;f.toggle.disabled=true;visibility();report();
});
let cutoutRequested=false;select.addEventListener('change',()=>{if(select.value!=='house'||cutoutRequested)return;cutoutRequested=true;decode(sceneAsset('layered/observatory-cutout.svg')).then(()=>{cutoutReady=true;visibility()}).catch(()=>{cutoutReady=false;visibility()})});
// Blossom clusters pivot at their own branch joints. Keep the original
// image element so editor bounds, occlusion and shadow sampling stay aligned.
const tree=$('layered-blossom-tree'),treeMotion=$('layered-tree-sway-toggle'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const swayFrameCount=108,swayFrameMs=1000/15;
const sway=document.createElement('canvas'),brush=sway.getContext('2d');
sway.width=260;sway.height=241;sway.hidden=true;
sway.setAttribute('aria-hidden','true');
tree.after(sway);
let treeTimer=null,treeStep=0,treeStart=0,branches=null,loading=false;
const sheet=new Image();
function alignTree(){
 // Editor placement and depth ordering remain owned by the original image.
 sway.style.cssText=tree.style.cssText;
 Object.assign(sway.style,{position:'absolute',pointerEvents:'none',visibility:'visible'});
}
function showTreeFrame(index){
 brush.clearRect(0,0,260,241);
 brush.drawImage(sheet,0,0,260,241,0,0,260,241);
 branches.forEach(([px,py,angles],i)=>{
  brush.save();brush.translate(px,py);brush.rotate(angles[index]);
  brush.drawImage(sheet,(i+1)%4*260,Math.floor((i+1)/4)*241,260,241,-px,-py,260,241);
  brush.restore();
 });
 tree.dataset.swayFrame=String(index);
 tree.dispatchEvent(new Event('sway-frame'));
}
function syncTreeSway(){
 const active=treeMotion.checked&&!reducedMotion.matches&&!tree.hidden&&!document.hidden&&!stage.classList.contains('layout-editing');
 if(!active){
  if(treeTimer!==null){
   cancelAnimationFrame(treeTimer);treeTimer=null;sway.hidden=true;
   tree.style.removeProperty('visibility');tree.swayCanvas=null;
   tree.dispatchEvent(new Event('sway-frame'));
  }
  tree.dataset.swayPlaying='false';return;
 }
 if(!branches){prepareTreeSway();return}
 if(treeTimer!==null)return;
 alignTree();tree.style.visibility='hidden';sway.hidden=false;tree.swayCanvas=sway;
 showTreeFrame(treeStep);tree.dataset.swayPlaying='true';
 treeStart=performance.now()-treeStep*swayFrameMs;
 function tick(now){
  const step=Math.floor(Math.max(0,now-treeStart)/swayFrameMs)%swayFrameCount;
  if(step!==treeStep){treeStep=step;showTreeFrame(step)}
  treeTimer=requestAnimationFrame(tick);
 }
 treeTimer=requestAnimationFrame(tick);
}
async function prepareTreeSway(){
 if(loading)return;
 loading=true;
 try{
  sheet.src=assetUrl('layered/blossom-branches.png','1');
  const [data]=await Promise.all([fetch(assetUrl('layered/blossom-motion.json','1')).then(r=>r.json()),sheet.decode()]);
  if(sheet.naturalWidth!==1040||sheet.naturalHeight!==964||data.length!==12||!data.every(b=>b[2].length===108))throw Error('Invalid blossom atlas');
  branches=data;tree.dataset.swayFrameCount=String(swayFrameCount);tree.dataset.swayReady='true';
 }catch(e){tree.dataset.swayReady='false';console.warn('Using still blossom tree',e);return}
 finally{loading=false}
 syncTreeSway();
}
new MutationObserver(alignTree).observe(tree,{attributes:true,attributeFilter:['style']});
new MutationObserver(syncTreeSway).observe(tree,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(syncTreeSway).observe(stage,{attributes:true,attributeFilter:['class']});
treeMotion.addEventListener('input',syncTreeSway);
reducedMotion.addEventListener('change',syncTreeSway);
document.addEventListener('visibilitychange',syncTreeSway);
syncTreeSway();
// Animate the emissive surfaces, not the monitor frame or the desk.
// The smaller backing still carries nearly three samples per scene pixel.
function setupMonitorMotion(){
 const im=$('layered-desk-monitors'),toggle=$('layered-monitor-motion');
 const overlay=document.createElement('canvas');
 overlay.id='layered-desk-monitor-ink';overlay.width=514;overlay.height=191;overlay.hidden=true;
 overlay.setAttribute('aria-hidden','true');
 const ctx=overlay.getContext('2d');
 if(!ctx)return;
 im.after(overlay);
 const kx=overlay.width/771,ky=overlay.height/287;
 const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
 const cyan='#52efff',ice='#d5faff',pink='#ff819d';
 const smooth=x=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p)};
 const chartFrame=new Path2D('M0 -94H112V3H0Z');
 const terminalFrame=new Path2D('M311 39H433V159H311Z');
 const mascotFrame=new Path2D('M562 57H683V183H562Z');
 const animationMs=1000/15;
 let timer=null,sessionTime=0,resumedAt=0,activation=-10,chartFill=null,chartBG=null;
 const now=()=>sessionTime+(timer===null?0:(performance.now()-resumedAt)/1000);
 function chart(t,response){
  ctx.save();
  ctx.transform(1,-.31,0,1,78,212);ctx.clip(chartFrame);
  if(!chartFill){
   chartBG=ctx.createLinearGradient(0,-94,0,0);
   chartBG.addColorStop(0,'#314d79');chartBG.addColorStop(1,'#23608a');
   chartFill=ctx.createLinearGradient(0,-85,0,0);
   chartFill.addColorStop(0,'#65fcff');chartFill.addColorStop(1,'#26bfe7');
  }
  rect(0,-94,112,97,chartBG);
  for(let y=-80;y<0;y+=20)rect(0,y,112,1,'#85edff35');
  for(let i=0;i<12;i++){
   const h=44+19*Math.sin(1.65*t-i*.76)+12*Math.sin(2.7*t+i*2.3)+8*Math.cos(t+i)+response*(7+3*Math.cos(i));
   rect(3+i*9,-h-1,9,h+1,'#3bdaff36');
   rect(4+i*9,-h,7,h,chartFill);rect(4+i*9,-h,7,3,cyan);
  }
  ctx.restore();
 }
 const lines=[[0,18,46],[8,27,14,25],[8,10,38],[16,18,29,14],[8,9],[0,32,12],[8,16,48],[16,23,16,11],[16,35],[8,7],[0,13,61],[0,24,11,24]];
 function terminal(t,response){
  ctx.save();ctx.clip(terminalFrame);
  rect(311,39,122,120,'#304d76');
  const step=t/1.34,line=Math.floor(step),fraction=step-line;
  // The line finishes typing before the rack advances. A full line at
  // offset -9 becomes the same line at offset 0 on the next cycle.
  const shift=9*smooth((fraction-.72)/.28);
  for(let row=0;row<12;row++){
   const n=line+row,[indent,...parts]=lines[n%lines.length];
   let x=315+indent,y=46+row*9-shift;
   let budget=row===11?Math.floor(smooth(fraction/.70)*parts.reduce((a,b)=>a+b,0)):Infinity;
   for(let j=0;j<parts.length;j++){
    const w=Math.min(parts[j],budget);
    if(w<=0)break;
    rect(x,y,w,4,[cyan,ice,'#99bddf',pink,ice][(n+2*j)%5]);
    x+=w+4;budget-=w;
   }
   if(row===11&&(response>.08||Math.floor(t*2.5)%2===0)){
    ctx.globalAlpha=1-.5*smooth((fraction-.72)/.28);rect(x,y-2,5,8,ice);ctx.globalAlpha=1;
   }
  }
  if(response>.06){ctx.globalAlpha=response*.33;rect(312,40,120,2,cyan);ctx.globalAlpha=1}
  ctx.restore();
 }
 function mascot(t){
  const dy=3.2*Math.sin(t*2.1);
  ctx.save();ctx.clip(mascotFrame);
  rect(562,57,121,126,'#304b73');
  ctx.save();ctx.translate(0,dy);
  ctx.drawImage(im,562,64,121,113,562,64,121,113);
  if(t%4.9<.17||t%7.3<.12){
   for(const [x,y] of [[596,116],[632,122]]){
    rect(x-8,y-10,17,20,'#e2f7ff');rect(x-7,y+2,14,4,'#153c5b');
   }
  }
  ctx.restore();
  const elapsed=t-activation,p=elapsed<1?elapsed*.40:(t%5.4)/5.4;
  if(p<.42){
   ctx.save();ctx.globalAlpha=Math.min(1,p*20,(.42-p)*12);
   ctx.translate(666,91-p*82);
   rect(0,0,6,4,pink);rect(10,0,6,4,pink);rect(0,4,16,5,pink);
   rect(3,9,10,3,pink);rect(6,12,4,3,pink);ctx.restore();
  }
  ctx.restore();
 }
 function paint(){
  const t=now(),age=t-activation,response=age<1.4?smooth(age/.16)*(1-smooth((age-.16)/1.24)):0;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,overlay.width,overlay.height);
  ctx.setTransform(kx,0,0,ky,0,0);
  chart(t,response);terminal(t,response);mascot(t);
  const phase=response>.025?'typing':'idle';
  if(overlay.dataset.deskActivity!==phase)overlay.dataset.deskActivity=phase;
 }
 function sync(){
  const active=toggle.checked&&!reducedMotion.matches&&!document.hidden&&!im.hidden&&im.complete&&im.naturalWidth===771;
  overlay.hidden=!active;
  if(!active){
   if(timer!==null){sessionTime=now();clearInterval(timer);timer=null}
   return;
  }
  const style=getComputedStyle(im);
  Object.assign(overlay.style,{position:'absolute',pointerEvents:'none',zIndex:style.zIndex,
   left:im.style.left||'68.3779761905%',top:im.style.top||'43.9153439153%',
   width:im.style.width||'11.1607142857%',height:im.style.height||'7.4074074074%',
   transform:im.style.transform,transformOrigin:im.style.transformOrigin||'50% 50%'});
  if(timer===null){resumedAt=performance.now();timer=setInterval(paint,animationMs);paint()}
 }
 function respond(){if(timer!==null){activation=now();paint()}}
 stage.addEventListener('study-keyboard',respond);
 stage.addEventListener('click',event=>{
  if(overlay.hidden||stage.classList.contains('layout-editing')||event.target.closest('button,details,input,select'))return;
  const b=im.getBoundingClientRect(),u=(event.clientX-b.left)/b.width,v=(event.clientY-b.top)/b.height;
  if(u>=.05&&u<=.94&&v>=.08&&v<=.73)respond();
 });
 new MutationObserver(sync).observe(im,{attributes:true,attributeFilter:['hidden','style']});
 im.addEventListener('load',sync);toggle.addEventListener('input',sync);
 reducedMotion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
 sync();
}
if($('layered-monitor-motion'))setupMonitorMotion();
const pause=$('pause');if(pause&&pause.getAttribute('aria-pressed')==='false')pause.click();
}

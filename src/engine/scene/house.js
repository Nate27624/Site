(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),sky=$('layered-sky'),house=$('layered-house'),rails=$('layered-rails'),dome=$('layered-dome'),greenhouse=$('layered-greenhouse'),status=$('layered-status'),select=$('layered-house-select');
const version='?v=42',urls={raw:'assets/layered/raw.webp'+version,house:'assets/layered/house.webp'+version,previous:'assets/layered/previous.webp'+version};let ticket=0,loadedHouse=null,domeReady=false,greenhouseReady=false,houseError=false,skyError=false,cutoutReady=false;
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
function buildBay(){
 syncBay();if(bay.hidden)return;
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
 g.fillStyle=east;g.fillRect(54,294,375,223);g.restore()
}
house.addEventListener('load',buildBay);
new MutationObserver(syncBay).observe(house,{attributes:true,attributeFilter:['style','hidden']});
function visibility(){const selected=select.value,raw=loadedHouse==='raw';stage.classList.toggle('raw-foundation',raw);sky.hidden=!$('layered-sky-toggle').checked;house.hidden=selected==='none'||!loadedHouse||loadedHouse!==selected;rails.hidden=!$('layered-rails-toggle').checked||house.hidden||raw&&furniture.some(f=>f.id.startsWith('stair-rail-')&&f.ready&&f.toggle.checked);rails.style.opacity=Number($('layered-opacity').value)/100;const active=domeReady&&!house.hidden&&(raw||loadedHouse==='house'&&cutoutReady)&&$('layered-dome-toggle').checked;house.classList.toggle('dome-cutout',active&&!raw);dome.hidden=!active;greenhouse.hidden=!(greenhouseReady&&raw&&!house.hidden&&$('layered-greenhouse-toggle').checked);for(const f of furniture)f.im.hidden=!(f.ready&&raw&&!house.hidden&&f.toggle.checked)}
function report(){if(houseError||skyError)return;status.textContent=select.value==='none'?'Architecture hidden':loadedHouse==='raw'?'Raw architecture · '+(greenhouseReady?'observatory and greenhouse':'observatory · greenhouse loading')+' · '+furniture.filter(f=>f.ready).length+'/'+furniture.length+' scene object layers · '+Object.keys(stage.realmDefaults||{}).length+' animated sprites':'Earlier architecture · preview'}
async function selectHouse(){const selected=select.value,t=++ticket;visibility();if(selected==='none'){report();return}try{const src=selected==='raw'&&house.getAttribute('src')===urls.raw?(await house.decode(),urls.raw):await decode(urls[selected]);if(t!==ticket)return;house.src=src;loadedHouse=selected;stage.dataset.foundation=selected;houseError=false;visibility();buildBay();performance.mark('realm-house-ready');report()}catch(e){if(t===ticket){houseError=true;status.textContent='Could not load selected house: '+e.message;visibility()}}}
for(const id of ['layered-sky-toggle','layered-rails-toggle','layered-opacity','layered-dome-toggle','layered-greenhouse-toggle'])$(id).addEventListener('input',visibility);select.addEventListener('change',selectHouse);for(const f of furniture){f.toggle.checked=true;f.toggle.addEventListener('input',visibility)}
// Explicit default on every new navigation: do not inherit a browser-restored older shell.
select.value='raw';$('layered-dome-toggle').checked=true;$('layered-greenhouse-toggle').checked=true;$('layered-rails-toggle').checked=false;selectHouse();
load(sky,sky.dataset.src+version).then(visibility).catch(e=>{skyError=true;status.textContent='Sky load failed: '+e.message});
let railsRequested=false;function requestRails(){if(railsRequested||!$('layered-rails-toggle').checked)return;railsRequested=true;load(rails,rails.dataset.src+version).then(visibility).catch(()=>{$('layered-rails-toggle').disabled=true})}$('layered-rails-toggle').addEventListener('input',requestRails);
load(dome,dome.dataset.src+version).then(()=>{domeReady=true;visibility();report()}).catch(()=>{$('layered-dome-toggle').checked=false;$('layered-dome-toggle').disabled=true;visibility();report()});
load(greenhouse,greenhouse.dataset.src+version).then(()=>{greenhouseReady=true;visibility();report()}).catch(()=>{$('layered-greenhouse-toggle').checked=false;$('layered-greenhouse-toggle').disabled=true;visibility();status.textContent='Greenhouse asset unavailable'});
// Paint each piece once in concept coordinates, then use its own transparent
// image for both the editor and the player's alpha hit testing.
const furnitureArt=new Image();
furnitureArt.src='assets/layered/realm-concept.webp';
const artReady=furnitureArt.decode();
function makePiece(f){
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
 canvas.width=f.width;canvas.height=f.height;
 const sofa=f.id==='sofa',seat=f.id==='desk-chair';
 const [x,y,w,h]=sofa?[14,14,878,346]:seat?[418,214,240,322]:[42,141,988,400];
 c.scale(f.width/w,f.height/h);c.translate(-x,-y);c.lineJoin='round';
 function sample(d,dx=0,dy=0){
  c.save();c.clip(new Path2D(d));
  if(sofa)c.drawImage(furnitureArt,-760+dx,-800+dy,3340,1882);
  else c.drawImage(furnitureArt,-3240+dx,-1140+dy,5010,2823);
  c.restore();
 }
 function paint(d,fill,stroke='#371b28',width=3){
  const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
 }
 function shade(y0,y1,...colors){
  const grad=c.createLinearGradient(0,y0,0,y1);
  colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));return grad;
 }
 if(sofa){
  sample('M23 284V210Q24 200 33 198L30 135Q30 118 46 116L140 93Q154 79 212 68L235 69 299 52Q321 38 388 25L410 31Q462 14 519 29L529 39Q543 24 594 40L639 50Q654 52 649 87Q665 74 690 87L714 94 740 97 790 101 804 112Q863 114 865 134V166Q885 169 882 188V239L816 255 813 273 786 282V297L767 298 763 281 650 250 592 232 515 211 448 223 425 235 243 300 235 327 217 329 183 342 172 352 90 327 88 303 57 295 51 312 39 307 37 288Z');
  // Rebuild the bend in the same atlas coordinates as the two wings. The
  // original globe covers the piping, the seat faces and the lower rail.
  const wine='#431827';
  function velvet(d,swatch,dest,glaze,outline,width=2.6){
   const [u,v,sw,sh]=swatch;
   c.save();c.clip(new Path2D(d));
   c.drawImage(furnitureArt,380+u/2,400+v/2,sw/2,sh/2,...dest);
   c.restore();
   paint(d,glaze,outline,width);
  }
  // Trim the baked floor at the far end and behind the table. Keep both feet.
  c.save();c.globalCompositeOperation='destination-out';
  paint('M244 301L376 252 508 208 760 277 784 277 888 238V362H244Z','#000',null);
  paint('M767 270H892V340H767Z','#000',null);
  c.restore();
  const base='M342 233L506 180 665 222 665 255Q661 257 652 253L512 215Q506 213 498 216L349 262Z';
  velvet(base,[318,236,9,12],[340,178,328,88],shade(195,253,'#41152bea','#651d32da','#4e182bcc'),wine,3);
  paint('M348 257L501 209Q507 207 514 209L662 250',null,'#912c4066',2);
  paint('M505 184L505 211Q511 215 517 215V186Z','#30132388',null);
  // The return is a pair of upholstered panels, each with its own rounded
  // welt. Follow the adjoining seams and the light from the left window.
  const faceL='M410 169L495 147Q505 146 507 157L508 181Q508 185 503 186L430 209Q421 211 420 203Z';
  const faceR='M507 157Q509 148 517 150L594 169 585 201 513 186Q508 185 508 180Z';
  velvet(faceL,[370,194,27,14],[406,145,104,69],shade(153,206,'#d1494580','#a4354270','#671c31ac'),wine);
  velvet(faceR,[601,192,26,14],[503,148,93,57],shade(155,203,'#bf3e40a0','#8b253381','#681831c9'),wine);
  paint('M505 160Q503 168 505 180M512 162L512 179',null,'#f87b5b71',1.6);
  const cornerSeat='M382 146Q405 136 431 132L482 126Q513 112 546 122L610 145Q601 153 584 166L574 171Q570 172 563 170L518 160Q507 158 497 160L430 176Q423 178 417 174Q406 161 382 146Z';
  velvet(cornerSeat,[317,166,37,13],[380,113,233,68],shade(121,178,'#62192ee8','#be403caa','#e85d4991','#db5642cb'),'#692132',2.5);
  // Soft contact beneath the star pillow and backrest. Cover the last
  // blue fleck of the old globe without touching the pillow embroidery.
  paint('M392 143Q408 139 428 132L478 127 492 124Q512 110 534 116L613 138 596 148Q548 131 518 128Q487 127 453 145Q416 144 392 151Z',shade(116,148,'#481424','#6c2230c9','#78233200'),null);
  paint('M431 134L482 128Q512 114 530 119L608 140',null,'#401625',3);
  paint('M423 174Q430 175 445 171L496 158Q506 155 519 158L567 168',null,'#ff9770',2);
  paint('M450 169L475 163M518 157L532 160',null,'#ffc285aa',1.5);
  paint('M425 179L421 201M574 173L569 195',null,'#58192b',2);
  paint('M488 128Q495 128 500 138L495 130 508 123Z','#78253883',null);
  paint('M590 138Q554 143 549 147Q567 142 581 143Z','#8b26358c',null);
  // One continuous rounded arm down to the turned foot. The source art
  // ends behind a stack of books, so complete the end panel in perspective.
  const armEnd='M784 226Q784 212 795 207L866 181Q882 175 884 193V238Q884 245 876 247L793 279Q784 281 784 274Z';
  velvet(armEnd,[795,213,22,35],[781,175,106,108],shade(187,278,'#ce53455a','#96293855','#601a30ac'),'#451928',3);
  paint('M789 249Q826 237 881 215',null,'#611c2d82',2);
  paint('M787 231Q786 213 797 210L866 184Q877 180 880 189',null,'#f776555e',2.8);
  paint('M810 204Q814 211 813 226M850 189Q854 198 853 209',null,'#641c2f88',2);
  paint('M781 281L881 241 880 249 785 286 763 283 762 277Z','#311729','#261423',2);
  paint('M766 282L786 285 785 298 778 301 767 298Z',shade(282,300,'#401b28','#87503b'),'#261423',2.5);
  paint('M779 286V297',null,'#bc7951',2);
  paint('M865 255L879 250V263L867 268Z','#44232b','#2c1925',2);
 }else if(seat){
  // The casters, arm rest and opening below the seat share one silhouette.
  c.setTransform(f.width/84,0,0,f.height/102,-5*f.width/84,-5*f.height/102);
  const outline=new Path2D('M8 51L10 49 18 46 18 44 10 41 10 37 16 35 31 39 32 43 39 42 40 35 47 16Q49 9 58 9Q83 4 85 12L85 21 81 36Q88 34 83 42L78 46 77 50 79 51 78 58 69 63 62 69 56 69 53 68 49 69 49 81 57 79Q65 77 64 85L73 87Q78 88 78 97Q77 102 71 99L68 93 48 89 50 97V103Q46 106 43 104L42 98 42 89 21 94 20 99 14 99 14 91 17 88 27 86Q26 78 32 79L42 81 42 73 38 72 37 69 27 67 23 68 19 65 8 60Z M24 45L30 45 26 47 24 48Z M32 84L32 82 38 83Z M55 83L60 82 61 85Z');
  c.clip(outline,'evenodd');c.filter='saturate(83%) contrast(96%)';
  c.drawImage(stage.accentAtlas,1170,455,100,110,0,0,100,110);
 }else{
  // Draw through the space occupied by the chair so the bay stays open.
  paint('M295 291L441 234 775 306 775 352 441 280 295 337Z',shade(234,350,'#2f1929','#64352d'));
  sample('M53 290L203 326 427 245 427 399 411 406 391 400 391 279 318 311 318 472 305 479 299 473 218 508 213 514 182 511 179 492 85 465 84 477 59 473 59 319 50 316Z');
  paint('M60 334L99 343 99 465 60 452Z',shade(334,465,'#382234','#5a3440','#311f31'),null);
  paint('M64 397L112 408',null,'#271926',4);
  sample('M560 258L909 328 1016 293 1019 320 1008 327 1008 435 987 448 985 487 972 494 971 341 938 355 938 523 917 534 901 530 901 508 872 527 857 525 851 517 754 501 753 334 563 290Z');
  paint('M52 291L203 329 451 233 910 329 1016 291 1018 319 910 363 450 268 203 357 52 316Z',shade(245,360,'#8b4831','#59252a','#9c5736'));
  paint('M52 291L424 176 1016 291 908 330 454 237 203 331Z',shade(179,332,'#965035','#dc8448','#ffc477','#c56d38'));
  c.save();c.clip(new Path2D('M52 291L424 176L1016 291L908 330L454 237L203 331Z'));
  function deskLight(x,y,rx,ry,rotation,color){
   c.save();c.translate(x,y);c.rotate(rotation);c.scale(rx,ry);
   const glow=c.createRadialGradient(0,0,0,0,0,1);
   glow.addColorStop(0,color);glow.addColorStop(1,'#9fc8db00');
   c.fillStyle=glow;c.fillRect(-1,-1,2,2);c.restore();
  }
  deskLight(297,249,136,26,-.32,'#74b9de34');
  deskLight(588,247,129,20,.20,'#74b9de30');
  deskLight(838,292,126,30,.20,'#a0d2de25');
  deskLight(1005,277,110,58,.15,'#ffb87b5e');
  c.restore();
  paint('M57 291L203 329 454 235 909 329 1013 292',null,'#ffda91',6);
  paint('M82 281L208 313 446 224 906 316 986 288M130 269L206 291 434 209 890 303 953 282',null,'#9a4c363f',2);
  sample('M65 289L65 211 89 200 109 204 129 193 153 198 157 264 182 251 214 271 218 285 242 292 241 301 180 319 119 294 90 299Z');
  sample('M821 175L842 160 867 164 891 163 892 262 937 153 950 152 948 180 925 236 939 248 944 227 960 222 972 239 978 291 955 302 930 297 924 310 901 319 866 309 866 286 828 276Z');
 }
 return canvas.toDataURL();
}
// Only the short lower landing return remains. Its last post meets the stone cheek.
function joinedStair(source){
 const c=document.createElement('canvas');c.width=190;c.height=236;
 const ctx=c.getContext('2d');
 ctx.clip(new Path2D('M0 104H74L79 110 86 106 95 110V153H190V236H0Z'));
 ctx.drawImage(source,0,0);return c.toDataURL();
}
// Remove neutral white matte below the tabletop once, before alpha hit testing.
function cleanCoffeeTable(source){
 const c=document.createElement('canvas');c.width=source.naturalWidth;c.height=source.naturalHeight;
 const g=c.getContext('2d');g.drawImage(source,0,0);
 const p=g.getImageData(0,0,c.width,c.height),d=p.data;
 for(let y=Math.floor(c.height*.56);y<c.height;y++)for(let x=0;x<c.width;x++){
  const i=(y*c.width+x)*4,r=d[i],b=d[i+2],v=d[i+1];
  if(Math.min(r,v,b)>=215&&Math.max(r,v,b)-Math.min(r,v,b)<=22)d[i+3]=0;
 }
 g.putImageData(p,0,0);return c.toDataURL();
}
for(const f of furniture){
 if(['sofa','workstation','desk-chair'].includes(f.id)){
  // The scene editor registers the shared concept atlas after this script.
  const ready=f.id==='desk-chair'?new Promise(resolve=>{
   const start=()=>resolve(stage.accentAtlas.decode());
   if(stage.accentAtlas)start();else stage.addEventListener('accent-atlas-ready',start,{once:true});
  }):artReady;
  ready.then(()=>{f.im.src=makePiece(f);return f.im.decode()}).then(()=>{f.ready=true;visibility();report()}).catch(err=>console.error('Furniture artwork unavailable',f.id,err));continue;
 }
 const candidate=new Image();candidate.src=f.im.dataset.src+version;candidate.decode().then(()=>{if(candidate.naturalWidth!==f.width||candidate.naturalHeight!==f.height)throw Error('Unexpected sprite dimensions');f.im.src=f.id==='stair-rail-left'?joinedStair(candidate):f.id==='coffee-table'?cleanCoffeeTable(candidate):candidate.src;return f.im.decode()}).then(()=>{f.ready=true;visibility();report()}).catch(()=>{f.toggle.checked=false;f.toggle.disabled=true;visibility();report()})}
let cutoutRequested=false;select.addEventListener('change',()=>{if(select.value!=='house'||cutoutRequested)return;cutoutRequested=true;decode('assets/layered/observatory-cutout.svg'+version).then(()=>{cutoutReady=true;visibility()}).catch(()=>{cutoutReady=false;visibility()})});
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
  sheet.src='assets/layered/blossom-branches.png?v=1';
  const [data]=await Promise.all([fetch('assets/layered/blossom-motion.json?v=1').then(r=>r.json()),sheet.decode()]);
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
})();
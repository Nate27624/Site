export const portalVortexDirtyRect=Object.freeze([36,44,111,239]);
import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {sceneInputPriority} from '../../engine/render/scene-v2/input-budget.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {isRetiredKitchenPart} from "./kitchen-retirement.js";
import {registerVisualSurface,notifyVisualPaint,notifyVisualCompositeTransform} from '../../engine/render/visual-paint-signal.js';
import {attachRetainedRoomMotion} from '../../engine/render/scene-v2/direct-motion.js';
import {kitchenLightStrength,paintKitchenGlow,createKitchenLightMotion} from './legacy-light-motion.js';
import {wisteriaPetalPose,createWisteriaDirtyRegions} from './wisteria-motion.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {W,H,X,Y,rasterScale,canvas,profiling} from "./kitchen-art.js";
import {assetUrl} from "../../app/asset-url.js";
// Effects stay in artwork coordinates. The layout editor owns the sprite transforms.
export function animateKitchen({root,byId,deferredStats}){
 const stage=document.getElementById('layered-stage'), part=id=>byId.get(id);
 const tau=2*Math.PI,{sin,cos}=Math, clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>(1-cos(Math.PI*clamp(x)))/2;
 const pans=['small-skillet','black-skillet','copper-skillet','brass-skillet'];
 const starts=new Map(),effects=[];
 let changed=new Set(),previous=new Set();
 function restoreInactive(){
  for(const el of previous){
   if(changed.has(el))continue;
   el.style.opacity='';el.style.scale='';el.style.rotate='';el.style.transformOrigin='50% 50%';
  }
  previous.clear();
 }
 const editing=()=>stage.classList.contains('layout-editing');
 function layer(id,x,y,w,h,draw,{dirtyRegion=null,activeWhen=null,retainedMotion=null}={}){
  const c=document.createElement('canvas'),p=part(id);
  const scale=rasterScale;
  c.width=w*scale;c.height=h*scale;c.dataset.motion=id;registerVisualSurface(c);
  p.sprite.after(c);
  let g=deferredStats&&isRetiredKitchenPart(p)?null:canvas2D(c);
  function align(){
   const s=p.sprite.style,sx=parseFloat(s.width)*9/p.w,sy=parseFloat(s.height)*7.3/p.h;
   const dx=(x-192-p.x)*sx,dy=(y-18-p.y)*sy;
   Object.assign(c.style,{position:'absolute',pointerEvents:'none',zIndex:s.zIndex,
    left:parseFloat(s.left)+dx/9+'%',top:parseFloat(s.top)+dy/7.3+'%',
    width:w*sx/9+'%',height:h*sy/7.3+'%',transform:s.transform,
    transformOrigin:(p.w*sx/2-dx)*100/(w*sx)+'% '+(p.h*sy/2-dy)*100/(h*sy)+'%'});
  }
  align();stage.addEventListener('layered-layout-change',align);
  let hasPaint=false,lastAge=()=>Infinity;
  const retained=retainedMotion&&p.visible&&!isRetiredKitchenPart(p)&&sceneV2Profile(runtimeOptions.batch)?.directComposites?attachRetainedRoomMotion({c,w,h,density:scale},retainedMotion):null;
  function paint(t,age){
   const hidden=editing()||!p.visible;
   if(c.hidden!==hidden)c.hidden=hidden;
   if(c.hidden)return;
   // Click-only effects are transparent outside their interaction window.
   // Clear once on completion, then leave the empty canvas and texture
   // immutable. The original sprite fade/restoration remains in tick().
   const active=activeWhen?activeWhen(age,t):true;
   if(!active&&!hasPaint)return;
   g??=canvas2D(c);
   g.setTransform(scale,0,0,scale,-scale*x,-scale*y);g.clearRect(x,y,w,h);
   if(active){g.save();draw(g,t,age);g.restore();}
   hasPaint=active;retained?.markNative();notifyVisualPaint(c,dirtyRegion?.(scale,t,age)??null);
  }
  if(retained)retained.restore=()=>paint(retained.time,lastAge);
  effects.push((t,age)=>{
   if(retained){
    lastAge=age;retained.update(t,0);
    if(retained.active){const hidden=editing()||!p.visible;if(c.hidden!==hidden)c.hidden=hidden;retained.markDirect();notifyVisualCompositeTransform(c);return;}
   }
   paint(t,age);
  });
 }
 const glow=paintKitchenGlow;
 function line(g,color,width,...coords){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();
  for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
  g.stroke();
 }
 function dot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
 }
 function fade(id,a){
  const p=part(id);if(!p.visible)return;
  const el=p.sprite;changed.add(el);
  if(el.style.opacity!==String(a))el.style.opacity=a;
 }
 layer('clock-face',1042,406,34,46,g=>{
  const now=new Date(),seconds=now.getSeconds()+now.getMilliseconds()/1000;
  const minutes=now.getMinutes()+seconds/60,hours=now.getHours()+minutes/60;
  g.translate(1059,429);g.transform(.68,-.17,0,1,0,0);
  dot(g,0,0,18,'#ffdfa1');
  for(let i=0;i<12;i++){
   line(g,'#703626',i%3?1.3:2.4,0,-17,0,i%3?-15:-13);g.rotate(tau/12);
  }
  g.lineCap='round';
  for(const [id,f,len,w,color] of [['clock-hour-hand',hours/12,9,3.1,'#39192c'],['clock-minute-hand',minutes/60,14,2.2,'#321b34'],[null,seconds/60,16,1.4,'#e02f26']]){
   if(id&&!part(id).visible)continue;
   g.save();g.rotate(f*tau);line(g,color,w,0,3,0,-len);g.restore();
  }
  dot(g,0,0,2.1,'#832833');
 });
 // A small night landscape is shared by the doorway and the passage beyond it.
 function night(g,t){
  const sky=g.createLinearGradient(0,-120,0,120);
  ['#100937','#32207b','#9880ff','#ffc0ca','#53399c','#15113e'].forEach((c,i)=>sky.addColorStop([0,.32,.51,.59,.62,1][i],c));
  g.fillStyle=sky;g.fillRect(-230,-135,460,270);
  for(let i=0;i<240;i++){
   const x=(i*137.33)%446-223,y=-118+(i*43.737)%132;
   g.globalAlpha=.65+.29*sin(i+t*1.2);
   dot(g,x,y,i%9?.45:1,'#d6ffff');
  }
  g.globalAlpha=1;
  glow(g,2,-12,37,'#95eeff',.92);dot(g,2,-12,10,'#eeffff');
  for(let j=0;j<3;j++){
   g.beginPath();g.moveTo(-230,24);
   for(let x=-230;x<=230;x+=2){
    const h=12+5*j+sin(x*.12+j)*4+sin(x*.37)*1.3-Math.min(19,Math.abs(x)*.55);
    g.lineTo(x,h);
   }
   g.lineTo(230,25);g.fillStyle=['#7152b4','#462d91','#201257'][j];g.fill();
  }
  for(let i=0;i<40;i++){
   const y=26+i*2.4,x=sin(i*78+t)*(.08*y);
   line(g,i%3?'#b390ff88':'#ffe7edcc',1.1,x-y*.13,y,x+y*.13,y);
  }
 }
 // Register the stone reveal and the moving sky in a single coordinate
 // system. The narrow shaded return at the right is part of the arch.
 const concept=new Image();
 concept.src=assetUrl('layered/realm-concept.webp');
 const masonry=new Path2D('M9 177V72C9 39 36 13 61 13C88 11 110 31 110 66V164L101 167 89 164 21 179Z');
 const opening=new Path2D('M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z');
 let portalArtKey=null;
 function portalDirtyRegion(scale){
  // The enclosing masonry is fixed once concept art arrives. Publish it
  // completely on readiness changes; otherwise only the vortex opening.
  const key=concept.src+':'+concept.naturalWidth;
  if(key!==portalArtKey){portalArtKey=key;return null;}
  return portalVortexDirtyRect.map(value=>value*scale);
 }
 const staticPortal=sceneV2Profile(runtimeOptions.batch)?.retainedPortalBackdrop===true;
 let backdrop=null,backdropKey=null,backdropBuilds=0,backdropUses=0,backdropFailed=false;
 function portalCoordinates(g){
  g.translate(834,317);g.scale(1.55,1.55);
 }
 function portalOpening(g){
  g.clip(opening);g.translate(55,98);g.transform(1,-.19,0,1.72,0,0);
 }
 function paintPortalBackdrop(g){
  portalCoordinates(g);
  g.save();g.clip(masonry);
  if(concept.naturalWidth){
   g.drawImage(concept,505,200,122,184,0,0,122,184);
  }
  g.restore();
  portalOpening(g);
  const sky=g.createRadialGradient(0,0,0,0,0,48);
  ['#d1ffff','#775bf5','#372a9b','#211361','#110c3c'].forEach((c,i)=>sky.addColorStop([0,.09,.32,.75,1][i],c));
  g.fillStyle=sky;g.fillRect(-48,-60,96,120);
 }
 function drawPortalBackdrop(g){
  const key=concept.src+':'+concept.naturalWidth+':'+g.canvas.width+':'+g.canvas.height;
  if(backdropFailed){paintPortalBackdrop(g);return;}
  if(!backdrop||backdropKey!==key){
   try{
    const prepared=canvas(g.canvas.width,g.canvas.height),pg=canvas2D(prepared);
    if(!pg)throw Error('Portal backdrop context unavailable');
    const density=g.canvas.width/185;
    pg.setTransform(density,0,0,density,-828*density,-315*density);
    paintPortalBackdrop(pg);
    prepared.addEventListener('contextlost',()=>{if(backdrop===prepared){backdrop=null;backdropFailed=true;}},{once:true});
    backdrop=prepared;backdropKey=key;backdropBuilds++;
   }catch{backdrop=null;backdropFailed=true;paintPortalBackdrop(g);return;}
  }
  // Exact physical pixel copy with source-over into the cleared canvas.
  // Restore the original opening clip/coordinate frame for moving light.
  g.save();g.resetTransform();
  try{g.drawImage(backdrop,0,0);}
  catch{g.restore();backdrop=null;backdropFailed=true;paintPortalBackdrop(g);return;}
  g.restore();portalCoordinates(g);portalOpening(g);backdropUses++;
 }
 function paintPortal(g,t,age,retain=staticPortal){
  const a=age('portal'),pull=a<2?sin(Math.PI*a/2):0;
  if(retain)drawPortalBackdrop(g);else paintPortalBackdrop(g);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<74;i++){
   const b=i*2.4+t*.09,r=3+(i*17.31+t*.9)%49;
   g.globalAlpha=.42+.33*sin(t*1.15+i);
   dot(g,r*cos(b),r*sin(b),i%9?.29:.62,'#bbeaff');
  }
  for(let j=0;j<3;j++){
   const phase=t*.34+j*tau/3+pull*.9;
   g.beginPath();
   for(let i=0;i<=155;i++){
    const u=i/155,b=phase+u*8.1,r=(3+u*33)*(1+.035*sin(4*b+t*.6));
    g.lineTo(r*cos(b),r*sin(b));
   }
   const color=j===0?'#59ceff':j===1?'#b877ff':'#428bff';
   const tint=g.createRadialGradient(0,0,0,0,0,38);
   tint.addColorStop(0,color);tint.addColorStop(.7,color);tint.addColorStop(.91,color+'55');tint.addColorStop(1,color+'00');
   g.lineCap='round';
   for(const [w,alpha] of [[6,.08],[2.5,.2],[.72,.72]]){
    g.strokeStyle=tint;g.lineWidth=w;g.globalAlpha=alpha;g.stroke();
   }
  }
  g.globalAlpha=.9;glow(g,0,0,8+pull*14,'#79edff',.65);
  dot(g,0,0,1.7+pull*4,'#ecffff');
 }
 layer('portal-vortex',828,315,185,300,paintPortal,{dirtyRegion:portalDirtyRegion});
 if(staticPortal&&runtimeOptions.debug==='1'){
  stage.portalBackdropStats=()=>({builds:backdropBuilds,uses:backdropUses,failed:backdropFailed,conceptReady:!!concept.naturalWidth});
  // Same-context flags, true authored raster and fixed phase. Readback is
  // diagnostic only; never call this from a presentation frame.
  stage.portalBackdropProof=()=>{
   const w=185*rasterScale,h=300*rasterScale;
   const control=canvas(w,h),candidate=canvas(w,h);
   const cg=canvas2D(control),bg=canvas2D(candidate);
   const paint=(g,t,a,cached)=>{
    g.setTransform(rasterScale,0,0,rasterScale,-828*rasterScale,-315*rasterScale);
    g.clearRect(828,315,185,300);g.save();paintPortal(g,t,()=>a,cached);g.restore();
   };
   let pairs=[];
   for(const [t,a] of [[0,50],[.25,50],[1.7,.1],[5.8,.8],[17.9,1.3],[87.4,1.99],[250.3,50],[4321.1,50]]){
    paint(cg,t,a,false);paint(bg,t,a,true);
    const original=cg.getImageData(0,0,w,h).data,retained=bg.getImageData(0,0,w,h).data;
    let sum=0,max=0,alpha=0,above=0;
    for(let i=0;i<original.length;i+=4){
     let px=0;for(let c=0;c<4;c++){const diff=Math.abs(original[i+c]-retained[i+c]);sum+=diff;px=Math.max(px,diff);max=Math.max(max,diff);if(c===3)alpha=Math.max(alpha,diff);}
     if(px>10)above++;
    }
    pairs.push({t,a,mean:sum/original.length,max,alpha,fractionAbove10:above/(w*h)});
   }
   const durations=[];
   for(const retained of [false,true,true,false]){
    const g=retained?bg:cg;const begin=performance.now();
    for(let i=0;i<60;i++)paint(g,i/30,50,retained);
    // Flush each complete batch outside visible presentation.
    g.getImageData(0,0,1,1);
    durations.push({retained,ms:performance.now()-begin});
   }
   return {pairs,durations,builds:backdropBuilds,uses:backdropUses};
  };
 }
 function enter(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||stage.querySelector('.passage'))return;
  const door=part('portal-vortex').sprite.getBoundingClientRect(),box=stage.getBoundingClientRect();
  const x=door.left+door.width/2,y=door.top+door.height/2;
  const bot=document.getElementById('layered-player');
  let flight;
  if(bot&&!bot.hidden){
   const b=bot.getBoundingClientRect(),dx=x-b.left-b.width/2,dy=y-b.top-b.height/2;
   flight=bot.animate([{translate:'0 0',scale:1,opacity:1},{offset:.24,translate:dx+'px '+dy+'px',scale:.06,opacity:0},{offset:.83,opacity:0,scale:.06},{opacity:1,scale:1,translate:'0 0'}],{duration:3400,easing:'ease-in-out'});
  }
  const c=document.createElement('canvas');c.className='passage';c.width=1344;c.height=756;
  c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
  stage.append(c);
  const g=canvas2D(c),start=performance.now(),cx=(x-box.left)*1344/box.width,cy=(y-box.top)*756/box.height;
  function travel(now){
   const t=(now-start)/1000;
   if(t>=3.4||editing()||root.hidden){c.remove();flight?.cancel();return}
   const f=ease((t-.45)/1.1)*ease((3.4-t)/.94);
   g.clearRect(0,0,1344,756);
   if(f>0){
    g.save();g.translate(cx+(672-cx)*f,cy+(378-cy)*f);
    g.scale(1+2.2*f,1+2.2*f);
    g.beginPath();g.ellipse(0,0,26+230*f,60+185*f,0,0,tau);g.clip();
    night(g,now/1000);
    g.globalCompositeOperation='lighter';
    for(let i=0;i<140;i++){
     const b=i*2.4+t*.22,r=16+250*((i*.618+t*.5)%1)**2;
     line(g,'#81eaff99',.6,r*cos(b),r*sin(b),r*1.07*cos(b),r*1.07*sin(b));
    }
    g.restore();
   }
   requestSceneFrame(travel);
  }
  requestSceneFrame(travel);
 }
 for(const [id,x,y,r] of [['stair-lantern',382,324,63],['portal-globe',931,303,85],['wall-lantern',1047,353,72],['range-light',745,359,88],['shelf-lamp',582,401,51],['left-wall-light',498,447,49],['beacon-light',862,32,26]]){
  layer(id,x-r,y-r,r*2,r*2,(g,t)=>{
   const light=kitchenLightStrength(t,x);
   glow(g,x,y,r,'#ff8a24',light);glow(g,x,y,r*.33,'#fff49e',light+.075);
  },{retainedMotion:visual=>createKitchenLightMotion(visual,x,y,r)});
 }
 layer('soup-surface',589,445,100,104,(g,t,age)=>{
  const boost=Math.exp(-age('soup')*1.6);
  glow(g,638,526,39,'#ffaa16',.35+.14*sin(t*5));
  for(let i=0;i<13;i++){
   const f=(t*(.85+i%3*.14)+i*.381)%1;
   dot(g,614+i*4,528+sin(i*9)*2-f*f*(6+boost*21),sin(f*Math.PI)*2.5,'#fff8b9');
  }
  if(!part('steam').visible)return;
  for(let i=0;i<3;i++)for(let j=0;j<32;j++){
   const f=(j/32+t*.52+i*.32)%1;
   g.globalAlpha=.13*sin(f*Math.PI);
   dot(g,622+i*15+sin(f*8-t*3+i)*7,523-f*66,2+f*5,'#ffeada');
  }
 });
 function stamp(g,id){
  const p=part(id);if(p.visible)g.drawImage(p.sprite,p.x+192,p.y+18);
 }
 const doors=['fridge-left-door','fridge-right-door','fridge-left-display','fridge-right-display','fridge-note'];
 layer('fridge',633,393,188,182,(g,t,age)=>{
  const a=age('fridge'),open=ease(a/.52)*ease((3.6-a)/.65);
  if(!open)return;
  for(const id of doors)fade(id,0);
  g.save();g.translate(690,418);g.transform(1,.15,0,1,0,0);
  g.fillStyle='#275173';g.fillRect(0,0,74,101);
  g.fillStyle='#a4edf7';g.fillRect(4,5,66,92);
  for(let row=0;row<3;row++){
   const y=32+row*31;
   for(let i=0;i<4;i++){
    const x=9+i*15,h=12+(i*7+row*3)%11;
    g.fillStyle=['#ff7755','#73984f','#fff4cf','#e9a138'][(i+row)%4];
    g.fillRect(x,y-h,10,h);g.fillRect(x+2,y-h-3,6,4);
    g.fillStyle='#ffffffbb';g.fillRect(x+1,y-h+4,8,4);
   }
   line(g,'#fff',3,5,y,69,y);
  }
  g.restore();glow(g,727,473,89,'#83eeff',open*.44);
  for(const side of [-1,1]){
   const x=side<0?690:764,angle=open*2.03;
   g.save();g.translate(x,0);g.transform(cos(angle),-side*.48*sin(angle),0,1,0,0);g.translate(-x,0);
   for(const id of side<0?[doors[0],doors[2]]:[doors[1],doors[3],doors[4]])stamp(g,id);
   g.restore();
  }
  for(let i=0;i<9;i++){
   const f=(t*.69+i*.23)%1,x=696+i*8,y=532-75*f;
   g.globalAlpha=open*sin(f*Math.PI);line(g,'white',1.6,x-3,y,x+3,y);line(g,'white',1.6,x,y-4,x,y+4);
  }
 },{activeWhen:age=>age('fridge')<3.6});
 // Rotate the original rim and feed around the mast. The rim's short axis
 // is the foreshortened normal of the dish, measured from the source art.
 layer('satellite-dish',861,-12,176,157,(g,t,age)=>{
  const f=age('dish')/2.65;if(f>=1)return;
  const a=tau*ease(f),mix=clamp(Math.min(f,1-f)*14);
  fade('satellite-dish',1-mix);fade('dish-receiver',1-mix);
  g.globalAlpha=mix;
  // Camera up is (0,-.94,.342). Resolve the normal in that basis.
  const u=.53*cos(a)+.10*sin(a),v=.10*cos(a)-.53*sin(a);
  const ny=-.79+.342*v,nz=.287+.94*v;
  const x=946+14*u/.53,y=76+9*(v-.10);
  const angle=Math.atan2(u,-ny),short=52*Math.abs(nz);
  const tip=[x+29*u/.53,y+46*ny];
  function feed(){
   if(!part('dish-receiver').visible)return;
   const sx=x-u*9,sy=y-ny*9;
   dot(g,sx,sy,8,'#3f2741');dot(g,sx,sy,6,'#fff0d9');
   line(g,'#23182e',5,sx,sy,...tip);line(g,'#beb4d3',2,sx,sy,...tip);
   g.save();g.translate(tip[0]-989,tip[1]-41);
   const p=part('dish-receiver');
   g.drawImage(p.sprite,980-p.x-192,31-p.y-18,18,18,980,31,18,18);
   g.restore();
  }
  // The cutout includes the top of the mast. Bridge it to the fixed pedestal.
  line(g,'#291b33',17,946,129,944,108);
  line(g,'#ad94a8',12,946,129,944,108);
  line(g,'#fbe4cd',3,951,129,949,110);
  line(g,'#2a203e',18,944,115,x,y);
  line(g,'#877391',11,944,115,x,y);
  dot(g,944,109,10,'#342241');dot(g,944,109,7,'#9586a1');
  if(nz<0)feed();
  g.save();g.translate(x,y);g.rotate(angle);
  const shell=g.createLinearGradient(-52,0,52,0);
  ['#372845','#84668c','#d8bfd0','#665378','#2e2341'].forEach((c,i)=>shell.addColorStop(i/4,c));
  g.beginPath();g.moveTo(-52,0);g.bezierCurveTo(-49,short+21,49,short+21,52,0);
  g.fillStyle=shell;g.fill();g.strokeStyle='#281935';g.lineWidth=2;g.stroke();
  g.beginPath();g.ellipse(0,0,52,Math.max(.6,short),0,0,tau);
  g.fillStyle=shell;g.fill();g.stroke();
  if(nz>0){
   g.save();g.clip();g.scale(1,short/19.8);g.rotate(-.611);g.translate(-960,-76);
   stamp(g,'satellite-dish');
   // Fill the receiver socket before drawing the independently projected feed.
   const enamel=g.createLinearGradient(966,50,942,91);
   enamel.addColorStop(0,'#c59bb6');enamel.addColorStop(.59,'#e2b6c2');enamel.addColorStop(1,'#ffe8c6');
   g.beginPath();g.moveTo(940,82);g.lineTo(969,45);g.lineTo(983,54);
   g.lineTo(964,82);g.lineTo(971,96);g.lineTo(953,99);g.fillStyle=enamel;g.fill();
   g.restore();
   g.beginPath();g.ellipse(0,0,52,Math.max(.6,short),0,0,tau);
   g.lineWidth=2;g.strokeStyle='#ffede0';g.stroke();
  }
  g.restore();
  if(nz>=0)feed();
 },{activeWhen:age=>age('dish')<2.65});
 layer('chef-far-hand',546,446,134,114,(g,t,age)=>{
  const cycle=Math.min(age('chef'),t%14);
  const taste=ease(cycle/.85)*ease((2.1-cycle)/.75);
  const x=638+13*cos(3*t),y=525+3*sin(3*t);
  const tx=x+(573-x)*taste,ty=y+(506-y)*taste;
  const hx=602-9*taste+3*cos(3*t),hy=528-10*taste;
  line(g,'#452139',5,hx,hy,tx,ty);line(g,'#ffd389',2,hx,hy-1,tx,ty-1);
  g.fillStyle='#54263b';g.beginPath();g.ellipse(tx,ty,7,3,-.18,0,tau);g.fill();
  line(g,'#ffc052',2,tx-4,ty-1,tx+4,ty-2);
  if(taste>.86){
   g.globalAlpha=(taste-.86)/.14;
   line(g,'#ff86ac',4,592,467,596,471,600,465);
  }
 });
 layer('toast',436,420,70,92,(g,t,age)=>{
  const f=age('toast')/1.3;if(f>=1)return;
  const rise=4*f*(1-f);
  fade('toast',0);g.translate(471,499-rise*60);g.rotate(-.16+sin(tau*f)*.28);
  g.scale(1,.24+.76*rise);
  g.fillStyle='#f1a64c';g.strokeStyle='#602b21';g.lineWidth=2.5;
  g.beginPath();g.moveTo(-13,12);g.lineTo(-13,-4);g.bezierCurveTo(-25,-21,25,-21,13,-4);g.lineTo(13,12);g.closePath();g.fill();g.stroke();
  g.fillStyle='#ffdd86';g.fillRect(-9,-9,18,18);g.fillStyle='#fffaaf';g.fillRect(-4,-5,9,8);
 },{activeWhen:age=>age('toast')<1.3});
 for(const [id,x,y] of [['left-wisteria-long',465,236],['right-wisteria-tail',838,277]]){
  layer(id,x-51,y-28,105,155,(g,t)=>{
   for(let i=0;i<4;i++){
    const p=wisteriaPetalPose(i,t,x,y);
    g.globalAlpha=p.alpha;g.fillStyle=p.color;
    g.beginPath();g.ellipse(p.x,p.y,3,1.6,p.angle,0,tau);g.fill();
   }
  },{dirtyRegion:createWisteriaDirtyRegions(x,y)});
 }
 // Keep the attachment seam still while a wave passes through the valance.
 layer('striped-awning',457,212,340,166,(g,t)=>{
  const p=part('striped-awning');fade(p.id,0);
  for(let x=0;x<p.w;x+=2){
   const h=p.h+sin(t*1.23+x*.042)*1.85;
   g.drawImage(p.sprite,x,0,2,p.h,p.x+192+x,p.y+18,2,h);
  }
 });
 function action(e){
  if(editing()||root.hidden||e.target.closest('button,input,select,details,a'))return;
  const stone=root.querySelector('[data-kitchen-part="gateway-stonework"]');
  if(stone?.pin&&part('portal-vortex').visible){
   const r=stone.getBoundingClientRect();
   const x=(e.clientX-r.left)/r.width*stone.width,y=(e.clientY-r.top)/r.height*stone.height;
   if(Math.abs(x-stone.pin.x)<stone.pin.w&&Math.abs(y-stone.pin.y)<stone.pin.h)return 'portal';
  }
  for(const id of [...pans,'toast','toaster','brass-bell','chime-frame','chef-head','chef-body','satellite-dish','dish-receiver','dish-base','fridge','soup-pot','steam','portal-vortex']){
   const p=part(id);if(!p.visible)continue;
   const b=p.sprite.getBoundingClientRect();
   if(!p.visible||e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)continue;
   if(id.startsWith('toast'))return 'toast';
   if(id.startsWith('chef'))return 'chef';
   if(id==='brass-bell'||id==='chime-frame')return 'bell';
   return pans.includes(id)?id:id==='fridge'?id:id==='portal-vortex'?'portal':id.includes('dish')?'dish':'soup';
  }
 }
 stage.addEventListener('click',e=>{
  const id=action(e);if(!id)return;
  const now=performance.now()/1000;
  if(id==='dish'&&now-starts.get(id)<2.65)return;
  if(id==='portal'){
   stage.dispatchEvent(new Event('portal-enter'));
   enter();
  }
  starts.set(id,now);
 });
 let last=-1;
 let tickRAF=null,resumeAmbientAt=-Infinity;
 function queuetick(){if(tickRAF===null&&!document.hidden)tickRAF=requestSceneFrame(tick)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(tickRAF!==null)cancelSceneFrame(tickRAF);tickRAF=null}else queuetick()});
 function tick(ms){
  tickRAF=null;if(document.hidden)return;queuetick();
  if(root.hidden||document.hidden||document.documentElement.classList.contains('profile-static'))return;
  const profile=sceneV2Profile(runtimeOptions.batch),priority=sceneInputPriority(stage,profile);
  if(!profile?.ambientContinuity&&priority.holdAmbient&&!priority.kitchenActing){resumeAmbientAt=ms+350;return;}
  if(!priority.kitchenActing&&ms<resumeAmbientAt)return;
  // Offset the two kitchen passes by one 60 Hz frame.
  const slot=Math.floor(ms*((priority.kitchenActing?24:profile?.ambientContinuity&&priority.holdAmbient?4:profile?.kitchenHz??30)/1000));
  if(last===slot)return;
  last=slot;const started=profiling?performance.now():0;
  [changed,previous]=[previous,changed];
  const t=ms/1000,age=id=>t-(starts.get(id)??-Infinity);
  for(const effect of effects)effect(t,age);if(profiling)root.dataset.effectMs=(performance.now()-started).toFixed(2);
  if(editing()){starts.clear();restoreInactive();return}
  function swing(id,angle){
   const p=part(id),el=p.sprite;if(!p.visible)return;changed.add(el);
   el.style.transformOrigin=p.pivot[0]*100/p.w+'% '+p.pivot[1]*100/p.h+'%';
   el.style.rotate=angle+'rad';
  }
  fade('clock-hour-hand',0);fade('clock-minute-hand',0);
  swing('clock-pendulum',.105*sin(t*Math.PI));
  fade('steam',.48+.22*sin(3*t));
  const bell=age('bell');
  if(bell<3)swing('brass-bell',.36*sin(14*bell)*Math.exp(-1.5*bell));
  for(const id of ['chef-left-eye','chef-right-eye']){
   if(!part(id).visible)continue;
   const el=part(id).sprite;changed.add(el);
   el.style.scale='1 '+(1-.94*Math.max(0,1-Math.abs(t%4.7-2.4)/.14));
  }
  swing('chef-far-hand',.1*sin(3*t));
  for(const [i,id] of ['left-wisteria-long','left-wisteria-short','right-wisteria-tail'].entries())
   swing(id,.019*sin(t*.95+i)+.006*sin(2*t+i));
  for(const id of pans){
   const a=age(id);if(a<2.8)swing(id,.275*sin(a*10)*Math.exp(-1.53*a));
  }
  restoreInactive();
 }
 queuetick();
}

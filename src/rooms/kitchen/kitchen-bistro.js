import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {sceneInputPriority} from '../../engine/render/scene-v2/input-budget.js';
import {isRetiredKitchenPart} from "./kitchen-retirement.js";
import {canvas2D} from "../../engine/render/canvas-context.js";
import {buildBistroMasonry} from './bistro-masonry-art.js';
import {panSpecs,outline} from './bistro-art-data.js';
import {createBistroSurfaces} from './bistro-surfaces.js';
import {mountBistroStools} from './bistro-stools.js';
import {createBistroComposite} from './bistro-composite.js';
import {W,H,X,Y,rasterScale,canvas,profiling} from "./kitchen-art.js";
import {runtimeOptions} from "../../app/runtime-options.js";
import {assetUrl} from "../../app/asset-url.js";

// Load only an exact cached compact masonry canvas. The native path is
// authoritative and remains available if any asset or metadata is missing.
export async function loadBistroMasonry(){
 if(rasterScale!==1||runtimeOptions.kitchenMasonry!=='baked')return null;
 try{
  const metadata=fetch(assetUrl('layered/prepared-kitchen/masonry.json')).then(r=>{if(!r.ok)throw Error('Missing masonry metadata');return r.json()});
  const image=new Image();image.src=assetUrl('layered/prepared-kitchen/masonry.png');
  const [meta]=await Promise.all([metadata,image.decode()]);
  const pin=meta.pin;
  if(meta.version!==1||meta.width!==628||meta.height!==433||image.naturalWidth!==628||image.naturalHeight!==433||
   !pin||![pin.x,pin.y,pin.w,pin.h].every(Number.isFinite)||pin.x<0||pin.y<0||pin.x>628||pin.y>433||pin.w<=0||pin.h<=0)throw Error('Invalid masonry cache');
  return {image,pin};
 }catch{return null;}
}

// The kitchen shares the second atlas already decoded for the greenhouse chair.
// Coordinates below are in that atlas. Only the rear masonry stays on the wall.
export async function mountBistro({root,parts,base,preparedMasonry=null}){
 const stage=document.getElementById('layered-stage'),art=stage.accentAtlas;
 await art.decode();
 const prepared=preparedMasonry?await preparedMasonry:null;
 const kitchen=document.createElement('div');
 kitchen.id='arched-kitchen';
 // Native house span x=41..404, y=98..374. Keep the outer roof and portal.
 kitchen.style.cssText='position:absolute;left:'+((9+42*.744-27)/523*100)+'%;top:'+((14+118*.714)/424*100)+'%;width:'+(488*.744/523*100)+'%;height:'+(388*.714/424*100)+'%;pointer-events:none;z-index:240;filter:saturate(.76) brightness(.97) contrast(.91)';
 const hits=[],reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const {sin,cos,PI}=Math;
 let t=0,dim=false;
 const {surface,adopt,draw,piece,animate,spin,layers,dynamicSources,rotatingSources}=createBistroSurfaces({kitchen,art,clock:()=>t});
 if(prepared){
  const cachedMasonry=surface('gateway-stonework',42,118,628,433);
  cachedMasonry.drawImage(prepared.image,42,118);
  cachedMasonry.canvas.pin={...prepared.pin};
  kitchen.dataset.masonryPreparation='baked';
 }else{
  performance.mark('realm-bistro-masonry-start');
  const native=buildBistroMasonry(art,rasterScale,canvas);
  performance.mark('realm-bistro-masonry-ready');
  adopt('gateway-stonework',[42,118,628,433],native.canvas);
  kitchen.dataset.masonryPreparation='native';
 }
 function press(box,fn){hits.push({box,fn})}
 function age(box,...extra){
  let start=-50,stillActive=false;
  for(const bounds of [box,...extra])press(bounds,()=>{if(reduced.matches)stillActive=!stillActive;else start=t;});
  // Reduced motion intentionally freezes the clock, but its interactive
  // still frame must not inherit a moving animation's elapsed timestamp.
  return ()=>reduced.matches?(stillActive?1:50):t-start;
 }
 // A frozen clock cannot be the only paint key for an interactive effect.
 // Keep the normal time key and a separate reduced-motion toggle key.
 const effectPhase=(elapsed,duration=Infinity)=>()=>reduced.matches?'still:'+elapsed():elapsed()<duration?t:0;
 function pulse(a,len){return a<len?sin(PI*a/len)**2:0}
 function glow(g,x,y,r,tint,a){
  const f=g.createRadialGradient(x,y,0,x,y,r);
  f.addColorStop(0,tint);f.addColorStop(1,tint+'00');g.save();g.globalAlpha=a;g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);g.restore()
 }
 // Clip the old balcony out of the backing layer so the house floor shows
 // through between the stools and beneath the kitchen counter.
 const backing=canvas2D(base);
 backing.save();backing.globalCompositeOperation='destination-out';
 backing.fill(new Path2D('M32 536L450 487L635 493L642 529L737 529L737 636L724 730H25Z'));
 backing.restore();
 // Extract the trailing ivy by pigment so gaps between pairs of leaves
 // stay open over both the bricks and the violet return.
 const ivy=canvas(47,168),leaves=canvas2D(ivy);
 leaves.drawImage(art,499,162,47,168,0,0,47,168);
 const pixels=leaves.getImageData(0,0,47,168),rgba=pixels.data;
 for(let i=0;i<rgba.length;i+=4){
  const x=i/4%47,y=Math.floor(i/188);
  const r=rgba[i],v=rgba[i+1],b=rgba[i+2];
  rgba[i+3]*=Math.min(1,Math.max(0,(v-.72*r+2)/12))*Math.min(1,Math.max(0,(v-b+1)/12));
  // The lamp next to the vine is the same gold as its tips. Follow
  // the narrowing stem to keep that sliver out of the leaf mask.
  if((y>53&&x>30)||(y>65&&x>26)||(y>91&&x>24)||(y>76&&x<6))rgba[i+3]=0;
 }
 leaves.putImageData(pixels,0,0);
 const ivyBox=[490,154,85,183],ivyAngle=()=>.011*sin(t*.69);
 function paintIvy(g,angle){
  g.translate(511,162);g.rotate(angle);
  g.transform(1.24,0,.018,.94,0,0);
  g.shadowColor='#1a0e1ccc';g.shadowBlur=4;g.shadowOffsetY=3;
  g.drawImage(ivy,-11,0);
 }
 if(sceneV2Profile(runtimeOptions.batch)?.staticIvy){
  // The vine is a single immutable, shaded sprite. Sway its original
  // hinge instead of rasterizing the same leaves and shadow every tick.
  const g=surface('gateway-ivy',...ivyBox),c=g.canvas;
  g.save();paintIvy(g,0);g.restore();
  const pivot=[511-ivyBox[0],162-ivyBox[1]];
  c.style.transformOrigin=pivot[0]/ivyBox[2]*100+'% '+pivot[1]/ivyBox[3]*100+'%';
  spin(c,()=>ivyAngle()*180/PI);
  c.dataset.staticIvy='true';
  if(runtimeOptions.debug==='1')c.gatewayIvyProof=angles=>angles.map(angle=>{
   const a=canvas(c.width,c.height),b=canvas(c.width,c.height),x=canvas2D(a,{willReadFrequently:true}),y=canvas2D(b,{willReadFrequently:true});
   x.setTransform(rasterScale,0,0,rasterScale,-ivyBox[0]*rasterScale,-ivyBox[1]*rasterScale);
   x.save();paintIvy(x,angle);x.restore();
   const px=pivot[0]*rasterScale,py=pivot[1]*rasterScale;
   y.translate(px,py);y.rotate(angle);y.translate(-px,-py);y.drawImage(c,0,0);
   const u=x.getImageData(0,0,a.width,a.height).data,v=y.getImageData(0,0,b.width,b.height).data;
   let sum=0,peak=0,changed=0,over10=0;
   for(let i=0;i<u.length;i+=4){
    let delta=Math.abs(u[i+3]-v[i+3]);
    for(let j=0;j<3;j++)delta=Math.max(delta,Math.abs(Math.round(u[i+j]*u[i+3]/255)-Math.round(v[i+j]*v[i+3]/255)));
    sum+=delta;peak=Math.max(peak,delta);changed+=Number(delta!==0);over10+=Number(delta>10);
   }
   return {angle,mean:sum/(u.length/4),max:peak,fractionChanged:changed/(u.length/4),fractionAbove10:over10/(u.length/4)};
  });
 }else animate('gateway-ivy',ivyBox,g=>paintIvy(g,ivyAngle()));
 // Fit each path to the original cookware, then pivot at its fixed hook
 // instead of importing the old shadow or part of the wall into the motion.
 const pendulum=(a,sign)=>a>0&&a<3?sign*14.2*sin(a*9.2)*Math.exp(-1.57*a):0;
 for(const [i,[x,y,rx,ry,top,hx]] of panSpecs.entries()){
  const a=age([x-rx-2,top,x+rx+2,y+ry+3]),Y=y-ry+2;
  const shape='M'+(hx-2)+' '+top+'L'+(hx+1.9)+' '+top+
    'L'+(x+2.1)+' '+(Y+1)+'L'+(x-2.1)+' '+(Y+1)+'Z M'+(x-rx)+' '+y+
    'a'+rx+' '+ry+' 0 1 0 '+(2*rx)+' 0a'+rx+' '+ry+' 0 1 0 '+(-2*rx)+' 0Z';
  const pan=piece('hanging-pan-'+i,[x-rx-3,top-1,rx*2+6,y+ry-top+5],shape,[hx,top]);
  spin(pan,()=>reduced.matches?0:pendulum(a(),i%2?-1:1))
 }
 const easeDoor=q=>{const u=Math.max(0,Math.min(1,q));return u*u*(3-2*u)};
 let action={at:-50,from:0,to:0};
 const fridge=()=>{
  const age=t-action.at;
  if(reduced.matches)return action.to;
  if(action.to===1&&age>3.3)return 1-easeDoor((age-3.3)/.72);
  return action.from+(action.to-action.from)*easeDoor(age/(action.to?.65:.55))
 };
 function toggleFridge(){
  const from=fridge(),closing=action.to===1&&(reduced.matches||t-action.at<3.3);
  action={at:t,from,to:closing?0:1};
 }
 press([431,274,505,391],toggleFridge);
 press([477,391,505,423],toggleFridge);
 press([505,284,521,379],()=>{if(fridge()>.7)toggleFridge()});
 piece('enamel-fridge',[428,269,78,162],'M432 275L453 269L499 280L502 416L484 426L432 414Z');
 const fridgeDoor=new Path2D('M434 277L497 284V362L434 352Z');
 const shelfPlate=canvas(126,170),shelfPen=canvas2D(shelfPlate);
 const fridgeFace=(g,d,fill,edge,wide=.72)=>{
  const p=typeof d==='string'?new Path2D(d):d;g.fillStyle=fill;g.fill(p);
  if(edge){g.strokeStyle=edge;g.lineWidth=wide;g.stroke(p)}
 };
 const tint=(g,x0,y0,x1,y1,stops)=>{
  const s=g.createLinearGradient(x0,y0,x1,y1);
  stops.forEach((c,i)=>s.addColorStop(i/(stops.length-1),c));return s
 };
 shelfPen.scale(2,2);shelfPen.translate(-434,-277);
 shelfPen.clip(fridgeDoor);
 fridgeFace(shelfPen,'M434 277L497 284V363L434 353Z','#5b4856');
 fridgeFace(shelfPen,'M438 282L493 288V357L438 348Z','#d3bbad','#7b6171',1.4);
 fridgeFace(shelfPen,'M439 284L490 289V352L440 344Z',tint(shelfPen,440,284,489,351,['#9fb7bc','#ded4c0','#afaaae']));
 fridgeFace(shelfPen,'M439 284L445 289V342L440 344Z','#788694');
 fridgeFace(shelfPen,'M490 289L493 288V357L490 351Z','#71697b');
 fridgeFace(shelfPen,'M449 288L474 291V292.6L449 289.6Z','#fff3c5');
 shelfPen.save();shelfPen.transform(1,.122,0,1,440,286);
 function jar(g,x,y,w,h,c0,c1){
  const cap=Math.min(3,w*.29);
  fridgeFace(g,`M${x+cap} ${y-h-2}h${w-2*cap}v3l${cap} 2v${h-2}q${-w*.5} 2 ${-w} 0v${2-h}l${cap} -2Z`,
   tint(g,x,y,x+w,y,[c0,c1,c0]),'#59465688');
  fridgeFace(g,`M${x+cap-.45} ${y-h-3}h${w-2*cap+.9}v2.75h${2*cap-w-.9}Z`,'#c6a27b');
  fridgeFace(g,`M${x+1} ${y-h+5}h${w-2}v${h*.29}h${2-w}Z`,'#fae1b9bb');
  g.fillStyle='#f9ece286';g.fillRect(x+1.35,y-h+4,.8,h-4.5);
 }
 jar(shelfPen,3,25,10.5,14,'#8e594d','#ddb282');
 jar(shelfPen,18,25,12,17,'#687159','#a9b997');
 jar(shelfPen,36,25,11,10,'#93715c','#d6ac7d');
 jar(shelfPen,7,53,9,12.8,'#83586d','#d6a6a4');
 jar(shelfPen,21,53,12,9.7,'#8e6372','#cfa7b6');
 fridgeFace(shelfPen,'M35 48L44 45 48 47V54H35Z','#b49964','#735d59');
 for(const y of [26,54]) {
  fridgeFace(shelfPen,`M2 ${y-1.5}H48L51 ${y+.5}H1Z`,'#eee2c8');
  fridgeFace(shelfPen,`M1 ${y+.5}H51V${y+3}H1Z`,'#9f99a6','#675d72');
  fridgeFace(shelfPen,`M2 ${y+.25}H50V${y+.9}H2Z`,'#f2e9d2');
 }
 shelfPen.restore();
 const hingeX=497,hingeY=284;
 animate('refrigerator-door',[426,264,106,119],g=>{
  const progress=fridge();
  if(progress<.001)return;
  g.drawImage(shelfPlate,434,277,63,85);
  const theta=1.88*progress,c=cos(theta),swing=sin(theta);
  // Face and liner share a hinge. Camera foreshortening changes width;
  // skew gives the free edge the same depth direction as the upper sill.
  g.save();g.translate(hingeX,hingeY);g.transform(c,-.23*swing,0,1,0,0);g.translate(-hingeX,-hingeY);
  if(c>0){
   g.save();g.clip(fridgeDoor);g.drawImage(art,0,0);g.restore();
  }else{
   fridgeFace(g,fridgeDoor,tint(g,434,352,498,284,['#a58e87','#d6c9b0','#e3cfb2']),'#836d70',1.7);
   fridgeFace(g,'M439 284L491 290V354L439 346Z','#b4aba7','#f3d9b6',1.4);
   for(const y of [305,327,346]){
    fridgeFace(g,`M441 ${y-2}L490 ${y+3}V${y+8}L441 ${y+2}Z`,
     tint(g,438,y,438,y+7,['#ded1ba','#92838b']),'#887583');
   }
  }
  g.restore();
  // A slim enamel edge stays visible when the panel passes edge-on.
  const edgeX=hingeX-63*c,upper=277+14.49*swing,lower=upper+75;
  fridgeFace(g,`M${edgeX} ${upper}l${2.8*swing} -.8v75l${-2.8*swing} .8Z`,
   tint(g,edgeX,upper,edgeX+3,upper,['#836473','#d9b4aa','#a58291']));
  g.strokeStyle='#efc4a5a6';g.lineWidth=.58;g.beginPath();g.moveTo(edgeX,upper+.5);g.lineTo(edgeX,lower-.35);g.stroke();
 },fridge);
 const soup=age([364,302,432,355]);
 const pot=piece('stew-pot',[379,313,51,35],'M382 322L391 319Q404 315 421 320L428 323L423 328L421 342Q404 349 388 342L386 329Z',[405,343]);
 spin(pot,()=>reduced.matches?0:soup()<2?2.7*sin(10*soup())*Math.exp(-1.7*soup()):0);
 animate('simmer',[365,256,77,99],g=>{
  const heat=pulse(soup(),2);
  glow(g,404,324,24,'#ffae38',.23+.045*sin(4*t)+heat*.26);
  for(let i=0;i<5;i++){
   const q=(i*.2+t*.49)%1;
   g.fillStyle='#ffefa6';g.globalAlpha=sin(q*PI);g.beginPath();g.arc(393+i*5+sin(t*4+i),324-q*(4+heat*6),1.35*sin(q*PI),0,PI*2);g.fill()
  }
  for(let j=0;j<3;j++){
   g.beginPath();g.lineJoin='round';
   for(let i=0;i<28;i++){
    const q=i/28;
    g.lineTo(401+j*2+q*(7*sin(q*8-t*1.7+j*.6)+2),319-q*(37+heat*14))
   }
   g.strokeStyle='#fff3dc';g.lineWidth=2.5+j;g.globalAlpha=.11+.045*sin(t*2+j);g.stroke()
  }
 },effectPhase(soup));
 // The chef is on a break; retain the rig so it can be restored.
 const showBistroChef=false;
 if(showBistroChef){
 const greet=age([242,284,345,390]);
 const chef=parts.filter(p=>p.group==='Chef'&&!p.id.endsWith('boot'));
 animate('pastry-chef',[232,270,157,138],g=>{
  const taste=pulse(greet(),2),lift=sin(1.9*t);
  g.translate(282,343+1.2*lift);g.scale(.79,.79);g.translate(-549,-491);
  for(const p of chef){
   g.save();const x=p.x+192,y=p.y+18;
   const head=/head|ear|hat|visor|eye|smile/.test(p.id);
   if(head){g.translate(550,517);g.rotate(.035*lift-.12*taste);g.translate(-550,-517)}
   if(p.id.includes('eye')){g.translate(0,y+6);g.scale(1,1-.93*Math.max(0,1-Math.abs(t%4.7-2.4)/.15));g.translate(0,-y-6)}
   if(p.id.includes('far-')){g.translate(575,530);g.rotate(-.28-.16*sin(t*3)-.7*taste);g.translate(-575,-530)}
   g.drawImage(p.sprite,x,y);g.restore()
  }
  const x=606-27*taste,y=516-19*taste-5*sin(t*3);
  g.lineWidth=4;g.strokeStyle='#532f32';g.beginPath();g.moveTo(x,y);g.lineTo(699-111*taste,470+25*taste+4*cos(3*t));g.stroke();
  g.strokeStyle='#f3c675';g.lineWidth=1.6;g.stroke()
 });
 }

 const islandPath='M206 404L254 395L275 393L317 387L366 378L424 368L477 380L478 392L469 396V450L319 482L282 496L272 491L247 481L212 468V418L206 414Z';
 const island=piece('walnut-island',[201,365,282,135],islandPath);
 const face=canvas2D(island);
 face.save();face.clip(new Path2D('M315 424L469 395V454L315 487Z'));
 for(let i=0;i<31;i++){
  const x=315+i*5,dy=(x-318)*-.203;
  face.drawImage(art,288+i%6*5,437,5,39,x,421+dy,5.2,65)
 }
 face.restore();
 mountBistroStools({root,stage,kitchen,piece,layers,dynamicSources,clock:()=>t});
 piece('cookie-tray',[347,367,70,33],'M351 391L354 383L362 382L363 376L375 370L385 375L395 372L404 376L406 383L413 386L412 390L372 398Z');
 piece('fruit-bowl',[251,377,66,42],'M254 400L262 396L269 388L280 390L287 382L298 387L306 394L313 396L308 410Q285 421 264 411Z');
 const fruit=age([252,382,316,416]);
 animate('tangerine',[260,331,55,80],g=>{
  if(fruit()>1.4)return;
  const f=fruit()/1.4;
  g.translate(10*sin(PI*f),-43*Math.abs(sin(2*PI*f))*(1-f));
  draw(g,'M279 392a8 8 0 1 1 16 0a8 8 0 1 1 -16 0')
 },effectPhase(fruit,1.4));
 const coffee=age([127,319,185,378]);
 piece('espresso-machine',[125,314,61,63],'M130 327L167 320L181 325V366L140 374L130 370Z');
 animate('espresso',[102,273,111,111],g=>{
  const f=pulse(coffee(),3.3);
  if(!f)return;
  glow(g,161,339,15,'#ffc460',.82*f);
  for(let j=0;j<5;j++){
   const u=(t*.6+j*.2)%1;glow(g,157+sin(7*u+t)*7,324-u*36,5+7*u,'#ffefdb',.42*f*sin(PI*u))
  }
 },effectPhase(coffee,3.3));
 const lamps=[[88,342],[366,220],[467,259]];
 for(const [x,y] of lamps)press([x-19,y-28,x+18,y+17],()=>dim=!dim);
 const spill=animate('lantern-spill',[42,144,486,332],g=>{
  if(dim){g.fillStyle='#2618384a';g.fill(new Path2D(outline))}
  for(const [x,y] of lamps){
   glow(g,x,y,63,'#ffad4f',dim?.04:.18+.016*sin(t*1.6+x)+.007*cos(3*t+y));
   glow(g,x,y,23,'#fff3a2',dim?.02:.21)
  }
 },()=>dim);
 spill.style.animation='realm-dome-twinkle 4s ease-in-out infinite alternate';
 root.append(kitchen);
 const composite=runtimeOptions.kitchenComposite==='flat'&&rasterScale===1&&runtimeOptions.kitchenFilter!=='split'
  ?createBistroComposite({kitchen,stage,dynamic:dynamicSources,rotating:rotatingSources}):null;
 // Keep the original roof garden, clock, dish, and door. Retire only the old fittings.
 for(const p of parts){
  if(isRetiredKitchenPart(p)){
   p.visible=false;p.sprite.hidden=true
  }else if(/wisteria|right-ivy|ledge-|left-trailing-ivy/.test(p.id)){
   p.sprite.style.zIndex=250;
   if(p.id==='right-ivy'){
    // The former awning shares a few dark pixels with the rooftop leaves.
    // Taper those remnants behind the new, independently moving sprig.
    const ctx=canvas2D(p.sprite);
    ctx.save();ctx.translate(-X-p.x,-Y-p.y);
    ctx.globalCompositeOperation='destination-out';
    const fade=ctx.createLinearGradient(0,267,0,319);
    fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
    ctx.fillStyle=fade;ctx.fillRect(786,266,88,160);ctx.restore();
   }
  }
 }
 stage.addEventListener('click',e=>{
  if(root.hidden||e.target.closest('button,input,select,details,a'))return;
  const r=kitchen.getBoundingClientRect(),x=42+(e.clientX-r.left)*488/r.width,y=118+(e.clientY-r.top)*388/r.height;
  hits.find(({box:[l,u,r,b]})=>x>=l&&x<=r&&y>=u&&y<=b)?.fn()
 });
 let last=-100;
 let renderRAF=null,resumeAmbientAt=-Infinity;
 function queuerender(){if(renderRAF===null&&!document.hidden)renderRAF=requestSceneFrame(render)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(renderRAF!==null)cancelSceneFrame(renderRAF);renderRAF=null}else queuerender()});
 function render(ms){
  renderRAF=null;if(document.hidden)return;queuerender();
  if(root.hidden||document.hidden||document.documentElement.classList.contains('profile-static'))return;
  const profile=sceneV2Profile(runtimeOptions.batch),priority=sceneInputPriority(stage,profile);
  if(!profile?.ambientContinuity&&priority.holdAmbient&&!priority.kitchenActing){resumeAmbientAt=ms+550;return;}
  if(!priority.kitchenActing&&ms<resumeAmbientAt)return;
  const slot=Math.floor(ms*((priority.kitchenActing?24:profile?.ambientContinuity&&priority.holdAmbient?4:profile?.kitchenHz??30)/1000)+.5);
  if(last===slot)return;
  last=slot;t=ms/1000;
  if(reduced.matches)t=0;
  const started=profiling?performance.now():0;for(const paint of layers)paint();composite?.update(ms);if(profiling)root.dataset.paintMs=(performance.now()-started).toFixed(2)
 }
 queuerender();
}

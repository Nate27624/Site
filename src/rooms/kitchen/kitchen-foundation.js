import {assetUrl} from '../../app/asset-url.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
export function mountKitchenFoundation({stage,house}){
// Continue the lounge tile plane through the former raised wall and stair bay.
const bay=document.createElement('canvas');
bay.width=375;bay.height=223;bay.hidden=true;
bay.id='layered-kitchen-foundation';registerVisualSurface(bay);bay.setAttribute('aria-hidden','true');
Object.assign(bay.style,{position:'absolute',left:54/1344*100+'%',top:294/756*100+'%',width:375/1344*100+'%',height:223/756*100+'%',pointerEvents:'none'});
house.after(bay);
function syncBay(){
 bay.style.zIndex=house.style.zIndex||'2';
 bay.hidden=house.hidden||stage.dataset.foundation!=='raw'||!house.complete||!house.naturalWidth;
}
let baySource=null;
const requested=runtimeOptions.measure==='static-foundation-image';
const rawURL=assetUrl('layered/raw.webp','42');
let prepared=null,preparedReady=false,preparedFailed=false;
stage.kitchenFoundationReady=()=>house.hidden||stage.dataset.foundation!=='raw'||baySource===house.src;
if(requested){
 prepared=new Image();prepared.decoding='async';prepared.src=assetUrl('layered/prepared-kitchen/foundation.webp');
 prepared.decode().then(()=>{if(prepared.naturalWidth!==375||prepared.naturalHeight!==223)throw Error('Invalid prepared kitchen floor');preparedReady=true;},()=>{preparedFailed=true;}).catch(()=>{preparedFailed=true;}).finally(buildBay);
}
function buildBay(){
 syncBay();if(bay.hidden||baySource===house.src)return;
 if(requested&&house.currentSrc===rawURL&&!preparedFailed){
  if(!preparedReady)return;
  performance.mark('realm-kitchen-foundation-start');
  const g=canvas2D(bay);g.resetTransform();g.clearRect(0,0,375,223);g.drawImage(prepared,0,0);
  baySource=house.src;stage.dataset.kitchenFoundationSource='prepared';performance.mark('realm-kitchen-foundation-ready');notifyVisualPaint(bay);return;
 }
 stage.dataset.kitchenFoundationSource='native';performance.mark('realm-kitchen-foundation-start');
 const g=canvas2D(bay);g.setTransform(1,0,0,1,-54,-294);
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
 g.fillStyle=east;g.fillRect(54,294,375,223);g.restore();baySource=house.src;performance.mark('realm-kitchen-foundation-ready');notifyVisualPaint(bay)
}
if(requested)stage.kitchenFoundationInspectNative=()=>{preparedFailed=true;baySource=null;buildBay();};
house.addEventListener('load',buildBay);
new MutationObserver(syncBay).observe(house,{attributes:true,attributeFilter:['style','hidden']});
return buildBay;
}

import {loadKitchenPresentationPack,decodeKitchenPart} from './kitchen-prepared-presentation.js';
import {isRetiredKitchenPart} from "./kitchen-retirement.js";
import {canvas2D} from "../../engine/render/canvas-context.js";
import {shapes,W,H,X,Y,canvas,art,match,under,backing,parents,stainRoofTimber,yieldKitchen} from "./kitchen-art.js";
import {assetUrl} from "../../app/asset-url.js";
// An optional baked ownership map bypasses the expensive per-shape SVG
// geometry query and rasterization. All pigments, exact sprite extraction,
// contact shading and the editable legacy rig still use the native renderer.
async function readKitchenOwner(){
 const im=new Image();im.src=assetUrl('layered/kitchen-rig-owner.png');
 await im.decode();
 if(im.naturalWidth!==W||im.naturalHeight!==H)throw Error('Invalid kitchen owner dimensions');
 const c=canvas(),g=canvas2D(c,{willReadFrequently:true});
 g.drawImage(im,0,0);
 const data=g.getImageData(0,0,W,H).data,owner=new Uint16Array(W*H),used=new Set();
 for(let k=0;k<owner.length;k++){
  const i=k*4,n=data[i]+256*data[i+1];
  if(n>shapes.length||data[i+2]!==0||data[i+3]!==255)throw Error('Invalid baked kitchen owner index');
  owner[k]=n;if(n)used.add(n);
 }
 if(used.size!==shapes.length)throw Error('Incomplete baked kitchen owner map');
 return owner;
}
// The atlas is an optional lossless cache of the native extraction, never
// the source of authored shapes. Validate dimensions and each original part
// before reconstructing independent editable canvases and owner hit queries.
async function loadPreparedKitchen(railMaterial,{deferRetired=false,directPrepared=false}={}){
 const image=new Image();
 image.src=assetUrl('layered/kitchen-rig-atlas.png');
 const metaPromise=fetch(assetUrl('layered/kitchen-rig.json')).then(r=>{if(!r.ok)throw Error('Missing kitchen atlas metadata');return r.json()});
 const directPack=directPrepared?metaPromise.then(meta=>loadKitchenPresentationPack(meta.parts)):null;
 const [metadata,owner,,pack]=await Promise.all([metaPromise,readKitchenOwner(),image.decode(),directPack]);
 if(metadata.version!==1||metadata.width!==W||metadata.height!==H||
    metadata.parts?.length!==shapes.length||Object.keys(metadata.tiles||{}).length!==shapes.length+2||
    ['outline','face','glint'].some(k=>metadata.material?.[k]!==railMaterial?.[k]))throw Error('Prepared kitchen metadata mismatch');
 function tileBox(id,w,h){
  const b=metadata.tiles[id];
  if(!Array.isArray(b)||b.length!==4||!b.every(Number.isInteger)||b[0]<0||b[1]<0||
     b[2]!==w||b[3]!==h||b[0]+w>image.naturalWidth||b[1]+h>image.naturalHeight)throw Error('Invalid prepared tile: '+id);
  return b;
 }
 function paintCrop(c,b){
  const g=canvas2D(c);g.imageSmoothingEnabled=false;g.drawImage(image,...b,0,0,c.width,c.height);
  // Keep ordinary interaction drawing settings from native extraction.
  g.imageSmoothingEnabled=true;return c;
 }
 function crop(id,w,h){return paintCrop(canvas(w,h),tileBox(id,w,h))}
 const parts=[],deferred=new Map(),decoding=[];let directPreparedCount=0;
 for(const [i,p] of metadata.parts.entries()){
  const shape=shapes[i];
  if(p.id!==shape.id||p.group!==shape.group||p.z!==i+1||p.parent!==(parents[p.id]||null)||
     p.anchor?.[0]!==shape.x-X||p.anchor?.[1]!==shape.y-Y||
     ![p.x,p.y,p.w,p.h,p.right,p.bottom].every(Number.isInteger)||p.x<0||p.y<0||p.w<1||p.h<1||
     p.right!==p.x+p.w-1||p.bottom!==p.y+p.h-1||p.right>=W||p.bottom>=H||
     p.pivot?.[0]!==p.anchor[0]-p.x||p.pivot?.[1]!==p.anchor[1]-p.y||
     p.visible!==true||p.dx!==0||p.dy!==0||p.angle!==0||p.alpha!==1)throw Error('Invalid prepared part: '+p.id);
  const tile=tileBox(p.id,p.w,p.h);
  if(deferRetired&&isRetiredKitchenPart(p)){
   p.sprite=canvas(p.w,p.h);p.visible=false;deferred.set(p,tile);
  }else if(pack?.blobFor(p)){
   // Already encoded exact atlas pixels: own the image before any source
   // canvas is created. All missing/failed parts retain native crop fallback.
   decoding.push(decodeKitchenPart(pack,p).then(decoded=>{
    if(decoded){p.sprite=decoded;directPreparedCount++;}
    else p.sprite=paintCrop(canvas(p.w,p.h),tile);
   }));
  }else p.sprite=paintCrop(canvas(p.w,p.h),tile);
  parts.push(p);
 }
 await Promise.all(decoding);
 const initialDeferred=deferred.size;
 function materialize(p){
  const tile=deferred.get(p);if(!tile)return p.sprite;
  paintCrop(p.sprite,tile);deferred.delete(p);return p.sprite;
 }
 const deferredPolicy=initialDeferred?{
  materialize,materializeAll:()=>{for(const p of deferred.keys())materialize(p)},
  deferredStats:()=>({initial:initialDeferred,remaining:deferred.size,materialized:initialDeferred-deferred.size})
 }:null;
 return {...assembleKitchenRig(parts,crop('$base',W,H),crop('$room',W,H),owner,'prepared-atlas',deferredPolicy),directPreparedCount,directPreparedExpected:pack?.size??0};
}

export async function createKitchen({railMaterial=null,bakedOwner=false,prepared=false,deferRetired=false,directPrepared=false}={}){
 if(prepared&&railMaterial){
  try{return await loadPreparedKitchen(railMaterial,{deferRetired,directPrepared})}catch{bakedOwner=true;}
 }
 const [source,empty,cachedOwner]=await Promise.all([art('portal-kitchen'),art('kitchen-empty'),
  bakedOwner?readKitchenOwner().catch(()=>null):null]);
 const mask=canvas2D(canvas(),{willReadFrequently:true});
 const owner=cachedOwner||new Uint16Array(W*H),src=source.data;
 mask.translate(-X,-Y);
 if(!cachedOwner){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.style.cssText='position:absolute;visibility:hidden;pointer-events:none;width:1px;height:1px';svg.append(path);document.body.append(svg);
  try{
   let slice=performance.now();
   for(const [index,{path:d,filter}] of shapes.entries()){
    path.setAttribute('d',d);
    const b=path.getBBox(),x=Math.max(0,Math.floor(b.x-X)),y=Math.max(0,Math.floor(b.y-Y));
    const w=Math.min(W-x,Math.ceil(b.width)+2),h=Math.min(H-y,Math.ceil(b.height)+2);
    mask.clearRect(X,Y,W,H);mask.fill(new Path2D(d));
    const a=mask.getImageData(x,y,w,h).data;
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){
     if(a[(v*w+u)*4+3]<110)continue;
     const k=(v+y)*W+u+x,i=4*k;
     if(src[i+3]&&match(filter,src[i],src[i+1],src[i+2]))owner[k]=index+1;
    }
    if(performance.now()-slice>=8){await yieldKitchen();slice=performance.now()}
   }
  }finally{svg.remove()}
 }
 await yieldKitchen();
 const parts=shapes.map(({id,group,x,y},i)=>({id,group,z:i+1,anchor:[x-X,y-Y],x:W,y:H,right:0,bottom:0,visible:true,dx:0,dy:0,angle:0,alpha:1}));
 const base=canvas(),baseData=new ImageData(new Uint8ClampedArray(src),W,H),bg=baseData.data;
 const layers=parts.map(p=>[p.z]);
 for(const p of parts){
  p.parent=parents[p.id]||null;
  for(let name=p.parent;name;name=parents[name])layers[parts.findIndex(a=>a.id===name)].push(p.z);
 }
 const paints=parts.map(p=>under[p.id]?parseInt(under[p.id].slice(1),16):null);
 for(let k=0;k<owner.length;k++){
  if(!owner[k])continue;
  const n=owner[k]-1,p=parts[n],x=k%W,y=Math.floor(k/W),i=k*4;
  if(x<p.x)p.x=x;if(y<p.y)p.y=y;if(x>p.right)p.right=x;if(y>p.bottom)p.bottom=y;
  for(let c=0;c<4;c++)bg[i+c]=empty.data[i+c];
 }
 // Feather one continuous wall behind all four hanging pans, including old shadows.
 for(let y=388;y<509;y++)for(let x=335;x<486;x++){
  const k=(y-Y)*W+x-X;
  if(owner[k])continue;
  const blend=Math.min(1,Math.max(0,Math.min(x-335,486-x,509-y,y-388+(x-477)*.23,x-342-(y-448)*.47))/11);
  for(let c=0;c<3;c++)bg[k*4+c]+=blend*(empty.data[k*4+c]-bg[k*4+c]);
 }
 canvas2D(base).putImageData(baseData,0,0);
 await yieldKitchen();
 let pixelSlice=performance.now();
 for(const p of parts){
  if(p.right<p.x||p.bottom<p.y)throw Error('Empty kitchen sprite: '+p.id);
  p.w=p.right-p.x+1;p.h=p.bottom-p.y+1;p.pivot=[p.anchor[0]-p.x,p.anchor[1]-p.y];
  p.sprite=canvas(p.w,p.h);
  const g=canvas2D(p.sprite),pixels=g.createImageData(p.w,p.h);
  const tones=backing[p.id];
  if(tones){
   mask.clearRect(X,Y,W,H);mask.fill(new Path2D(shapes[p.z-1].path));
  }
  const coverage=tones&&mask.getImageData(p.x,p.y,p.w,p.h).data;
  for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
   const k=(y+p.y)*W+x+p.x;
   const i=k*4,j=(y*p.w+x)*4;
   if(owner[k]!==p.z){
    if(coverage&&coverage[j+3]>=110&&owner[k]>p.z){
     const t=y/p.h;
     for(let c=0;c<3;c++){
      const shift=(2-c)*8;
      pixels.data[j+c]=((tones[0]>>shift)&255)*(1-t)+((tones[1]>>shift)&255)*t;
     }
     pixels.data[j+3]=255;
    }else if(layers[p.z-1].includes(owner[k])&&(!tones||coverage[j+3]>=110)){
     let child=parts[owner[k]-1];
     while(child.parent!==p.id)child=parts.find(a=>a.id===child.parent);
     const color=paints[child.z-1];
     pixels.data.set([color>>16,color>>8&255,color&255,255],j);
    }
    continue;
   }
   for(let c=0;c<4;c++)pixels.data[j+c]=src[i+c];
  }
  if(railMaterial&&(p.id==='roof-fence'||p.id==='rear-fence'))stainRoofTimber(pixels,railMaterial);
  g.putImageData(pixels,0,0);
  if(performance.now()-pixelSlice>=8){await yieldKitchen();pixelSlice=performance.now()}
  // The glass, weights and swinging brass must share a clean recessed case.
  if(['grandfather-clock','clock-pendulum','clock-left-weight','clock-right-weight'].includes(p.id)){
   g.save();g.translate(-X-p.x,-Y-p.y);
   if(p.id==='grandfather-clock'){
    const wood=g.createLinearGradient(1044,0,1075,0);
    ['#241322','#4e2e34','#351c29','#21121d'].forEach((c,i)=>wood.addColorStop(i/3,c));
    g.fillStyle=wood;g.fill(new Path2D('M1044 463L1076 456V517L1044 525Z'));
   }else{
    g.clearRect(X+p.x,Y+p.y,p.w,p.h);
    const bob=p.id==='clock-pendulum',cx=bob?1056:X+p.anchor[0],cy=bob?497: p.id==='clock-left-weight'?477:474,r=bob?7:3.7;
    const brass=g.createRadialGradient(cx-2,cy-2,.1,cx,cy,r);
    brass.addColorStop(0,'#fff1a0');brass.addColorStop(.75,'#e99a43');brass.addColorStop(1,'#965237');
    g.fillStyle='#f5ba66';g.fillRect(cx-.9,461-(cx-1044)*.18,1.8,cy-460+(cx-1044)*.18);
    g.fillStyle=brass;g.strokeStyle='#ffda81';g.lineWidth=1;g.beginPath();g.ellipse(cx,cy,r,bob?7:5,0,0,Math.PI*2);g.fill();g.stroke();
   }
   g.restore();
  }
 }
 const room=canvas();canvas2D(room).putImageData(empty,0,0);
 return assembleKitchenRig(parts,base,room,owner,cachedOwner?'baked-owner':'native');
}
function assembleKitchenRig(parts,base,room,owner,preparation,deferredPolicy=null){
 function render(target,solo=null,clean=false){
  const g=canvas2D(target);g.clearRect(0,0,W,H);
  if(!solo)g.drawImage(clean?room:base,0,0);
  for(const p of parts){
   if(solo?p.id!==solo:!p.visible)continue;
   g.save();g.globalAlpha=p.alpha;
   g.translate(p.anchor[0]+p.dx,p.anchor[1]+p.dy);g.rotate(p.angle);
   g.drawImage(deferredPolicy?.materialize(p)||p.sprite,-p.pivot[0],-p.pivot[1]);g.restore();
  }
 }
 const byId=new Map(parts.map(p=>[p.id,p]));
 return {parts,byId,base,room,render,preparation,...deferredPolicy,hit:(x,y)=>parts[owner[Math.floor(y)*W+Math.floor(x)]-1]};
}
export function options(select,parts){
 for(const group of new Set(parts.map(p=>p.group))){
  const opt=document.createElement('optgroup');opt.label=group;
  for(const p of parts.filter(p=>p.group===group))opt.append(new Option(p.id.replaceAll('-',' '),p.id));
  select.append(opt);
 }
}

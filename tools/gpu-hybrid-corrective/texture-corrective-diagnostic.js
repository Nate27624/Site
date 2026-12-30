import {canvasBackend,glBackend,pixiBackend} from './labs/world/gpu-benchmark/backends.js';
import {coverageGlBackend} from './labs/world/gpu-benchmark/coverage-backend.js';
const kind=new URLSearchParams(location.search).get('renderer'),canvas=document.querySelector('canvas');
if(!['canvas','gl','pixi','gl-coverage'].includes(kind))throw Error('bad renderer');
const backend=kind==='canvas'?canvasBackend(canvas):kind==='gl'?glBackend(canvas,true):kind==='gl-coverage'?coverageGlBackend(canvas,true):await pixiBackend(canvas,true);
const rgba=(x,y,alpha=false)=>{
 const c=document.createElement('canvas');c.width=x;c.height=y;const g=c.getContext('2d'),im=g.createImageData(x,y);
 for(let j=0;j<y;j++)for(let i=0;i<x;i++){const idx=4*(j*x+i);im.data[idx]=(i*47+j*23)%256;im.data[idx+1]=(i*11+j*13)%256;im.data[idx+2]=(i*29+j*7)%256;im.data[idx+3]=alpha?[0,32,96,128,192,255][(i+j)%6]:255;}
 g.putImageData(im,0,0);return c;
};
const load=async p=>{const im=new Image();im.src=p;await im.decode();return im;};
const opaque=rgba(64,64),alpha=rgba(64,64,true),sky=await load('../assets/layered/sky.webp'),base=await load('base-consolidated-0.webp');
const commonRaster=document.createElement("canvas");commonRaster.width=sky.naturalWidth;commonRaster.height=sky.naturalHeight;
commonRaster.getContext("2d",{alpha:true,colorSpace:"srgb"}).drawImage(sky,0,0);
const skyRGBA=await createImageBitmap(commonRaster,{premultiplyAlpha:"premultiply",colorSpaceConversion:"none"});
const map=await fetch('world.json').then(r=>r.json());const plate=map.layers.find(x=>x[0]==='base-consolidated-0');
const cssW=1536,cssH=791,density=Math.min(2.5,Math.sqrt(2100000/(cssW*cssH))),W=Math.floor(cssW*density),H=Math.floor(cssH*density),unit=Math.min((cssW-2*Math.min(26,Math.max(8,cssW*.012)))/1344,cssH/862),left=(cssW-1344*unit)/2,top=(cssH-756*unit)/2;
const project=([x,y,w,h])=>[W/cssW*(left+x*unit),H/cssH*(top+y*unit),W/cssW*w*unit,H/cssH*h*unit];
const scale=Math.max(cssW/1344,cssH/756)/unit;
const rect=project([plate[1]/1.5-28,plate[2]/1.5-53,(plate[3]-plate[1])/1.5,(plate[4]-plate[2])/1.5]);
const cmd=(id,image,rect,dynamic=false)=>({id,image,rect,dynamic});
const cases={
 "opaque-integer":[96,96,[cmd('opaque',opaque,[16,16,64,64])]],
 "opaque-up":[128,128,[cmd('opaque',opaque,[15.3,19.7,87.68,87.68])]],
 "opaque-down":[96,96,[cmd('opaque',opaque,[17.2,25.7,33.92,33.92])]],
 "alpha-integer":[96,96,[cmd('opaque',opaque,[16,16,64,64]),cmd('alpha',alpha,[16,16,64,64])]],
 "alpha-twice-scaled":[128,128,[cmd('opaque',opaque,[16,16,64,64]),cmd('alpha',alpha,[16.3,16.7,87.68,87.68]),cmd('alpha2',alpha,[23.7,23.3,33.92,33.92])]],
 "dynamic-integer":[96,96,[cmd('alpha',alpha,[16,16,64,64],true)]],
 "actual-sky-native":[sky.width,sky.height,[cmd('sky',sky,[0,0,sky.width,sky.height])]],
 "actual-sky-common-native":[skyRGBA.width,skyRGBA.height,[cmd("skyRGBA",skyRGBA,[0,0,skyRGBA.width,skyRGBA.height])]],
 "actual-sky-common-scaled":[W,H,[cmd("skyRGBA",skyRGBA,project([672-672*scale,378-378*scale,1344*scale,756*scale]))]],
 "actual-sky-scaled":[W,H,[cmd('sky',sky,project([672-672*scale,378-378*scale,1344*scale,756*scale]))]],
 "actual-base-native":[base.width,base.height,[cmd('base',base,[0,0,base.width,base.height])]],
 "actual-base-scaled":[W,H,[cmd('base',base,rect)]],
 "actual-static-sky-base-common":[W,H,[cmd("skyRGBA",skyRGBA,project([672-672*scale,378-378*scale,1344*scale,756*scale])),cmd("base",base,rect)]],
 "actual-static-sky-base":[W,H,[cmd('sky',sky,project([672-672*scale,378-378*scale,1344*scale,756*scale])),cmd('base',base,rect)]]
};
window.diag={kind,backend:backend.name,renderer:backend.renderer,keys:Object.keys(cases),run(key){const [w,h,c]=cases[key];backend.resize(w,h);backend.render(c);backend.check?.();return {w,h,commands:c.map(x=>({id:x.id,rect:x.rect,source:[x.image.width,x.image.height]}))};}};
canvas.dataset.ready='true';

// Authoring-only independent source oracle: actual original native modules,
// intercepted registration callbacks without the rest of the room loop.
// Serve this module in a temporary local test document with exact native
// source imports and verified puppy.png from the capture. No runtime use.
import {registerRocket} from "/native/src/rooms/exterior/exterior.js";
import {registerWorkshop} from "/native/src/rooms/workshop/workshop.js";
import {paintRadialHalo} from "/native/src/engine/render/radial-light.js";
import {drawNativeRocket,drawNativePuppy,puppyPose,rasterHit,rasterAlphaAt,readExactSourceAlpha,ROCKET_CROP,ROCKET_RASTER} from "/candidate/native-small-motion.mjs";
const host=document.createElement("img"),printer=document.createElement("button");let g,rocket,puppy;
function path(color,width,...p){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.strokeStyle=color;g.lineWidth=width;g.stroke();}
function oval(x,y,w,h,fill,stroke=null,l=1){g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}}
const halo=(...p)=>paintRadialHalo(g,...p);
registerRocket({registerSprite:(id,label,box,draw)=>{if(id==="thruster")rocket={box,draw};},getContext:()=>g,lookup:()=>host,path,halo});
registerWorkshop({registerSprite:()=>{},registerAddition:(id,label,box,rect,outline,draw)=>{if(id==="lab-puppy")puppy={box,rect,outline,draw};},
 getContext:()=>g,setContext:ctx=>{g=ctx;},requestRepaint:()=>{},accents:new Image(),motion:{checked:true},reduce:{matches:false},lookup:()=>printer,
 contact:()=>{},halo,oval,path,ramp:()=>{},pivot:()=>{}});
if(!rocket||!puppy)throw Error("Original authored callbacks unavailable");
const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
const nativeContext=c=>{const ctx=c.getContext("2d",{willReadFrequently:true});ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);ctx.lineJoin=ctx.lineCap="round";return ctx;};
function diff(a,b){if(a.length!==b.length)throw Error("Source raster mismatch");let peak=0,changed=0,over5=0;for(let i=0;i<a.length;i+=4){let q=0;for(let j=0;j<4;j++)q=Math.max(q,Math.abs(a[i+j]-b[i+j]));peak=Math.max(peak,q);if(q)changed++;if(q>5)over5++;}return {peak,changed,over5};}
const levels=a=>a<78?0:a<139?1:a<206?2:3;
const image=new Image();image.src="/candidate/puppy.png";await image.decode();
const mask=new Uint8Array(await (await fetch("/candidate/puppy-alpha.bin")).arrayBuffer());
if(mask.length!==80*65)throw Error("Missing immutable native mask");
const report={rocket:[],puppy:[],physicalDeviceVerified:false,sourceOracle:true,pass:false};
const [cx,cy,cw,ch]=ROCKET_CROP;
for(const t of [0,.05,.1,.18,.25,.43,.6,1,1.5,2,3,4.2,5.4,9.8,12,17,20]){
 const full=canvas(...ROCKET_RASTER),copy=canvas(...ROCKET_RASTER);g=nativeContext(full);
 rocket.draw(t,100);
 const ref=g.getImageData(cx,cy,cw,ch).data,all=g.getImageData(0,0,473,166).data;
 let escaped=0;for(let y=0;y<166;y++)for(let x=0;x<473;x++)if((x<cx||x>=cx+cw||y<cy||y>=cy+ch)&&all[(y*473+x)*4+3])escaped++;
 const p=nativeContext(copy);drawNativeRocket(p,t);p.resetTransform();
 const fullDiff=diff(all,p.getImageData(0,0,...ROCKET_RASTER).data);
 report.rocket.push({t,escaped,fullDiff,...diff(ref,p.getImageData(cx,cy,cw,ch).data)});
}
for(const t of [0,.13,.37,1.4,3.8,7.3,11.1])for(const a of [100,0,.075,.15,.151,.25,.43,.55,.709,.71,.81,.91,.92]){
 const original=canvas(64,48),candidate=canvas(64,48),pose=puppyPose(t,a);
 g=nativeContext(original);puppy.draw(t,a,64,48.75,image);g.drawImage(image,0,0,64,48.75);g.resetTransform();
 const ref=g.getImageData(0,0,64,48).data;
 const dst=nativeContext(candidate);drawNativePuppy(dst,image,pose);dst.resetTransform();
 const got=dst.getImageData(0,0,64,48).data;const rasterAlpha=readExactSourceAlpha(dst);
 let miss=0,falseHit=0,levelMismatch=0,alphaPeak=0;
 function nativeHit(ix,iy){for(let y=Math.max(0,iy-3);y<=Math.min(47,iy+3);y++)for(let x=Math.max(0,ix-3);x<=Math.min(63,ix+3);x++)if(ref[(y*64+x)*4+3]>20)return true;return false;}
 for(let j=0;j<48;j++)for(let i=0;i<64;i++){
  const exact=ref[(j*64+i)*4+3],sample=rasterAlphaAt(rasterAlpha,i+.5,j+.5);
  alphaPeak=Math.max(alphaPeak,Math.abs(exact-sample));if(levels(exact)!==levels(sample))levelMismatch++;
  const r=nativeHit(i,j),p=rasterHit(rasterAlpha,[0,0,64,48],[i+.5,j+.5]);if(r&&!p)miss++;if(!r&&p)falseHit++;
 }
 report.puppy.push({t,a,miss,falseHit,levelMismatch,alphaPeak,...diff(ref,got)});
}
report.pass=report.rocket.every(r=>r.escaped===0&&r.peak<=5&&r.fullDiff.peak<=5)&&report.puppy.every(r=>r.peak<=5&&r.miss===0&&r.falseHit===0&&r.levelMismatch===0);
window.nativeSmallMotionReference=report;

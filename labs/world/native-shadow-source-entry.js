// Actual Chromium source-native koi shadow oracle. Loopback correctness only.
// This is NOT a runtime renderer or qualified GPU kernel.
import {createWorldPond} from './pond-simulation.js';
import {drawKoiAtlas} from './koi-atlas.js';
import {pondWaterPath,pondRimClip} from '../../src/rooms/pond/pond-art.js';
const q=new URLSearchParams(location.search);
if(q.get('fixture')!=='1'||q.get('correctnessOnly')!=='1'||location.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(location.hostname))throw Error('Loopback-only software source oracle');
const base=new URL('./',location.href),status=document.querySelector('#status');
const PINS={
 map:['world.json','2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0'],
 meta:['pond/pond.json','4c0f159fa968ec4f6379960a6bae94d494d6e3ab4ad6066360ee8d33a4a3a952'],
 mask:['pond/water-hit.bin','131134777e8c06b19a8ca203153828833876f0729bcf93a1ef43d5080e62389d'],
 orange:['pond/orange-atlas.png','20b3468a77c880df269646c5a6a872c41c37831645ab3d9500a327d654eaae9d',640,713],
 blue:['pond/blue-atlas.png','d85fbe152b89ff500f2e974f7a53fd45d49fda64cccd1e828fc5581272aeccf5',704,808]
};
async function bytes([path,sha]){
 const url=new URL(path,base);if(url.origin!==location.origin)throw Error('Foreign source');
 const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error(path+' '+r.status);
 const b=await r.arrayBuffer(),got=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
 if(got!==sha)throw Error('Immutable source mismatch '+path);return b;
}
async function image(spec){
 const b=await bytes(spec),im=new Image(),url=URL.createObjectURL(new Blob([b],{type:'image/png'}));
 try{im.src=url;await im.decode();if(im.naturalWidth!==spec[2]||im.naturalHeight!==spec[3])throw Error('Unexpected koi atlas size');return im}finally{URL.revokeObjectURL(url)}
}
const text=b=>JSON.parse(new TextDecoder().decode(b));
function canvas(w,h,opaque=false){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 // Original c75 main uses {alpha:false}. Transparent diagnostic surfaces
 // retain alpha, same native Canvas API; do not force willReadFrequently.
 const g=c.getContext('2d',{alpha:!opaque});if(!g)throw Error('Canvas context unavailable');
 if(opaque){g.fillStyle='#172c38';g.fillRect(0,0,w,h)}
 return {c,g};
}
function encode(b){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
const rgba=(g,w,h)=>encode(g.getImageData(0,0,w,h).data);
const SHIFT=320,W=256,H=192,IMP_W=96,IMP_H=96,IMP_SHIFT=128;
const COLORS={black:'#000000',colored:'#042e52a0'};
function proxyShadow(ctx,color){
 // Literal source callback owns everything except this targeted diagnostic
 // override for body-only or black shadow; never used in runtime composition.
 return new Proxy(ctx,{get(o,k){const v=o[k];return typeof v==='function'?v.bind(o):v},
  set(o,k,v){o[k]=k==='shadowColor'?color:v;return true}});
}
function stampSource(w,h){const {c,g}=canvas(w,h);g.fillStyle='#fff';g.fillRect(0,0,w,h);return c}
function impulse(kind,color){
 const dims=kind==='impulse'?[1,1]:kind==='vertical-stripe'?[1,41]:kind==='horizontal-stripe'?[41,1]:null;
 if(!dims)throw Error('Unknown calibration stamp');
 const [w,h]=dims,source=stampSource(w,h),x=48-Math.floor(w/2),y=48-Math.floor(h/2);
 // Body remains completely on-canvas but outside ROI. Offset compensation
 // isolates the *actual native drawImage* shadow at the original location.
 const {g}=canvas(IMP_W+IMP_SHIFT+8,IMP_H);
 g.shadowColor=COLORS[color];g.shadowBlur=3;g.shadowOffsetX=-IMP_SHIFT;g.shadowOffsetY=3;g.drawImage(source,x+IMP_SHIFT,y);
 const shadow=rgba(g,IMP_W,IMP_H);
 const C=canvas(IMP_W+IMP_SHIFT+8,IMP_H);C.g.shadowColor='transparent';C.g.drawImage(source,x+IMP_SHIFT,y);
 const displacedBodyROI=rgba(C.g,IMP_W,IMP_H);
 const B=canvas(IMP_W,IMP_H);B.g.drawImage(source,x,y);
 return {kind,color,width:IMP_W,height:IMP_H,shadow,body:rgba(B.g,IMP_W,IMP_H),displacedBodyROI,origin:[x,y],sourceSize:dims,offset:[0,3],blur:3};
}
async function start(){
 const [map,meta,mask,orange,blue]=await Promise.all([bytes(PINS.map).then(text),bytes(PINS.meta).then(text),bytes(PINS.mask),image(PINS.orange),image(PINS.blue)]);
 const pond=createWorldPond(new Uint8Array(mask),meta.mask.bankBox),images=[orange,blue],water=pondWaterPath(),rim=pondRimClip();
 const box=map.boxes['pond-surface'];if(JSON.stringify(box)!==JSON.stringify([59.984375,532,375.984375,103.984375]))throw Error('Wrong native pond geometry');
 const frames=[],targetFrames=[0,44,270,552];let t=0;
 for(let j=0;j<=Math.max(...targetFrames);j++){
  t=j/60;
  if(j===9||j===180){if(!pond.feed(348,721,t))throw Error('Native feed rejected')}
  const poses=pond.update(t);
  if(targetFrames.includes(j))frames.push({time:t,poses:poses.map(p=>({...p})),state:pond.snapshot(t)});
 }
 const phases=[];for(const f of frames)for(let i=0;i<2;i++)for(const scale of [1,1.5,2,3])phases.push({frame:f.time,index:i,scale,pose:f.poses[i],fishState:f.state.fish[i]});
 function captureFish(index){
  const phase=phases[index];if(!phase)throw Error('Unexpected source phase');
  const {pose,scale}=phase,i=phase.index,im=images[i],compact=map.koiCompact[i?'blue':'orange'];
  const [x,y,bw,bh]=box,wx=x+(pose.x-75)*bw/470,wy=y+(pose.y-665)*bh/130;
  const ox=W/2-scale*wx+.37,oy=H/2-scale*wy-.21;
  function setNativeTransform(g,shift){
   g.setTransform(scale,0,0,scale,ox+shift,oy);g.translate(x,y);g.scale(bw/470,bh/130);g.translate(-75,-665);
  }
  function paint({shadow='colored',shift=0,clip=false,opaque=false}={}){
   const {g}=canvas(W+(shift?SHIFT+8:0),H,opaque);
   g.save();setNativeTransform(g,0);
   if(clip){g.clip(water);g.clip(rim,'evenodd')}
   if(shift)setNativeTransform(g,shift);
   g.shadowOffsetX=-shift;
   const brush=proxyShadow(g,shadow==='none'?'transparent':COLORS[shadow]);
   drawKoiAtlas(brush,im,pose,compact);g.restore();
   return rgba(g,W,H);
  }
  const C=canvas(W,H);C.g.save();setNativeTransform(C.g,0);C.g.clip(water);C.g.clip(rim,'evenodd');C.g.resetTransform();C.g.fillStyle='#fff';C.g.fillRect(0,0,W,H);C.g.restore();
  return {phase,width:W,height:H,clipMask:rgba(C.g,W,H),projection:[scale,scale,ox,oy],nativeColor:COLORS.colored,offset:[0,3],blur:3,
   shadow:paint({shift:SHIFT}),blackShadow:paint({shift:SHIFT,shadow:'black'}),
   displacedBodyROI:paint({shift:SHIFT,shadow:'none'}),
   body:paint({shadow:'none'}),combined:paint(),
   clippedBody:paint({shadow:'none',clip:true}),clippedCombined:paint({clip:true}),
   clippedIsolatedShadow:paint({shift:SHIFT,clip:true}),
   originalOpaque:paint({clip:true,opaque:true})};
 }
 window.__shadowOracle=Object.freeze({ready:true,fixtureOnly:true,softwareCorrectnessOnly:true,physicalPerformanceVerified:false,devicePixelRatio,
  phases,impulse,captureFish});
 status.textContent='Original native Canvas source oracle ready';
}
start().catch(e=>{window.__shadowOracleError=String(e);status.textContent='HOLD — '+String(e);console.error(e)});

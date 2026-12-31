// Isolated lower-waterfall correctness fixture. No public route or performance claim.
// Raw backend and independent direct c75 Canvas painter share only immutable artwork/map.
import {createWaterfallFixture} from './waterfall-fixture.js';
import {assertPhysicalGl} from './pixi-native-renderer-shapes.js';
const q=new URLSearchParams(location.search);
if(q.get('fixture')!=='1'||!['127.0.0.1','localhost','[::1]'].includes(location.hostname)||location.protocol!=='http:')throw Error('Loopback-only native correctness fixture');
const correctnessOnly=q.get('correctnessOnly')==='1',raw=document.querySelector('#raw'),oracle=document.querySelector('#oracle'),status=document.querySelector('#status');
const base=new URL('./',location.href),crop=[40,650,216,754],scale=1.5,width=264,height=156;
const MAP_SHA='2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0';
const ART={
 sky:['../assets/layered/sky.webp',1344,756,'89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458'],
 'base-consolidated-0':['base-consolidated-0.webp',1997,1240,'9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3'],
 'pond-0':['pond-0.webp',647,366,'a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364'],
 'pond-1':['pond-1.webp',255,391,'de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d'],
 'waterfall-veil':['../assets/layered/prepared-waterfall/waterfall-veil.png',225,186,'ba2155b74d876c8cca8c78d5d2334da7d23df6ee6c148caa0626021f8bed93b8'],
 'waterfall-streaks':['../assets/layered/prepared-waterfall/waterfall-streaks.png',225,142,'29a1936a3a913c04cbb972f55151b4b0313ee51d9d9f75cf2f4842dde479574b'],
 'table-consolidated-2':['table-consolidated-2.webp',1793,957,'7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425']
};
async function bytes(path,sha){
 const url=new URL(path,base);if(url.origin!==location.origin)throw Error('Foreign asset');
 const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error(path+' '+r.status);
 const b=await r.arrayBuffer(),got=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
 if(got!==sha)throw Error('Immutable asset mismatch '+path);return b;
}
async function image(path,w,h,sha){
 const blob=new Blob([await bytes(path,sha)],{type:path.endsWith('.png')?'image/png':'image/webp'}),url=URL.createObjectURL(blob),im=new Image();
 try{im.src=url;await im.decode();if(im.naturalWidth!==w||im.naturalHeight!==h)throw Error('Image dimensions '+path);return im}
 finally{URL.revokeObjectURL(url)}
}
function preflight(){
 // Exactly existing matched raw kitchen options and shared physical identity gate.
 const gl=raw.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
 let witness;
 try{witness={...assertPhysicalGl(gl),physicalCandidate:true}}
 catch(e){if(!correctnessOnly||!gl)throw e;
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  witness={physicalCandidate:false,correctnessOnly:true,reason:String(e),
   renderer:String(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)),vendor:String(ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR)),version:String(gl.getParameter(gl.VERSION))};
 }
 return {ok:true,gl,witness};
}
function directOriginalWaterfall(ctx,flow,sprites,t){
 // Literal independent normal-motion c75 world.js waterfall callback,
 // only statistics increment removed. No command/triangle replay.
 const [x, y, w, h] = flow;
 ctx.save();
 ctx.translate(x, y);
 ctx.scale(w / 225, w / 225);
 ctx.beginPath();
 ctx.moveTo(6, 80);
 for (const [a, b] of [
  [56, 98], [112.5, 119], [169, 140], [218, 160],
  [216, (225 * h) / w], [6, (225 * h) / w],
 ])ctx.lineTo(a,b);
 ctx.closePath();ctx.clip();
 for (const [image, period, delay, alpha] of [
  [sprites['waterfall-veil'],2.84,0,0.72],
  [sprites['waterfall-streaks'],1.64,0.546,0.86],
 ]) {
  ctx.globalAlpha=alpha;
  for(let v=((((t+delay)/period)%1)-1)*image.height;v<(225*h)/w;v+=image.height)ctx.drawImage(image,0,v);
 }
 ctx.restore();
}
function encodeRGBA(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function rawRGBA(gl){
 const b=new Uint8Array(width*height*4),top=new Uint8Array(b.length),row=width*4;
 gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,b);
 if(gl.getError()!==gl.NO_ERROR)throw Error('Raw readPixels error');
 for(let y=0;y<height;y++)top.set(b.subarray((height-1-y)*row,(height-y)*row),y*row);
 return top;
}
async function start(){
 const p=preflight(),map=JSON.parse(new TextDecoder().decode(await bytes('world.json',MAP_SHA)));
 const images=Object.fromEntries(await Promise.all(Object.entries(ART).map(async([key,v])=>[key,await image(...v)])));
 const engine=createWaterfallFixture(raw,map,images,{preflight:p,hidden:()=>document.hidden,scale,onLost:()=>{window.__waterfallError='GPU context lost'}});
 if(raw.width!==width||raw.height!==height)throw Error('Raw crop dimensions');
 oracle.width=width;oracle.height=height;const g=oracle.getContext('2d',{alpha:false});if(!g)throw Error('Oracle Canvas context');
 const placement=key=>{const [n,l,t,r,b]=map.layers.find(x=>x[0]===key);return [l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]};
 const flow=map.boxes['water-flow'];if(JSON.stringify(flow)!==JSON.stringify([38.390625,484,179.984375,333.59375]))throw Error('Native flow geometry mismatch');
 const initial=engine.snapshot();
 function paintCanvas(time,still){
  g.resetTransform();g.globalAlpha=1;g.fillStyle='#101829';g.fillRect(0,0,width,height);
  g.setTransform(scale,0,0,scale,-crop[0]*scale,-crop[1]*scale);
  g.drawImage(images.sky,0,0,1344,756);
  for(const key of ['base-consolidated-0','pond-0','pond-1'])g.drawImage(images[key],...placement(key));
  directOriginalWaterfall(g,flow,images,still?0:time);
  g.drawImage(images['table-consolidated-2'],...placement('table-consolidated-2'));
  return g.getImageData(0,0,width,height).data;
 }
 window.__waterfallFixture=Object.freeze({
  ready:true,witness:Object.freeze({...p.witness,correctnessOnly,physicalPerformanceVerified:false,fixtureOnly:true}),crop,scale,width,height,initial,
  draw(time,still=false){
   if(!Number.isFinite(time)||time<0||typeof still!=='boolean'||document.hidden||window.__waterfallError)throw Error('Invalid fixture phase');
   if(!engine.draw(time,still))throw Error('Raw frame rejected');
   // Read synchronously before browser compositor invalidates non-preserved drawing buffer.
   const gpu=rawRGBA(p.gl),reference=paintCanvas(time,still),stats=engine.snapshot();
   if(stats.uploads!==initial.uploads||stats.uploadedPixels!==initial.uploadedPixels||stats.allocatedPixels!==initial.allocatedPixels||stats.pages!==initial.pages)throw Error('Immutable texture counters changed');
   return {time,still,raw:encodeRGBA(gpu),oracle:encodeRGBA(reference),stats};
  },
  dispose(){engine.dispose();return engine.snapshot()}
 });
 status.textContent='Correctness fixture ready (not a playable whole pond)';
}
start().catch(e=>{window.__waterfallError=String(e);status.textContent='HOLD — '+String(e);console.error(e)});

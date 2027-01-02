// Original authored dome active source. No new room loop or painter slot.
import {registerObservatoryRoof} from "../../src/rooms/observatory/observatory-roof.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {nextPaintTime} from "../../src/engine/animation/paint-scheduler.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original active dome ribs: "+m);};
export const RIB_CAP="native-original-dome-rib-active",RIB_ROUTE="dome-lights";
export const RIB_ASSET=F({destination:"test/roof-variant/dome-ribs-projected.bin.gz",bytes:198999,sha256:"5a0f546f6ef5527b0526f2ccdb56447a4106b6c4e4be26fe9b210cf9704fd110",rawBytes:1222168,pixels:39853,sourceProof:53267620054});
const SW=473,SH=280,W=716,H=427,COLS=256,admitted=new WeakSet(),activeData=new WeakMap();
const roundup=n=>Math.ceil(n/COLS);
export async function decodeRibPack(bytes){
 need(bytes?.byteLength===RIB_ASSET.bytes,"verified exact compressed source");
 const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();need(raw.byteLength===RIB_ASSET.rawBytes,"bounded original active source");
 const view=new DataView(raw),sig=new TextDecoder().decode(new Uint8Array(raw,0,8));need(sig==="DOMERIB2","exact projected pack schema");
 const dims=Array.from({length:5},(_,i)=>view.getUint32(8+i*4,true));need(dims.join(",")===[SW,SH,W,H,RIB_ASSET.pixels].join(","),"exact local and projected source dimensions");
 let at=28;const map=new Uint16Array(W*H);for(let n=0;n<map.length;n++)map[n]=view.getUint16(at+n*2,true);at+=map.byteLength;
 const matte=new Uint8Array(COLS*roundup(RIB_ASSET.pixels*3)*4);matte.set(new Uint8Array(raw,at,RIB_ASSET.pixels*3*4));at+=RIB_ASSET.pixels*3*4;
 const hit=new Uint8Array(new Uint8Array(raw,at,SW*SH));at+=hit.byteLength;need(at===raw.byteLength,"exact source pack bytes");
 const points=[];let rank=0;for(let i=0;i<map.length;i++)if(map[i]){need(map[i]===++rank,"exact ordered sparse projected rank");points.push(i);}
 need(rank===RIB_ASSET.pixels,"exact active support cardinality");const xs=points.map(i=>i%W),ys=points.map(i=>Math.floor(i/W)),l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs)+1,b=Math.max(...ys)+1,box=F([l,t,r-l,b-t]);
 const offsets=new Uint32Array(points.length);for(let i=0;i<points.length;i++)offsets[i]=(((ys[i]-t)*box[2])+(xs[i]-l))*4;
 const p=F({map,matte,hit,box,offsets,pixels:rank});admitted.add(p);return p;
}
export const validRibPack=p=>admitted.has(p);
export function makeRibRaster(pack){
 need(validRibPack(pack),"exact source pack ownership");let source=null,ctx=null,projected=null,g=null,draw=null,closed=false,paints=0,rawMs=0;
 function setup(){
  source=document.createElement("canvas");source.width=SW;source.height=SH;ctx=source.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});
  projected=document.createElement("canvas");projected.width=W;projected.height=H;g=projected.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});
  need(ctx&&g,"bounded original source contexts");
  const oval=(x,y,w,h,fill,stroke=null,l=1)=>{ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=l;ctx.stroke()}};
  const star=(x,y,r,c)=>{ctx.save();ctx.translate(x,y);ctx.fillStyle=c;ctx.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;ctx.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38)}ctx.fill();ctx.restore();};
  const ramp=(x,y,u,v,...colors)=>{const a=ctx.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;};
  registerObservatoryRoof({registerSprite:(id,label,box,cb)=>{if(id===RIB_ROUTE){need(box.join(",")==="515,0,473,280","exact authored dome source host");draw=cb;}},getContext:()=>ctx,lookup:()=>({hidden:false}),stage:null,getAccents:()=>null,getVisual:()=>null,requestRepaint:()=>{},cut:null,halo:(...a)=>paintRadialHalo(ctx,...a),oval,path:null,ramp,star});
  need(typeof draw==="function","literal original dome source callback");
 }
 function paint(t,age){
  need(!closed&&Number.isFinite(t)&&age>=0&&age<=2,"active only original pose");if(!draw)setup();const start=performance.now();
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,SW,SH);ctx.save();ctx.lineJoin=ctx.lineCap="round";try{draw(t,age);}finally{ctx.restore();}
  g.resetTransform();g.globalAlpha=1;g.clearRect(0,0,W,H);g.globalAlpha=1;g.drawImage(source,3.5,3.5,SW*1.5,SH*1.5);g.globalAlpha=1;
  const data=g.getImageData(...pack.box).data,packed=new Uint8Array(COLS*roundup(pack.pixels)*4);
  for(let i=0;i<pack.offsets.length;i++){const from=pack.offsets[i],to=i*4,a=data[from+3];packed[to]=(data[from]*a+127)/255;packed[to+1]=(data[from+1]*a+127)/255;packed[to+2]=(data[from+2]*a+127)/255;packed[to+3]=a;}
  paints++;rawMs+=performance.now()-start;return packed;
 }
 function hit(point){
  if(!point)return null;const x=Math.floor(point[0]-515),y=Math.floor(point[1]);if(x<0||x>=SW||y<0||y>=SH)return null;
  const l=Math.max(0,x-3),t=Math.max(0,y-3),r=Math.min(SW,x+4),b=Math.min(SH,y+4);
  if(ctx){const d=ctx.getImageData(l,t,r-l,b-t).data;for(let i=3;i<d.length;i+=4)if(d[i]>20)return RIB_ROUTE;}
  else for(let yy=t;yy<b;yy++)for(let xx=l;xx<r;xx++)if(pack.hit[yy*SW+xx]>20)return RIB_ROUTE;
  return null;
 }
 function park(){if(!source&&!projected)return;if(source)source.width=source.height=1;if(projected)projected.width=projected.height=1;source=ctx=projected=g=draw=null;}
 return F({paint,hit,park,dispose(){closed=true;park();},snapshot:()=>F({paints,rawMs,activeCanvas:!!draw})});
}
export function admitRibData(c,data){need(c.state.active&&data?.byteLength===COLS*roundup(RIB_ASSET.pixels)*4,"exact admitted projected source bytes");activeData.set(c,data);}
const rgb=(frag)=>frag.replace("void main(){","vec4 ambient(vec2 q){").replace("color=mix(a,b,uMix.x);}","return mix(a,b,uMix.x);}");
export function activeRibFragment(frag){
 return rgb(frag).replace("precision highp float;","precision highp float;precision highp int;")+ `
uniform highp usampler2D uRibMap;uniform sampler2D uRibMatte,uRibActive;uniform int uRibCount;uniform vec4 uRect;uniform vec2 uSize;
vec4 tile(sampler2D s,int n){return texelFetch(s,ivec2(n%256,n/256),0);}
int rank(ivec2 i){if(i.x<0||i.y<0||i.x>=716||i.y>=427)return 0;return int(texelFetch(uRibMap,i,0).r);}
vec4 over(vec4 f,vec4 b){return f+(1.-f.a)*b;}
vec4 activePixel(ivec2 i){int n=rank(i)-1;if(n<0)return ambient(vec2(i)+.5);
 vec4 a=tile(uRibMatte,n),b=tile(uRibMatte,n+uRibCount),c=tile(uRibMatte,n+2*uRibCount);
 float k=0.;if(i.x>=205&&i.x<269&&i.y>=310&&i.y<372)k=uMix.y;else if(i.x>=415&&i.x<479&&i.y>=310&&i.y<372)k=uMix.z;
 return over(mix(b,c,k),over(tile(uRibActive,n)*(.94+.06*uMix.x),a));}
void main(){vec2 p=(vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-uRect.xy)/uRect.zw*vec2(716.,427.)-.5;ivec2 i=ivec2(floor(p));vec2 f=fract(p);ivec2 x=ivec2(1,0),y=ivec2(0,1);if(rank(i)+rank(i+x)+rank(i+y)+rank(i+x+y)==0){color=ambient(q);return;}
 color=mix(mix(activePixel(i),activePixel(i+x),f.x),mix(activePixel(i+y),activePixel(i+x+y),f.x),f.y);}`;
}
const RIB_MARK=`#version 300 es
precision highp float;precision highp int;
uniform highp usampler2D uRibMap;uniform vec4 uRect;uniform vec2 uSize;out vec4 color;
int rank(ivec2 i){if(i.x<0||i.y<0||i.x>=716||i.y>=427)return 0;return int(texelFetch(uRibMap,i,0).r);}
void main(){vec2 p=(vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-uRect.xy)/uRect.zw*vec2(716.,427.)-.5;ivec2 i=ivec2(floor(p));if(rank(i)+rank(i+ivec2(1,0))+rank(i+ivec2(0,1))+rank(i+ivec2(1,1))==0)discard;color=vec4(0.);}
`;
export function createRibGpu(gl,pack,{vert,frag,vao,baseTexture,hidden=()=>false}){
 need(validRibPack(pack),"verified original sparse GPU source");let program=null,markProgram=null,markLoc=null,map=null,matte=null,active=null,loc=null,closed=false,signature=null,activeUploads=0,activeBytes=0,staticUploads=0,samples=0,marks=0;
 function park(){if(!map&&!matte&&!active)return;for(const t of [map,matte,active])if(t)gl.deleteTexture(t);map=matte=active=null;signature=null;}
 function dispose(){if(closed)return;closed=true;park();if(program)gl.deleteProgram(program);if(markProgram)gl.deleteProgram(markProgram);program=markProgram=null;}
 function withUpload(fn){
  const keys=[gl.UNPACK_ALIGNMENT,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));try{keys.forEach((k,i)=>gl.pixelStorei(k,i===0?1:0));fn();}finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));gl.activeTexture(gl.TEXTURE0);}
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"bounded exact projected source transfer");
 }
 function allocate(unit,format,w,h,source,format2,type){const tex=gl.createTexture();need(tex,"active sparse allocation");gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,format2,type,source);return tex;}
 function prepare(c){
  need(!closed&&!hidden()&&c.state.active&&activeData.has(c),"current active projected source");if(!program){program=createSceneProgram(gl,vert,activeRibFragment(frag));need(program,"sparse original source shader");loc=Object.fromEntries(["uRect","uSize","uTexture","uMix","uRibMap","uRibMatte","uRibActive","uRibCount"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"exact original active shader ABI");}
  if(!map)withUpload(()=>{map=allocate(1,gl.R16UI,W,H,pack.map,gl.RED_INTEGER,gl.UNSIGNED_SHORT);matte=allocate(2,gl.RGBA8,COLS,roundup(pack.pixels*3),pack.matte,gl.RGBA,gl.UNSIGNED_BYTE);active=allocate(3,gl.RGBA8,COLS,roundup(pack.pixels),null,gl.RGBA,gl.UNSIGNED_BYTE);staticUploads+=2;});
  const bytes=activeData.get(c);if(signature!==c.state.signature)withUpload(()=>{gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,active);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,COLS,roundup(pack.pixels),gl.RGBA,gl.UNSIGNED_BYTE,bytes);signature=c.state.signature;activeUploads++;activeBytes+=bytes.byteLength;});
 }
 function mark(c,box,w,h){prepare(c);if(!markProgram){markProgram=createSceneProgram(gl,vert,RIB_MARK);need(markProgram,"original sparse support shader");markLoc=Object.fromEntries(["uRect","uSize","uRibMap"].map(k=>[k,gl.getUniformLocation(markProgram,k)]));need(Object.values(markLoc).every(Boolean),"exact sparse mask shader ABI");}
  gl.useProgram(markProgram);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,map);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(markLoc.uRibMap,1);gl.uniform2f(markLoc.uSize,w,h);gl.uniform4f(markLoc.uRect,...box);gl.drawArrays(gl.TRIANGLES,0,6);marks++;
 }
 function sample(c,box,w,h){need(!closed&&!hidden()&&activeData.has(c)&&signature===c.state.signature,"exact current original sparse source");
  gl.useProgram(program);gl.bindVertexArray(vao);for(const [unit,t] of [baseTexture,map,matte,active].entries()){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);}gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(loc.uTexture,0);gl.uniform1i(loc.uRibMap,1);gl.uniform1i(loc.uRibMatte,2);gl.uniform1i(loc.uRibActive,3);gl.uniform1i(loc.uRibCount,pack.pixels);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...box);gl.uniform3f(loc.uMix,c.state.mix,...c.state.rail);gl.drawArrays(gl.TRIANGLES,0,6);samples++;
 }
 return F({sample,mark,park,dispose,snapshot:()=>F({activeUploads,activeBytes,staticUploads,samples,marks,allocatedPixels:map?W*H+COLS*(roundup(pack.pixels*3)+roundup(pack.pixels)):0,allocatedBytes:map?W*H*2+COLS*(roundup(pack.pixels*3)+roundup(pack.pixels))*4:0,closed})});
}

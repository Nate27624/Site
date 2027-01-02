// Exact original eastern island: one authored-density premultiplied intermediate.
import {islandDrift} from "../../src/rooms/exterior/citadel-motion.js";
import {paintOuterHit} from "../../src/rooms/exterior/west-isle-motion.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {nextPaintTime} from "../../src/engine/animation/paint-scheduler.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original east isle: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const EAST_ID="east-isle",EAST_KEY="east-isle-composed",EAST_SPEC=F({id:EAST_ID,box:F([1263,158,79,119]),art:F([1550,160,120,186]),phase:4,shape:"M1569 200L1587.5 195.5 1587.5 191Q1562.5 189.5 1589.5 174L1600.5 186 1593 191 1592 197 1606 193 1609 188.5 1602 186 1609 179.5 1616.5 186Q1618.5 167.5 1630.5 166.5Q1643 164.5 1654.5 187.5L1646 195 1659 200 1652 219.5 1645.5 227.5 1638.5 225.5 1625.5 242.5 1624 209.5 1613 209 1612.5 248.5 1604.5 237.5 1599 235.5 1593 237 1584.5 218 1578.5 220Z",water:F([1613,209,11,125])});
const W=79,H=119,PIXELS=79*544+22*250,PERIOD=7000/60;
export const EAST_SOURCES=F([{"name":"east-isle-authored-body-atlas.png","bytes":41839,"sha256":"f87df0eb753e7fc3486bf99842d889973f92d1e94af3e904d6f0f1b79bc073a5","destination":"test/east-isle-variant/east-isle-authored-body-atlas.png","dimensions":F([79,544])},{"name":"east-isle-water-source.png","bytes":8271,"sha256":"4f3cf08076578803013541f3f37c6c5f595ebc521f53924e381ad84f3fbc4b36","destination":"test/east-isle-variant/east-isle-water-source.png","dimensions":F([22,250])}].map(F));
export const EAST_BODY_DECODED="a1ac8734aa81c8e1a597d9f400f2f58aa1cbad50125447e1381ad01f36cc7864";
export function makeEastOwner(body,water,cap,admitted){
 const spec=EAST_SPEC,slot="effect:"+EAST_ID;
 return F({create({slotKeys}){
  need(eq(slotKeys[EAST_ID],[slot]),"one original east painter slot");
  const hitCanvas=document.createElement("canvas");hitCanvas.width=W;hitCanvas.height=H;const hitCtx=hitCanvas.getContext("2d"),opaqueCanvas=new OffscreenCanvas(120,186),opaqueCtx=opaqueCanvas.getContext("2d");need(hitCtx&&opaqueCtx,"bounded hit contexts");opaqueCtx.fillStyle="#fff";opaqueCtx.fillRect(0,0,120,186);const opaque=opaqueCanvas.transferToImageBitmap();opaqueCanvas.width=opaqueCanvas.height=1;
  let clock=null,t=0,at=-100,reduced=false,serial=0,pose=null,next=null,paints=0,signature=null,hitSig=null,hitPixels=null,closed=false;
  function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
  function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared clock");t=nextTime(c);clock=c;reduced=c.reduced;}
  function hit(route,p){if(closed||route!==EAST_ID||!p?.point||!pose)return null;const [x,y]=spec.box,px=Math.floor(p.point[0]-x),py=Math.floor(p.point[1]-y);if(px<0||py<0||px>=W||py>=H)return null;
   if(hitSig!==signature){paintOuterHit(hitCtx,spec,water,pose.t,pose.age,opaque);hitPixels=hitCtx.getImageData(0,0,W,H).data;hitSig=signature;}
   for(let yy=Math.max(0,py-3);yy<Math.min(H,py+4);yy++)for(let xx=Math.max(0,px-3);xx<Math.min(W,px+4);xx++)if(hitPixels[(yy*W+xx)*4+3]>20)return EAST_ID;return null;}
  function activate(route,target,p,ctx){if(ctx.clock.reduced||target!==EAST_ID||hit(route,p)!==EAST_ID)return false;at=nextTime(ctx.clock);serial++;next=null;return true;}
  function snapshot(ctx){need(clock?.revision===ctx.clock.revision,"shared east source frame");const age=t-at,stamp=ctx.paintMs;
   if(!pose||!reduced&&(age<2.6||next===null||Number.isFinite(stamp)&&stamp+.4>=next)){pose=F({t,age,drift:islandDrift(t,age,4)});next=Number.isFinite(stamp)?nextPaintTime(0,PERIOD,stamp):null;const sig=JSON.stringify([pose.t,pose.age]);if(signature!==sig){signature=sig;paints++;}}
   const state=F({time:clock.t,reduced:clock.reduced,age,serial,pose,paintCount:paints,signature}),c=F({kind:cap,key:EAST_KEY,revision:clock.revision,state});admitted.set(c,F({body,water,signature,pose,box:spec.box}));return F({slots:F({[slot]:F({commands:F([c])})}),state});}
  return F({initialize:advance,advance,hit,activate,snapshot,wantsFrame:()=>!reduced,parkTransientEffects(){next=null;},dispose(){closed=true;hitCanvas.width=hitCanvas.height=1;opaque.close();hitPixels=null;}});
 }});
}
const V=`#version 300 es
 precision highp float;out vec2 uv;uniform vec4 uRect;uniform vec2 uSize;
 void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
 const srcFrag=`#version 300 es
 precision highp float;in vec2 uv;out vec4 color;uniform sampler2D body,water;uniform float time,drift;
 const vec2 scale=vec2(79./120.,119./186.);
 vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
 float capsule(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;float t=clamp(dot(p-a,d)/max(dot(d,d),1.e-6),0.,1.);return clamp(r+.5-length(p-a-d*t),0.,1.);}
 void main(){
  vec2 p=uv*vec2(79.,119.);vec2 a=p/scale+vec2(1550.,160.-drift);
  // Body variants are exact original cut raster at 8 subpixel vertical offsets.
  // Integer translation stays exact; select nearest authored subpixel sample.
  float grid=floor(drift*scale.y*8.+.5),iy=floor(grid/8.),phase=grid-8.*iy;
  vec2 bp=vec2(p.x,p.y-iy);
  vec4 c=vec4(0.);if(bp.y>=.5&&bp.y<=67.5)c=texture(body,vec2(bp.x,bp.y+phase*68.)/vec2(79.,544.));
  vec2 wUV=(a-vec2(1613.,209.))/vec2(11.,125.);
  if(all(greaterThanEqual(wUV,vec2(0.)))&&all(lessThanEqual(wUV,vec2(1.))))c=over(texture(water,wUV),c);
  // Original stroke centers x in [1615.31,1621.60] and y <=338.68;
  // maximum antialias support <1.35 art pixels in either axis. The
  // conservative exact support below excludes only zero-coverage fragments.
  if(a.x>=1610.&&a.x<=1627.&&a.y>=206.&&a.y<=342.)for(int i=0;i<10;i++){float f=fract(float(i)*.618+time*(.39+float(i%3)*.07));float u=1613.+11.*(.21+.54*float(i*7%11)/10.),v=209.+125.*f;float len=min(4.+float(i%6),125.*.24)*(1.-f*.48);
   vec2 p0=(vec2(u,v)-vec2(1550.,160.-drift))*scale,p1=(vec2(u+.35*f,v+len)-vec2(1550.,160.-drift))*scale;
   float alpha=min(1.,f*15.)*pow(1.-f,1.55)*.64*capsule(p,p0,p1,(i%2==1?.68:1.1)*scale.x*.5);
   vec3 rgb=i%3==0?vec3(205.,251.,255.)/255.:vec3(153.,224.,255.)/255.;c=over(vec4(rgb*alpha,alpha),c);
  }color=c;
 }`;
 const finalFrag=`#version 300 es
 precision highp float;in vec2 uv;out vec4 color;uniform sampler2D inputTex;
 void main(){color=texture(inputTex,vec2(uv.x,1.-uv.y));}`;
export function createEastGpu(gl,{hidden=()=>false}={}){
 let source=null,final=null,vao=null,body=null,water=null,target=null,fbo=null,closed=false,prepared=null,signature=null,rect=null,uploads=0,passes=0,samples=0,guards=0,sourceImages=null;
 const locations=(p,keys)=>{const x=Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(p,k)]));need(Object.values(x).every(Boolean),"shader ABI");return x;};
 function dispose(){if(closed)return;closed=true;for(const t of [body,water,target])if(t)gl.deleteTexture(t);if(fbo)gl.deleteFramebuffer(fbo);if(vao)gl.deleteVertexArray(vao);if(source)gl.deleteProgram(source);if(final)gl.deleteProgram(final);body=water=target=fbo=vao=source=final=prepared=signature=sourceImages=null;}
 try{source=createSceneProgram(gl,V,srcFrag);final=createSceneProgram(gl,V,finalFrag);vao=gl.createVertexArray();need(source&&final&&vao,"source program");const sl=locations(source,["uRect","uSize","body","water","time","drift"]),fl=locations(final,["uRect","uSize","inputTex"]);
 function makeTexture(image,w,h,mip){const tex=gl.createTexture();need(tex,"texture allocation");try{gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(image){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);if(mip)gl.generateMipmap(gl.TEXTURE_2D);}else gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);return tex;}catch(e){gl.deleteTexture(tex);throw e;}}
 function initialize(a){need(eq([a.body.width,a.body.height],[79,544])&&eq([a.water.width,a.water.height],[22,250]),"exact sealed source dimensions");
  const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));gl.activeTexture(gl.TEXTURE0);
  try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);body=makeTexture(a.body,79,544,false);water=makeTexture(a.water,22,250,true);target=makeTexture(null,W,H,false);fbo=gl.createFramebuffer();need(fbo,"framebuffer");gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"exact bounded source upload");sourceImages=[a.body,a.water];uploads+=2;guards++;}
  finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}}
 function prepare(c,a,p){need(!closed&&!hidden()&&c.key===EAST_KEY&&a&&a.pose&&typeof a.signature==="string"&&p.length===4&&p.every(Number.isFinite),"current admitted descriptor");if(!body)initialize(a);need(sourceImages[0]===a.body&&sourceImages[1]===a.water,"immutable original source replacement");
  if(signature!==a.signature){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,W,H);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.useProgram(source);gl.bindVertexArray(vao);gl.uniform4f(sl.uRect,0,0,W,H);gl.uniform2f(sl.uSize,W,H);gl.uniform1f(sl.time,a.pose.t);gl.uniform1f(sl.drift,a.pose.drift);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,body);gl.uniform1i(sl.body,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,water);gl.uniform1i(sl.water,1);gl.drawArrays(gl.TRIANGLES,0,6);gl.activeTexture(gl.TEXTURE0);need(!gl.isContextLost(),"source lost");signature=a.signature;passes++;}
  const [x,y,w,h]=a.box;rect=[p[2]+x*p[0],p[3]+y*p[1],w*p[0],h*p[1]];prepared=c;return true;}
 function sample(c,w,h){need(!closed&&!hidden()&&prepared===c&&target&&rect,"current original east sample");gl.useProgram(final);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.uniform1i(fl.inputTex,0);gl.uniform2f(fl.uSize,w,h);gl.uniform4f(fl.uRect,...rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"east sample lost");samples++;}
 return F({prepare,sample,park(){prepared=null;},dispose,passCount:()=>passes,snapshot:()=>F({uploads,samples,passes,guards,bytes:uploads?PIXELS*4:0,allocatedPixels:target?PIXELS+W*H+1773:0,sourcePixels:PIXELS,targetPixels:W*H,mipPixels:water?1773:0,preparedRevision:prepared?.revision??null})});
 }catch(e){dispose();throw e;}
}

import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {SAKURA_CAP,SAKURA_SUFFIX} from "./native-sakura-isle-room.js";
import {GEAR_PLATE_ROW} from "./native-original-lab-gear.js";
// Literal original greenhouse glass, source registration greenhouse.js z580.
// Shared source time; GPU exact rectangular pixel coverage, original path mask.
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error('Original greenhouse glass: '+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const GLASS_BOX=F([969,88,281,196]),GLASS_SRC=F([1215,110,340,238]),GLASS_DURATION=1.2;
export const GLASS_ARCH='M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z';
export function literalGlass(g,a){const f=Math.min(a/1.2,1);if(f<1){g.save();g.clip(new Path2D(GLASS_ARCH));g.globalAlpha=.2*Math.sin(f*Math.PI);g.strokeStyle='#fff8cd';g.lineWidth=16;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(1190+460*f,114);g.lineTo(1100+460*f,306);g.stroke();g.restore();}}
// Exact small authored source alpha transfer, only during the original click.
// No Canvas TexImageSource interop, no GPU readback, no full source upload.
export function createGlassAlphaSource(){
 const c=document.createElement('canvas');c.width=281;c.height=196;const g=c.getContext('2d',{alpha:true,willReadFrequently:true}),pixels=new Uint8Array(96*176);
 let last=null;
 function paint(age){
  if(!Number.isFinite(age)||age<0||age>1.2)throw Error('Original glass age');
  if(last?.age===age)return last;
  g.resetTransform();g.clearRect(0,0,281,196);g.scale(281/340,196/238);g.translate(-1215,-110);literalGlass(g,age);
  const f=age/1.2,x0=Math.max(0,Math.floor((1100+460*f-11-1215)*281/340)),x1=Math.min(281,Math.ceil((1190+460*f+11-1215)*281/340)),w=Math.max(0,x1-x0);
  if(w>96)throw Error('Original glass bounded strip');
  if(w){const d=g.getImageData(x0,0,w,176).data;for(let i=0;i<w*176;i++)pixels[i]=d[i*4+3];}
  return last=Object.freeze({age,origin:x0,width:w,height:176,bytes:pixels.subarray(0,w*176)});
 }
 return Object.freeze({paint,dispose(){c.width=c.height=0;last=null;}});
}
export const GLASS_ID="garden-glass",GLASS_CAP="native-original-greenhouse-glass",GLASS_SUFFIX="-greenhouse-glass",GLASS_SLOT="effect:"+GLASS_ID;
export const GLASS_COLOR=F({destination:"test/greenhouse-glass/foreground-color.png",bytes:161118,sha256:"6fcfacc03267a491744ae5872a03612fff8065365dbfffda5ef26d8033c9e092",dimensions:F([426,299])});
export const GLASS_HIT=F({destination:"test/greenhouse-glass/glass-hit.bin",bytes:6885,sha256:"8538d54fb7fb22a56ef68250a33426acf346ed928b873d9101a7d909c2fcfd06"});
const marker=F({native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",captureArtifact:18449319658,captureSha256:"0673a06089aeb751c744ba3904643ec353afd12b2063441cb2c550cc25ee9484",parentPlateSha256:GEAR_PLATE_ROW.sha256,colorSha256:GLASS_COLOR.sha256,hitSha256:GLASS_HIT.sha256,z:580,order:101,box:GLASS_BOX});
export function withGlassMap(map){need(map.sakuraMotion&&!map.greenhouseGlassMotion&&map.labGearMotion?.cleanPlateSha256===GEAR_PLATE_ROW.sha256&&map.staticMerge.groups.find(r=>r.name==="table-consolidated-2")?.nativeGear?.affectedPixels===6523,"exact selected original table predecessor");
 need(eq(map.captureMembers.find(r=>r.id==="layered-garden-glass"),{id:"layered-garden-glass",z:580,order:101,originalBand:"table",capture:"table-1"}),"exact original registration");
 return F({...map,greenhouseGlassMotion:marker});}
export const isGlassMap=m=>eq(m?.greenhouseGlassMotion,marker);
export function reverseGlassMap(m){need(isGlassMap(m),"exact glass marker");const p=structuredClone(m);delete p.greenhouseGlassMotion;need(eq(withGlassMap(p),m),"only exact source marker");return p;}
const admitted=new WeakSet();
export function ownsGlass(c,revision,t,reduced){return admitted.has(c)&&c.revision===revision&&c.state.t===t&&c.state.reduced===reduced&&!reduced&&Number.isFinite(c.state.age)&&c.state.age>=0&&c.state.age<GLASS_DURATION;}
export function extendNativeGlassAssembly(base,map){
 need(base.fixture?.id.endsWith(SAKURA_SUFFIX)&&base.capabilities.includes(SAKURA_CAP)&&isGlassMap(map)&&!base.effects[GLASS_ID],"exact selected full74 predecessor");
 const keys=createNativeScenePlan(map).filter(s=>base.fixture.slotKeys.includes(s.key)||s.key===GLASS_SLOT).map(s=>s.key),i=keys.indexOf(GLASS_SLOT);
 need(keys[i-1]==="plate:table-consolidated-2"&&keys[i+1]==="effect:cabinet-drawers","original first table effect after baked glass body");
 const routes=[...base.fixture.routes];routes.splice(routes.indexOf("scope"),0,GLASS_ID);
 const owner=F({create({assets,slotKeys}){
  need(eq(slotKeys[GLASS_ID],[GLASS_SLOT]),"one original source slot");const hits=assets.bytes("glassHit");need(hits instanceof Uint8Array&&hits.length===GLASS_HIT.bytes,"exact original authored alpha authority");
  let clock=null,t=0,at=-100,serial=0,reduced=false,parked=false;
  function next(c){return t+(!clock?c.reduced?0:c.t:!c.reduced&&!reduced?Math.max(0,c.t-clock.t):0);}
  function advance({clock:c}){need(c.visible&&(!clock||c.revision>clock.revision&&c.t>=clock.t),"shared visible original clock");t=next(c);clock=c;reduced=c.reduced;parked=false;if(reduced)at=-100;}
  function hit(route,p,ctx){if(parked||ctx.clock.reduced||route!==GLASS_ID||!p?.point)return null;const [x,y]=p.point,u=Math.floor(x-GLASS_BOX[0]),v=Math.floor(y-GLASS_BOX[1]);if(u<0||v<0||u>=281||v>=196)return null;const n=v*281+u;return hits[n>>3]&(1<<(n&7))?GLASS_ID:null;}
  function activate(route,id,p,ctx){if(id!==GLASS_ID||hit(route,p,ctx)!==id)return false;at=next(ctx.clock);serial++;return true;}
  function snapshot(ctx){need(clock?.revision===ctx.clock.revision,"same original frame");const age=Math.max(0,t-at),active=!reduced&&!parked&&age<GLASS_DURATION,state=F({t:clock.t,reduced,serial,age,active});
   if(!active)return F({state,slots:F({[GLASS_SLOT]:F({commands:F([]),inactive:"original transparent idle glass effect"})})});
   const c=F({kind:GLASS_CAP,key:GLASS_ID,revision:clock.revision,state});admitted.add(c);return F({state,slots:F({[GLASS_SLOT]:F({commands:F([c])})})});
  }
  return F({initialize:advance,advance,hit,activate,snapshot,wantsFrame:()=>!parked&&!reduced&&t-at<GLASS_DURATION,parkTransientEffects(){parked=true;at=-100;},dispose(){parked=true;clock=null;}});
 }});
 const input=F(["worldMap","glassColor","glassHit"]),fixture=F({...base.fixture,id:base.fixture.id+GLASS_SUFFIX,effects:F([...base.fixture.effects,GLASS_ID]),routes:F(routes),slotKeys:F(keys),inputKeys:F([...base.fixture.inputKeys,"glassColor","glassHit"])});
 return F({...base,fixture,effects:F({...base.effects,[GLASS_ID]:F({owner:GLASS_ID,requires:F([GLASS_CAP]),maxCommands:1,assetKeys:input})}),routes:F({...base.routes,[GLASS_ID]:F({owner:GLASS_ID,assetKeys:F(["worldMap","glassHit"])})}),owners:F({...base.owners,[GLASS_ID]:owner}),capabilities:F([...base.capabilities,GLASS_CAP]),maxCommands:base.maxCommands+1});
}
const vert=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const frag=`#version 300 es
precision highp float;uniform sampler2D uAlpha,uForeground;uniform ivec2 uStrip;in vec2 uv;out vec4 color;
float alphaAt(ivec2 p){int x=p.x-uStrip.x;if(x<0||x>=uStrip.y||p.y<0||p.y>=176)return 0.;return texelFetch(uAlpha,ivec2(x,p.y),0).r;}
void main(){vec2 q=uv*vec2(281.,196.)-.5;ivec2 p=ivec2(floor(q));vec2 f=fract(q);float a=mix(mix(alphaAt(p),alphaAt(p+ivec2(1,0)),f.x),mix(alphaAt(p+ivec2(0,1)),alphaAt(p+ivec2(1,1)),f.x),f.y);
 // Actual original fixed compositor response, held-out source phases;
 // preserve the selected table body/later art rather than overlaying a flat line.
 vec3 rgb=texture(uForeground,(uv*vec2(421.5,294.)+vec2(2.5))/vec2(426.,299.)).rgb;color=vec4(rgb*a,a);}`;
export function createGlassGpu(gl,image,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,foreground=null,source=null,closed=false,uploads=0,bytes=0,maxBytes=0,samples=0,last=null;
 function dispose(){if(closed)return;closed=true;if(tex)gl.deleteTexture(tex);if(foreground)gl.deleteTexture(foreground);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);source?.dispose();source=null;}
 try{
  need(image?.width===426&&image?.height===299&&!hidden(),"exact original foreground asset");program=createSceneProgram(gl,vert,frag);vao=gl.createVertexArray();tex=gl.createTexture();foreground=gl.createTexture();need(program&&vao&&tex&&foreground,"bounded source resources");
  const keys=[gl.UNPACK_ALIGNMENT,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS];
  function unpack(fn){const old=keys.map(k=>gl.getParameter(k));try{gl.pixelStorei(keys[0],1);gl.pixelStorei(keys[1],false);gl.pixelStorei(keys[2],false);for(const k of keys.slice(3))gl.pixelStorei(k,0);fn();}finally{keys.forEach((k,i)=>gl.pixelStorei(k,old[i]));}}
  function params(filter){for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);params(gl.NEAREST);unpack(()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,96,176,0,gl.RED,gl.UNSIGNED_BYTE,null));
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,foreground);params(gl.LINEAR);unpack(()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image));gl.activeTexture(gl.TEXTURE0);
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"exact source setup");
  const loc=Object.fromEntries(["uAlpha","uForeground","uStrip","uRect","uSize"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"original source shader ABI");
  let prepared=null,preparedRow=null;
  function prepare(c){
   prepared=preparedRow=null;
   if(!c){source?.dispose();source=null;last=null;return true;}
   need(!closed&&!hidden()&&ownsGlass(c,c.revision,c.state.t,c.state.reduced),"current original click prepare");
   source??=createGlassAlphaSource();const row=source.paint(c.state.age);prepared=c;preparedRow=row;
   if(!row.width||last===row)return true;
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"original source transfer preflight");
   unpack(()=>gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,row.width,row.height,gl.RED,gl.UNSIGNED_BYTE,row.bytes));need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"bounded typed source transfer");last=row;uploads++;bytes+=row.bytes.length;maxBytes=Math.max(maxBytes,row.bytes.length);return true;
  }
  function sample(c,p,w,h){
   need(!closed&&!hidden()&&prepared===c&&preparedRow&&ownsGlass(c,c.revision,c.state.t,c.state.reduced)&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0,"current prepared original click source");
   const row=preparedRow;if(!row.width)return;
   const [x,y,bw,bh]=GLASS_BOX,rect=[p[2]+x*p[0],p[3]+y*p[1],bw*p[0],bh*p[1]];
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.uniform1i(loc.uAlpha,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,foreground);gl.uniform1i(loc.uForeground,1);gl.uniform2i(loc.uStrip,row.origin,row.width);gl.uniform4f(loc.uRect,...rect);gl.uniform2f(loc.uSize,w,h);gl.drawArrays(gl.TRIANGLES,0,6);gl.activeTexture(gl.TEXTURE0);need(!gl.isContextLost(),"ordered source draw");samples++;
  }
  return F({prepare,sample,park(){source?.dispose();source=null;last=prepared=preparedRow=null;},dispose,snapshot:()=>F({uploads,bytes,maxBytes,samples,allocatedPixels:closed?0:426*299+96*176,immutableUploads:1,immutableRgbaBytes:426*299*4,alphaAllocatedBytes:96*176,closed})});
 }catch(e){dispose();throw e;}
}

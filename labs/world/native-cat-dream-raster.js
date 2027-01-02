// Bounded original sleep-mark painter. No independent animation loop or
// visible canvas. The texture is rasterized at the current world projection.
import {drawCatSleepMarks} from "../../src/rooms/lounge/cat-sleep.js";
import {paintInBox} from "./painter-slots.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {PROVIDER_ASSETS} from "./native-asset-contract.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Cat dreams: "+m);};
const ID="cat-dreams",KEY="effect:"+ID,BOX=F([461,338,48,55]);
export const CAT_DREAM_RASTER_CAP="native-original-cat-dream-raster";
const eq=(a,b)=>a?.length===b.length&&a.every((x,i)=>x===b[i]);
const admitted=new WeakSet();
export function ownsCatDreamRaster(c,rev,t,reduced){return admitted.has(c)&&c.revision===rev&&c.state.time===t&&c.state.still===reduced;}
export function extendNativeCatDreamRasterAssembly(base,map){
 need(base.fixture&&base.pointerOwner==="player-room"&&base.typedLoungeGestures&&base.fixture.excludedSlotKeys.includes(KEY)&&!base.effects[ID]&&eq(map.boxes[ID],BOX),"exact source scope");
 need(PROVIDER_ASSETS[ID].every(k=>base.fixture.inputKeys.includes(k)),"exact existing asset inventory");
 const selected=new Set([...base.fixture.slotKeys,KEY]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(KEY);
 need(keys[i-1]==="effect:cat","original cat painter order");
 let playerState=null;const prior=base.owners["player-room"];
 const player=F({create(setup){playerState=null;const original=prior.create(setup);return F({...original,snapshot(ctx){const snap=original.snapshot(ctx);
  need(snap.state?.revision===ctx.clock.revision&&snap.state?.t===ctx.clock.t&&snap.state?.reduced===ctx.clock.reduced,"same player frame");
  playerState=F({revision:ctx.clock.revision,time:ctx.clock.t,still:ctx.clock.reduced,petting:snap.state.petPose?.kind==="petting"});return snap;}});}});
 const dreams=F({create(setup){need(eq(setup.slotKeys[ID],[KEY]),"original slot");let clock=null;
  function advance(ctx){need(ctx.clock.visible&&(!clock||ctx.clock.revision>clock.revision),"visible clock");clock=ctx.clock;}
  function snapshot(ctx){need(clock?.revision===ctx.clock.revision&&playerState?.revision===clock.revision,"source frame order");const c=F({kind:CAT_DREAM_RASTER_CAP,key:ID,revision:clock.revision,state:playerState});admitted.add(c);return F({slots:F({[KEY]:F({commands:F([c])})}),state:playerState});}
  return F({initialize:advance,advance,snapshot,wantsFrame:f=>!f?.reduced});}});
 const fixture=F({...base.fixture,id:base.fixture.id+"-cat-dream-raster",effects:F([...base.fixture.effects,ID]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==KEY))});
 return F({...base,fixture,effects:F({...base.effects,[ID]:F({owner:ID,requires:F([CAT_DREAM_RASTER_CAP]),maxCommands:1,assetKeys:PROVIDER_ASSETS[ID]})}),owners:F({...base.owners,"player-room":player,[ID]:dreams}),capabilities:F([...base.capabilities,CAT_DREAM_RASTER_CAP]),maxCommands:base.maxCommands+1});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createCatDreamRasterGpu(gl,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,scratch=null,g=null,prepared=null,rect=null,signature=null,closed=false,uploads=0,bytes=0,samples=0;
 function park(){prepared=null;rect=signature=null;if(tex)gl.deleteTexture(tex);tex=null;if(scratch)scratch.width=scratch.height=1;scratch=g=null;}
 function dispose(){if(closed)return;closed=true;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
 program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"program");
 const loc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"ABI");
 function prepare(c,projection){
  need(!closed&&!hidden()&&admitted.has(c)&&projection?.length===4&&projection.every(Number.isFinite),"exact visible command");
  const [sx,sy,ox,oy]=projection,[x,y,w,h]=BOX;
  need(sx>0&&sy>0&&sx<=Math.sqrt(2100000/(1344*862))+1e-9&&sy<=Math.sqrt(2100000/(1344*862))+1e-9,"projection cap");
  const l=Math.floor(x*sx+ox)-2,t=Math.floor(y*sy+oy)-2,r=Math.ceil((x+w)*sx+ox)+2,b=Math.ceil((y+h)*sy+oy)+2,nw=r-l,nh=b-t;
  need(nw>0&&nw<=70&&nh>0&&nh<=80,"literal projected support");
  const s=c.state,sig=JSON.stringify([s.still,s.petting,s.still?0:s.time,...projection,l,t,nw,nh]);
  if(signature!==sig){
   if(!tex){tex=gl.createTexture();need(tex,"texture");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);scratch=new OffscreenCanvas(nw,nh);}
   if(scratch.width!==nw||scratch.height!==nh){scratch.width=nw;scratch.height=nh;}
   g=scratch.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g,"scratch context");
   g.resetTransform();g.clearRect(0,0,nw,nh);g.setTransform(sx,0,0,sy,ox-l,oy-t);paintInBox(g,BOX,48,55,()=>drawCatSleepMarks(g,s.time,{still:s.still,petting:s.petting}));
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
   try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);
    if(!rect||rect[2]!==nw||rect[3]!==nh)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,scratch);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,scratch);
   }finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"bounded raster transfer");
   uploads++;bytes+=nw*nh*4;rect=[l,t,nw,nh];signature=sig;
  }
  prepared=c;return true;
 }
 function sample(c,w,h){need(!closed&&!hidden()&&prepared===c&&rect,"current prepared dream");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"ordered dream sample");samples++;}
 return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,bytes,samples,allocatedPixels:rect?rect[2]*rect[3]:0,preparedRevision:prepared?.revision??null,closed})});
 }catch(e){dispose();throw e;}
}

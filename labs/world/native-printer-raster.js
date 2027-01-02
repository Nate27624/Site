// Original printer animation, one bounded device-grid texture. The existing
// static house plate owns the enclosure; only the authored effect is painted.
import {registerWorkshopPrinter} from "../../src/rooms/workshop/workshop-printer-view.js";
import {createPrinterJob} from "../../src/rooms/workshop/printer.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintInBox} from "./painter-slots.js";
import {spriteHit} from "./sprite-hit.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {FULL_NATIVE_INPUT_ORDER} from "./native-world-contract.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Printer: "+m);};
const ID="printer",KEY="effect:printer",ROOM="printer-room",BOX=F([974.984375,577,81,105]),MASK=F([81,105]),INPUTS=F(["worldMap","printerHit"]);
const SOURCE=F([340,69,106,148]),EFFECT_SOURCE=F([350,108,408,192]),SUPPORT=F([BOX[0]+(EFFECT_SOURCE[0]-340)*81/106,BOX[1]+(EFFECT_SOURCE[1]-69)*105/148,(EFFECT_SOURCE[2]-EFFECT_SOURCE[0])*81/106,(EFFECT_SOURCE[3]-EFFECT_SOURCE[1])*105/148]);
export const PRINTER_RASTER_CAP="native-original-printer-raster";
const eq=(a,b)=>a?.length===b.length&&a.every((x,i)=>x===b[i]);
const admitted=new WeakMap();
export function ownsPrinterRaster(c,rev,t,reduced){return admitted.has(c)&&c.revision===rev&&c.state.time===t&&c.state.still===reduced;}
export function extendNativePrinterRasterAssembly(base,map){
 need(base.fixture&&base.typedLoungeGestures&&!base.effects[ID]&&!base.routes[ID]&&base.fixture.excludedSlotKeys.includes(KEY)&&eq(map.boxes[ID],BOX)&&eq(map.printerMask?.size,MASK)&&map.printerMask.sha256==="f46cdd05700f6f5652e62dc0fa3ec4ce49492e2477d8bea98027e9f9feba611a","exact original source");
 const selected=new Set([...base.fixture.slotKeys,KEY]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key);
 const i=keys.indexOf(KEY);need(keys[i-1]==="effect:beanbag"&&keys[i+1]==="effect:mailbox","original printer painter order");
 const routes=FULL_NATIVE_INPUT_ORDER.filter(k=>base.fixture.routes.includes(k)||k===ID);
 const job=createPrinterJob({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},6);
 const owner=F({create({assets,slotKeys}){
  need(eq(slotKeys[ROOM],[KEY]),"exact printer slot");
  const mask=assets.bytes("printerHit");need(mask instanceof Uint8Array&&mask.byteLength===8505,"verified original hit mask");
  let effect=null,g=null,current=null,clock=null,view=null,reduced={matches:false},closed=false,actions=0;
  const control=document.createElement("button");
  control.getBoundingClientRect=()=>{const [x,y,w,h]=BOX;return {left:view.left+x*view.unit,top:view.top+y*view.unit,width:w*view.unit,height:h*view.unit};};
  const helpers={};for(const k of ["oval","path","ramp"])helpers[k]=(...a)=>worldPaintHelpers(g)[k](...a);
  const original=registerWorkshopPrinter({heldOwner:true,jobClock:()=>clock?.wallMs??Date.now(),labPart(id,label,box,rect,outline,anim){need(id==="lab-core"&&eq(box,[975,577,81,105])&&eq(rect,SOURCE)&&!effect,"literal source registration");effect=anim.effect;},getContext:()=>g,lookup:()=>control,motion:{checked:true},reduce:reduced,requestRepaint:()=>{},halo:(...a)=>paintRadialHalo(g,...a),...helpers});
  need(effect,"literal source effect");
  function advance(ctx){need(!closed&&ctx.clock.visible&&(!clock||ctx.clock.revision>clock.revision),"shared visible clock");clock=ctx.clock;view=ctx.view;current=F(job(clock.wallMs));}
  function paint(canvasCtx,state){need(!closed&&current&&canvasCtx,"current original painter");g=canvasCtx;const prev=reduced.matches;reduced.matches=state.still;try{paintInBox(g,BOX,81,105,()=>{g.lineJoin=g.lineCap="round";g.scale(81/106,105/148);g.translate(-340,-69);effect(state.time,Infinity,()=>{},{frame:state.job,updateUI:false});});}finally{g=null;reduced.matches=prev;}}
  function snapshot(ctx){need(clock?.revision===ctx.clock.revision&&current,"current printer frame");view=ctx.view;original.updatePrinterStatus(current);const description=F(original.describePrinterFrame(current)),state=F({time:clock.t,still:clock.reduced,job:current,description});
   const c=F({kind:PRINTER_RASTER_CAP,key:ID,revision:clock.revision,state});admitted.set(c,paint);
   return F({slots:F({[KEY]:F({commands:F([c])})}),state:F({actions,...state})});}
  function hit(route,p){return route===ID&&spriteHit(mask,MASK,BOX,p.point,p.unit)?ID:null;}
  function activate(route,target,p,ctx){if(closed||target!==ID||hit(route,p)!==ID||!current)return false;view=ctx.view;original.togglePrinterStatusAt(current);actions++;return true;}
  return F({initialize:advance,advance,snapshot,hit,activate,wantsFrame:f=>!f?.reduced,parkTransientEffects:original.closePrinterStatus,dispose(){if(!closed){closed=true;original.dispose();}}});
 }});
 const fixture=F({...base.fixture,id:base.fixture.id+"-printer-raster",effects:F([...base.fixture.effects,ID]),routes:F(routes),inputKeys:F([...new Set([...base.fixture.inputKeys,...INPUTS])]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==KEY))});
 return F({...base,fixture,effects:F({...base.effects,[ID]:F({owner:ROOM,requires:F([PRINTER_RASTER_CAP]),maxCommands:1,assetKeys:INPUTS})}),routes:F({...base.routes,[ID]:F({owner:ROOM,assetKeys:INPUTS})}),owners:F({...base.owners,[ROOM]:owner}),capabilities:F([...base.capabilities,PRINTER_RASTER_CAP]),maxCommands:base.maxCommands+1});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createPrinterRasterGpu(gl,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,scratch=null,prepared=null,rect=null,signature=null,closed=false,uploads=0,bytes=0,samples=0;
 function park(){prepared=null;rect=signature=null;if(tex)gl.deleteTexture(tex);tex=null;if(scratch)scratch.width=scratch.height=1;scratch=null;}
 function dispose(){if(closed)return;closed=true;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"program");
  const loc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"ABI");
  function prepare(c,projection){
   const paint=admitted.get(c);need(!closed&&!hidden()&&paint&&projection?.length===4&&projection.every(Number.isFinite),"exact current source command");
   const [sx,sy,ox,oy]=projection,[x,y,w,h]=SUPPORT;
   need(sx>0&&sy>0&&sx<=Math.sqrt(2100000/(1344*862))+1e-9&&sy<=Math.sqrt(2100000/(1344*862))+1e-9,"projection cap");
   const l=Math.floor(x*sx+ox)-2,t=Math.floor(y*sy+oy)-2,r=Math.ceil((x+w)*sx+ox)+2,b=Math.ceil((y+h)*sy+oy)+2,nw=r-l,nh=b-t;
   need(nw>0&&nw<=65&&nh>0&&nh<=86,"bounded original support");
   const s=c.state,d=s.description,sig=JSON.stringify([s.still,d.done,s.job.index,d.layer,s.still||d.done?0:s.time,...projection,l,t,nw,nh]);
   if(signature!==sig){
    if(!tex){tex=gl.createTexture();need(tex,"texture");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);scratch=new OffscreenCanvas(nw,nh);}
    if(scratch.width!==nw||scratch.height!==nh){scratch.width=nw;scratch.height=nh;}
    const g=scratch.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g,"scratch");g.resetTransform();g.clearRect(0,0,nw,nh);g.setTransform(sx,0,0,sy,ox-l,oy-t);paint(g,s);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
    try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);if(!rect||rect[2]!==nw||rect[3]!==nh)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,scratch);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,scratch);}finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
    need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"bounded source transfer");uploads++;bytes+=nw*nh*4;rect=[l,t,nw,nh];signature=sig;
   }
   prepared=c;return true;
  }
  function sample(c,w,h){need(!closed&&!hidden()&&prepared===c&&rect,"prepared original printer");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"ordered sample");samples++;}
  return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,bytes,samples,allocatedPixels:rect?rect[2]*rect[3]:0,preparedRevision:prepared?.revision??null,closed})});
 }catch(e){dispose();throw e;}
}

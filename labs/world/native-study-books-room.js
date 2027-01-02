// Original study shelf: one bounded source raster that changes only on click.
// Artwork and pose are the original native registration, not an approximation.
import {createStudyBooksMotion,paintStudyBooks,STUDY_BOOKS_SOURCE,STUDY_BOOKS_CROP} from "../../src/rooms/study/study-books-motion.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Study books: "+m);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const STUDY_ID="study-books",STUDY_SLOT="effect:"+STUDY_ID,STUDY_CAP="native-original-study-books";
export const STUDY_BOX=F([893,251,114.984375,64.984375]),STUDY_SIZE=F([115,65]);
export const STUDY_NATIVE="465a3e0416a4e32a55339a77a1b290f27d6ffcc1";
export const STUDY_RACK_PLATE="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c";
export const STUDY_CLEAN_PLATE="0175ddc75687ef1499a4052f54c63860fe11fbdef8e15fd8be2b3c6f63841682",STUDY_CLEAN_BYTES=585058,STUDY_CLEAN_DEST="test/study-variant/table-consolidated-2.webp";
export const STUDY_SOURCE_HASH="85b15169e8890fe03782565399982f7868b2cb7f6693944fbb46c876e5318db6",STUDY_SOURCE_BYTES=33144,STUDY_SOURCE_DEST="test/study-variant/study-source.png";
const admitted=new WeakMap();
export function ownsStudyBooks(c,rev,time,reduced){return admitted.has(c)&&c.revision===rev&&c.state.time===time&&c.state.still===reduced&&Object.isFrozen(c.state);}
export function makeStudyBooksMap(rack){
 const g=rack.staticMerge?.groups?.find(x=>x.name==="table-consolidated-2"),slots=rack.painterBands?.table;
 need(g?.sha256===STUDY_RACK_PLATE&&!rack.studyBooksMotion&&!rack.boxes[STUDY_ID]&&same(slots.slice(1,4),[{plate:"table-consolidated-2"},{effect:"server-rack"},{effect:"lab-puppy"}]),"exact rack predecessor");
 need(same(rack.captureMembers.find(x=>x.id==="layered-study-books"),{id:"layered-study-books",z:710,order:110,originalBand:"table",capture:"table-1"}),"original source registration");
 const map=structuredClone(rack),plate=map.staticMerge.groups.find(x=>x.name==="table-consolidated-2");
 const metadata={native:STUDY_NATIVE,box:[...STUDY_BOX],size:[...STUDY_SIZE],source:[...STUDY_BOOKS_SOURCE],sourceCrop:[...STUDY_BOOKS_CROP],sourceSha256:STUDY_SOURCE_HASH,sourceBytes:STUDY_SOURCE_BYTES,cleanPlateSha256:STUDY_CLEAN_PLATE,parentPlateSha256:STUDY_RACK_PLATE,cleanPlateRect:[1228,262,1352,335],nativeCaptureRun:53240242369,affectedPixels:6169};
 map.studyBooksMotion=metadata;map.boxes[STUDY_ID]=[...STUDY_BOX];
 map.painterBands.table.splice(2,0,{effect:STUDY_ID});
 plate.sha256=STUDY_CLEAN_PLATE;plate.nativeStudyBooks={parentSha256:STUDY_RACK_PLATE,support:[1228,262,1352,335],affectedPixels:6169};
 map.effectSources.push({id:"layered-study-books",band:"table",z:710,order:110,box:[...STUDY_BOX],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:STUDY_ID});
 return map;
}
export function studyBooksRouteOrder(base){const i=base.indexOf("scope");need(i>0&&!base.includes(STUDY_ID),"original route predecessor");return [...base.slice(0,i),STUDY_ID,...base.slice(i)];}
function exactSource(source){
 need(source&&source.width===STUDY_BOOKS_CROP[2]&&source.height===STUDY_BOOKS_CROP[3],"verified original concept crop");
}
export function createStudyBooksPainter(source,{makeCanvas=(w,h)=>new OffscreenCanvas(w,h)}={}){
 exactSource(source);
 const canvas=makeCanvas(...STUDY_SIZE),g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true}),paths=new Map();
 need(g,"source context");
 let signature=null,mask=null,paints=0,closed=false;
 const cut=d=>{if(!paths.has(d))paths.set(d,new Path2D(d));g.save();g.clip(paths.get(d));g.drawImage(source,STUDY_BOOKS_CROP[0],STUDY_BOOKS_CROP[1]);g.restore();};
 function paint(frame,age){
  need(!closed&&frame&&Number.isFinite(age),"original current pose");
  // Rested and fully leaned poses remain cached after the finite click glow.
  const s=JSON.stringify([frame.fixed,frame.fixed?null:frame.angles,age<1.35?age:null]);
  if(signature===s)return false;
  g.resetTransform();g.clearRect(0,0,...STUDY_SIZE);g.save();g.lineJoin=g.lineCap="round";
  try{g.scale(STUDY_SIZE[0]/STUDY_BOOKS_SOURCE[2],STUDY_SIZE[1]/STUDY_BOOKS_SOURCE[3]);g.translate(-STUDY_BOOKS_SOURCE[0],-STUDY_BOOKS_SOURCE[1]);paintStudyBooks(g,frame,age,{cut,halo:(...a)=>paintRadialHalo(g,...a)});}
  finally{g.restore();}
  signature=s;mask=null;paints++;return true;
 }
 function hit(p){
  const [x,y,w,h]=STUDY_BOX,u=(p[0]-x)/w,v=(p[1]-y)/h;
  // Original source's author-specified interior shortcut, then the real
  // three-art-pixel alpha tolerance from room-hit-testing.js.
  if(u>.07&&u<.8&&v>.26&&v<.91)return true;
  if(u<0||u>1||v<0||v>1||signature===null)return false;
  mask??=g.getImageData(0,0,...STUDY_SIZE).data;
  const i=Math.floor(u*STUDY_SIZE[0]),j=Math.floor(v*STUDY_SIZE[1]);
  for(let y=Math.max(0,j-3);y<Math.min(STUDY_SIZE[1],j+4);y++)for(let x=Math.max(0,i-3);x<Math.min(STUDY_SIZE[0],i+4);x++)if(mask[(y*STUDY_SIZE[0]+x)*4+3]>20)return true;
  return false;
 }
 return F({canvas,paint,hit,signature:()=>signature,paints:()=>paints,dispose(){if(!closed){closed=true;canvas.width=canvas.height=1;mask=null;paths.clear();}}});
}
export function extendNativeStudyBooksAssembly(base,map,source){
 exactSource(source);
 need(base.fixture&&base.effects["server-rack"]&&map.studyBooksMotion?.sourceSha256===STUDY_SOURCE_HASH&&!base.effects[STUDY_ID]&&same(map.boxes[STUDY_ID],STUDY_BOX),"exact source extension");
 const selected=new Set([...base.fixture.slotKeys,STUDY_SLOT]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(STUDY_SLOT);
 need(keys[i-1]==="plate:table-consolidated-2"&&keys[i+1]==="effect:server-rack","source order, no baked duplicate");
 const owner=F({create({slotKeys}){
  need(same(slotKeys[STUDY_ID],[STUDY_SLOT]),"one declared source slot");
  const motion=createStudyBooksMotion(),painter=createStudyBooksPainter(source);
  let clock=null,t=0,at=-100,frame=null,serial=0,reduced=false,closed=false;
  function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
  function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared monotonic visible clock");t=nextTime(c);clock=c;reduced=c.reduced;frame=motion.advance(t);}
  function hit(route,p){return !closed&&route===STUDY_ID&&p?.point&&painter.hit(p.point)?STUDY_ID:null;}
  function activate(route,id,p,ctx){
   if(ctx.clock.reduced||id!==STUDY_ID||hit(route,p)!==id)return false;
   const now=nextTime(ctx.clock);motion.advance(now);motion.toggle(now);at=now;serial++;return true;
  }
  function snapshot(ctx){
   need(clock?.revision===ctx.clock.revision&&frame,"current shared source frame");
   const age=t-at; painter.paint(frame,age);
   const state=F({time:clock.t,still:clock.reduced,pose:frame,age,serial,paintCount:painter.paints(),signature:painter.signature()});
   const c=F({kind:STUDY_CAP,key:STUDY_ID,revision:clock.revision,state});admitted.set(c,F({canvas:painter.canvas,signature:painter.signature()}));
   return F({slots:F({[STUDY_SLOT]:F({commands:F([c])})}),state});
  }
  return F({initialize:advance,advance,snapshot,hit,activate,wantsFrame:()=>!reduced&&t-at<1.35,dispose(){closed=true;painter.dispose();}});
 }});
 const routes=studyBooksRouteOrder(base.fixture.routes);
 const fixture=F({...base.fixture,id:base.fixture.id+"-study-books",effects:F([...base.fixture.effects,STUDY_ID]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==STUDY_SLOT))});
 return F({...base,fixture,effects:F({...base.effects,[STUDY_ID]:F({owner:STUDY_ID,requires:F([STUDY_CAP]),maxCommands:1,assetKeys:F(["worldMap"])})}),routes:F({...base.routes,[STUDY_ID]:F({owner:STUDY_ID,assetKeys:F(["worldMap"])})}),owners:F({...base.owners,[STUDY_ID]:owner}),capabilities:F([...base.capabilities,STUDY_CAP]),maxCommands:base.maxCommands+1});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createStudyBooksGpu(gl,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,signature=null,prepared=null,rect=null,closed=false,uploads=0,samples=0;
 function park(){prepared=null;signature=rect=null;if(tex)gl.deleteTexture(tex);tex=null;}
 function dispose(){if(closed)return;closed=true;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"source GPU program");
  const loc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"original source shader ABI");
  function prepare(c,p){
   const row=admitted.get(c);need(!closed&&!hidden()&&row&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0&&row.canvas.width===115&&row.canvas.height===65,"current original source");
   if(signature!==row.signature){
    const first=!tex;
    if(first){tex=gl.createTexture();need(tex,"source texture");}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    if(first){for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
    const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
    try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);
     if(first)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,row.canvas);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,row.canvas);
    }finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
    need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"bounded source texture transfer");signature=row.signature;uploads++;
   }
   const [x,y,w,h]=STUDY_BOX;rect=[p[2]+x*p[0],p[3]+y*p[1],w*p[0],h*p[1]];prepared=c;return true;
  }
  function sample(c,w,h){
   need(!closed&&!hidden()&&prepared===c&&tex&&rect,"current ordered shelf sample");
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"source sample");samples++;
  }
  return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,samples,bytes:uploads*115*65*4,allocatedPixels:tex?115*65:0,preparedRevision:prepared?.revision??null,closed})});
 }catch(e){dispose();throw e;}
}

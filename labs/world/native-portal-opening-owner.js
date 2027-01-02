// Private opt-in literal original portal opening source and bounded GPU target.
// This is NOT a new visible canvas/RAF, not the threshold or full passage.
// Original native kitchen source 465a3e04: kitchen-legacy-motion blob 9a31...
import {paintRadialHalo as glow} from "../../src/engine/render/radial-light.js";
import {createGpuResidentPortalPrototype} from "./gpu-portal-resident-prototype.js";
import {PASSAGE_DURATION,passagePose} from "./native-portal-passage-art.js";
import {thresholdCelIndex} from "./native-portal-threshold-cels.js";
import {createPortalPassageGpu} from "./gpu-portal-passage.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const TAU=2*Math.PI,{sin,cos}=Math,freeze=Object.freeze;
const need=(v,m)=>{if(!v)throw Error("Portal opening HOLD: "+m);};
const OPENING="M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z";
export const PORTAL_SOURCE=freeze([828,315,185,300]),PORTAL_SUPPORT=freeze([36,44,111,239]);
export const PORTAL_DOOR=freeze([419.828125,199.796875,70.3125,131.84375]);
export const PORTAL_SOURCE_BOX=freeze([396.578125,172.5,107.5,174.234375]);
export const PORTAL_STONE=freeze([398.1762325538595,254.49510013125837,14.999574951465675,47.99910848864782]);
export const PORTAL_OPENING=freeze([PORTAL_SOURCE_BOX[0]+36*PORTAL_SOURCE_BOX[2]/185,PORTAL_SOURCE_BOX[1]+44*PORTAL_SOURCE_BOX[3]/300,111*PORTAL_SOURCE_BOX[2]/185,239*PORTAL_SOURCE_BOX[3]/300]);
const eq=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const ports=new WeakSet();
export const isPortalOpeningPort=p=>!!p&&ports.has(p);
const contains=([l,t,w,h],[x,y],strict=false)=>strict?x>l&&x<l+w&&y>t&&y<t+h:x>=l&&x<=l+w&&y>=t&&y<=t+h;
export function portalOpeningHit(point,stoneOnly=false){return Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)&&(contains(PORTAL_STONE,point,true)||(!stoneOnly&&contains(PORTAL_DOOR,point)));}
function requireMap(map){
 const [x0,y0,w,h]=[27,0,523,424],[dx,dy,sw,sh]=[192,18,900,730],sx=w/sw,sy=h/sh,expected=[x0+(1042-dx)*sx,y0+(406-dy)*sy,34*sx,46*sy];
 need(map?.captureMembers?.some(m=>m.id==="kitchen-sprites"&&m.originalBand==="base")&&map.painterBands?.base?.some(s=>s.plate==="base-consolidated-0")&&map.clock?.rootFilter==="none"&&map.clock?.box?.length===4&&map.clock.box.every((v,i)=>Math.abs(v-expected[i])<.03),"Original c75 kitchen registration");
}
export const PORTAL_CENTER=freeze([PORTAL_DOOR[0]+PORTAL_DOOR[2]/2,PORTAL_DOOR[1]+PORTAL_DOOR[3]/2]);
// Intended source WAAPI curve (native CSS overrides opacity and translates
// its scaled absolute transform toward the stage origin; preserve authored
// doorway shrink/fade instead, not that observed CSS defect).
export function portalFlightEase(progress){const p=Math.min(1,Math.max(0,progress));let lo=0,hi=1;for(let i=0;i<28;i++){const u=(lo+hi)/2,v=1-u,x=3*v*v*u*.42+3*v*u*u*.58+u*u*u;if(x<p)lo=u;else hi=u;}const u=(lo+hi)/2,v=1-u;return 3*v*u*u+u*u*u;}
export function portalFlightPose(age,delta){if(age<0||age>=PASSAGE_DURATION||!delta)return null;const p=portalFlightEase(age/PASSAGE_DURATION),fade=p<.24?1-p/.24:p<=.83?0:(p-.83)/.17,travel=p<.24?p/.24:(1-p)/.76;return freeze({age,translate:freeze([delta[0]*travel,delta[1]*travel]),scale:.06+.94*fade,opacity:Math.min(1,Math.max(0,fade))});}
export function createPrivatePortalOpeningSource(map,{passage=false,threshold=false}={}){
 requireMap(map);need(typeof passage==="boolean"&&typeof threshold==="boolean","Exact portal effect opt-in");let lastWall=-1,lastRevision=-1,at=-1e10,activations=0,paintSerial=0,key=null,current=null,pose=null,parked=false,closed=false,passageAt=-1e10,passageStarts=0,flightDelta=null,thresholdAt=-1e10;
 const owned=new WeakSet(),port=freeze({owns:p=>!closed&&p===current&&owned.has(p)});ports.add(port);
 function time(c){need(!closed&&c?.visible===true&&Number.isSafeInteger(c.revision)&&c.revision>=lastRevision&&Number.isFinite(c.portalWall)&&c.portalWall>=lastWall&&typeof c.reduced==="boolean","Exact admitted shared portal clock");return c.portalWall;}
 function activate(point,c,anchor=null){const wall=time(c);if(c.reduced||!portalOpeningHit(point)||parked)return false;at=wall;activations++;if(threshold){need(Number.isFinite(c.t),"Original threshold room clock");thresholdAt=c.t;}
  if(passage&&wall-passageAt>=PASSAGE_DURATION){passageAt=wall;passageStarts++;flightDelta=Array.isArray(anchor)&&anchor.length===2&&anchor.every(Number.isFinite)?freeze([PORTAL_CENTER[0]-anchor[0],PORTAL_CENTER[1]-(anchor[1]-10)]):null;}
  return true;}
 function flight(c){if(!passage||c.reduced)return null;return portalFlightPose(time(c)-passageAt,flightDelta);}
 function capture(c){const wall=time(c);lastWall=wall;lastRevision=c.revision;if(c.reduced){at=passageAt=thresholdAt=-1e10;flightDelta=null;}const age=wall-at,acting=!c.reduced&&age>=0&&age<2;
  const k=c.reduced?"still":acting+":"+Math.floor(wall*(acting?24:30));if(key!==k||parked||!pose){key=k;pose=freeze({t:c.reduced?0:wall,pull:acting?Math.sin(Math.PI*age/2):0,reduced:c.reduced,acting,paintSerial:++paintSerial});}
  parked=false;const p=passage&&!c.reduced?passagePose(wall-passageAt,PORTAL_CENTER):null;const ta=threshold&&Number.isFinite(c.t)?c.t-thresholdAt:100;current=freeze({revision:c.revision,wall,activations,pose,...(threshold?{threshold:freeze({age:ta,index:thresholdCelIndex(ta)})}:{}),...(passage?{passage:p?freeze(p):null,flight:flight(c),passageStarts}: {})});owned.add(current);return current;
 }
 function park(){parked=true;current=null;key=null;}
 function dispose(){closed=true;current=null;pose=null;}
 return freeze({port,activate,capture,flight,park,dispose,snapshot:()=>freeze({activations,paintSerial,pose,parked,closed,...(passage?{passageCandidate:true,passageStarts,activePassage:!!current?.passage,flight:current?.flight??null}:{}),...(threshold?{thresholdCandidate:true,threshold:current?.threshold??null}:{}),passageQualified:false,thresholdQualified:false,flightQualified:false,sourceCadence:"shared monotonic wall time; original default 30Hz/acting 24Hz; legacy holdAmbient profile not qualified"})});
}
function dot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
}
export function paintPortalOpening(g,opening,t,pull=0){
  // Literal authored 465a3e04 vortex interior. No static masonry pixels
  // are repainted; neither paths nor canvas sizes depend on the viewport.
  g.save();
  g.translate(834,317);g.scale(1.55,1.55);g.clip(opening);
  g.translate(55,98);g.transform(1,-.19,0,1.72,0,0);
  const sky=g.createRadialGradient(0,0,0,0,0,48);
  ["#d1ffff","#775bf5","#372a9b","#211361","#110c3c"].forEach((c,i)=>sky.addColorStop([0,.09,.32,.75,1][i],c));
  g.fillStyle=sky;g.fillRect(-48,-60,96,120);
  g.globalCompositeOperation="lighter";
  for(let i=0;i<74;i++){
    const b=i*2.4+t*.09,r=3+(i*17.31+t*.9)%49;
    g.globalAlpha=.42+.33*sin(t*1.15+i);
    dot(g,r*cos(b),r*sin(b),i%9?.29:.62,"#bbeaff");
  }
  for(let j=0;j<3;j++){
    const phase=t*.34+j*TAU/3+pull*.9;
    g.beginPath();
    for(let i=0;i<=155;i++){
      const u=i/155,b=phase+u*8.1,r=(3+u*33)*(1+.035*sin(4*b+t*.6));
      g.lineTo(r*cos(b),r*sin(b));
    }
    const color=j===0?"#59ceff":j===1?"#b877ff":"#428bff";
    const tint=g.createRadialGradient(0,0,0,0,0,38);
    tint.addColorStop(0,color);tint.addColorStop(.7,color);tint.addColorStop(.91,color+"55");tint.addColorStop(1,color+"00");
    g.lineCap="round";
    for(const [w,alpha] of [[6,.08],[2.5,.2],[.72,.72]]){
      g.strokeStyle=tint;g.lineWidth=w;g.globalAlpha=alpha;g.stroke();
    }
  }
  g.globalAlpha=.9;glow(g,0,0,8+pull*14,"#79edff",.65);
  dot(g,0,0,1.7+pull*4,"#ecffff");
  g.restore();
}

const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}
`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}
`;
export function createPrivatePortalOpeningGpu(gl,port,{hidden=()=>false,resident=false,makeCanvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;}}={}){
 need(isPortalOpeningPort(port)&&typeof hidden==="function","Exact original source port required");
 let residentOwner=null,passageOwner=null,residentDraws=0,residentMaskUploads=0,program=null,vao=null,tex=null,scratch=null,g=null,path=null,closed=false,painted=-1,prepared=null,paints=0,uploads=0,samples=0;
 function park(){prepared=null;painted=-1;passageOwner?.park();if(residentOwner)residentOwner.parkTargets();else if(tex)gl.deleteTexture(tex);tex=null;if(scratch){scratch.width=scratch.height=1;}scratch=g=path=null;}
 function dispose(){if(closed)return;closed=true;park();passageOwner?.dispose();passageOwner=null;residentOwner?.dispose();residentOwner=null;if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);program=vao=null;}
 try{
  program=createSceneProgram(gl,VERT,resident?FRAG.replace("texture(uTexture,uv)","texture(uTexture,vec2(uv.x,1.-uv.y))"):FRAG);vao=gl.createVertexArray();need(program&&vao,"Source projection GPU program");
  const rectLoc=gl.getUniformLocation(program,"uRect"),sizeLoc=gl.getUniformLocation(program,"uSize"),texLoc=gl.getUniformLocation(program,"uTexture");
  need(rectLoc&&sizeLoc&&texLoc,"Source projection GPU ABI");
  function prepare(frame){
   need(!closed&&!hidden()&&port.owns(frame)&&frame.pose,"Current original source receipt");
   const p=frame.pose;need(Number.isSafeInteger(p.paintSerial)&&p.paintSerial>0&&p.t>=0&&p.pull>=0&&p.pull<=1&&p.paintSerial>=painted,"Current source paint serial");
   if(resident){
    if(!residentOwner){residentOwner=createGpuResidentPortalPrototype(gl);residentMaskUploads++;}
    if(p.paintSerial!==painted){residentOwner.draw(p.t,p.pull);painted=p.paintSerial;residentDraws++;}
    tex=residentOwner.texture;need(tex,"Current resident portal transient target");
    if(frame.passage){passageOwner??=createPortalPassageGpu(gl,{hidden});need(passageOwner.prepare(frame.passage,frame.wall),"Current authored passage source");}else passageOwner?.park();
    prepared=frame;return true;
   }
   if(frame.passage)throw Error("HOLD passage requires resident opening route");
   if(!tex){
    tex=gl.createTexture();need(tex,"Portal crop texture allocation");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,111,239,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    scratch=makeCanvas(185,300);g=scratch.getContext("2d");path=new Path2D(OPENING);need(g&&scratch.width===185&&scratch.height===300,"Full original source scratch");
   }
   if(p.paintSerial!==painted){
    g.resetTransform();g.clearRect(0,0,185,300);g.setTransform(1,0,0,1,-828,-315);paintPortalOpening(g,path,p.t,p.pull);paints++;
    // Native WebGL2 TexImageSource sub-rectangle: upload just 111x239
    // original pixels, no getImageData/CPU readback/extra raster surface.
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    const restore=[gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_FLIP_Y_WEBGL].map(k=>[k,gl.getParameter(k)]);
    try{gl.pixelStorei(gl.UNPACK_ROW_LENGTH,185);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,36);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,44);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,111,239,gl.RGBA,gl.UNSIGNED_BYTE,scratch);
    }finally{for(const [k,v] of restore)gl.pixelStorei(k,v);}
    need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"Original crop GPU transfer");painted=p.paintSerial;uploads++;
   }
   prepared=frame;return true;
  }
  function sample(projection,w,h){
   need(!closed&&!hidden()&&prepared&&port.owns(prepared)&&painted===prepared.pose.paintSerial,"Prepared original portal receipt required");
   const [sx,sy,ox,oy]=projection,[x,y,rw,rh]=PORTAL_OPENING;
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(texLoc,0);gl.uniform2f(sizeLoc,w,h);gl.uniform4f(rectLoc,x*sx+ox,y*sy+oy,rw*sx,rh*sy);gl.drawArrays(gl.TRIANGLES,0,6);samples++;
   need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Portal ordered GPU sample");
  }
  function samplePassage(projection,w,h){need(!closed&&!hidden()&&prepared&&port.owns(prepared)&&prepared.passage&&passageOwner,"Current owned passage required");passageOwner.sample(prepared.passage,projection,w,h);return true;}
  return freeze({prepare,sample,samplePassage,park,dispose,snapshot:()=>freeze({paints,uploads,samples,uploadedBytes:uploads*111*239*4,allocatedBytes:resident?(residentOwner?.snapshot().allocatedPixels??0)*4:tex?111*239*4:0,resident,residentDraws,residentMaskUploads,residentImmutableMaskBytes:(residentOwner?.snapshot().immutableMaskPixels??0)*4,residentTransientBytes:(residentOwner?.snapshot().transientTargetPixels??0)*4,residentPrograms:residentOwner?.snapshot().programs??0,residentTargetAllocations:residentOwner?.snapshot().targetAllocations??0,residentTargetParks:residentOwner?.snapshot().targetParks??0,residentUniformBytes:residentDraws*74*16,residentGeometryPasses:residentOwner?.snapshot().gpuPasses??null,scratchPixels:scratch?185*300:0,painted,preparedRevision:prepared?.revision??null,closed,...(passageOwner?{passage:passageOwner.snapshot()}:{}),passageQualified:false,thresholdQualified:false,flightQualified:false})});
 }catch(e){dispose();throw e;}
}

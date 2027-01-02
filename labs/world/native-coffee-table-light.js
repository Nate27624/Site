// Original lounge table-light owner. Idle source rings/steam/halo are
// resident GPU geometry; the brief click-only constellation uses exact
// bounded original projected raster (not an idle upload or new RAF).
import {drawLoungeTableIdle,drawLoungeTableConstellation,tableLightDirtyRect} from "../../src/rooms/lounge/media.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintInBox} from "./painter-slots.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original coffee-table light: "+m);};
const KEY="effect:coffee-table";
export const TABLE_LIGHT_BOX=F([424.984375,404.984375,158,114]),TABLE_CONSTELLATION_CAP="native-original-table-constellation";
const TABLE_BOX=F([425,405,157.984375,114]),M=F([TABLE_LIGHT_BOX[2]/300,0,0,TABLE_LIGHT_BOX[3]/216,TABLE_LIGHT_BOX[0],TABLE_LIGHT_BOX[1]]);
export const TABLE_LIGHT_MAX=43;
const project=(x,y)=>[M[0]*x+M[4],M[3]*y+M[5]];
const quad=([x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>project(u,v));
const eq=(a,b)=>a?.length===b.length&&a.every((x,i)=>x===b[i]);
function colorMid(hex){const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return "rgba("+v.join(",")+",0.5)";}
const admitted=new WeakSet();
export function ownsTableConstellation(c,revision,reduced){return admitted.has(c)&&c.revision===revision&&!reduced;}
export function tableLightCommands(time,age,lifted=null,reduced=false,revision=0){
 need(Number.isFinite(time)&&time>=0&&Number.isFinite(age)&&age>=0&&[null,"left","right"].includes(lifted)&&eq(tableLightDirtyRect,[50,0,225,120])&&Number.isSafeInteger(revision)&&revision>=0,"exact authored state");
 if(reduced)return F([]);
 const commands=[];
 if(age>0&&age<3.6){const c=F({kind:TABLE_CONSTELLATION_CAP,key:"table-light-constellation",revision,state:F({time,age})});admitted.add(c);commands.push(c);}
 function shape(type,rect,color,stroke=0,gradient=null,strength=1){
  const [x,y,w,h]=rect,pad=stroke/2+1;need(w>0&&h>0&&[x,y,w,h,strength].every(Number.isFinite),"original bounds");
  need(x-stroke/2>=49.99&&x+w+stroke/2<=275.01&&y-stroke/2>=-.01&&y+h+stroke/2<=120.01,"original declared local damage");
  commands.push(F({kind:"shape",shape:type,rect:F(rect),matrix:M,quad:F(quad([x-pad,y-pad,w+2*pad,h+2*pad])),radius:0,stroke,color:gradient?null:color,alpha:strength,gradient,clip:null}));
 }
 function oval(x,y,rx,ry,fill,stroke=null,width=1){
  if(rx===0)rx=Number.EPSILON;const rect=[x-rx,y-ry,2*rx,2*ry];
  if(fill)shape("ellipse",rect,fill);if(stroke)shape("ellipse",rect,stroke,width);
 }
 function halo(x,y,r,color,strength=1){shape("radial",[x-r,y-r,2*r,2*r],null,0,F({x,y,r,stops:F([[0,color],[.5,colorMid(color)],[1,color+"00"]].map(F))}),strength);}
 drawLoungeTableIdle(null,time,age,{halo,oval},lifted);
 need(commands.length<=TABLE_LIGHT_MAX,"original table light command cap");
 return F(commands);
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function constellationBounds(age){
 need(age>0&&age<3.6,"active authored phase");
 const f=age/3.6,open=Math.min(1,age/.48,(3.6-age)/.8),centers=[];
 for(let j=0;j<9;j++){const q=j*.79+f*3.2,r=38+open*(42+10*Math.sin(j*7));centers.push([164+r*Math.cos(q),43+.32*r*Math.sin(q)-7*Math.cos(q)]);}
 const x=Math.max(0,Math.min(...centers.map(p=>p[0]))-10),y=Math.max(0,Math.min(...centers.map(p=>p[1]))-10),right=Math.min(300,Math.max(...centers.map(p=>p[0]))+10),bottom=Math.min(216,Math.max(...centers.map(p=>p[1]))+10);
 // Radius10 halo dominates every original star <=6.9 and every line
 // segment's <1px width. Convex bounding box includes all of them.
 need(x>=50&&right<=275&&bottom<=120,"original authored constellation support");
 return [TABLE_LIGHT_BOX[0]+x*M[0],TABLE_LIGHT_BOX[1]+y*M[3],(right-x)*M[0],(bottom-y)*M[3]];
}
export function createTableConstellationGpu(gl,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,scratch=null,rect=null,signature=null,prepared=null,closed=false,uploads=0,bytes=0,samples=0,maxPatchPixels=0;
 function park(){if(tex)gl.deleteTexture(tex);tex=null;if(scratch)scratch.width=scratch.height=1;scratch=null;rect=signature=prepared=null;}
 function dispose(){if(closed)return;closed=true;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
 program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"original constellation shader");
 const loc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"original constellation ABI");
 function prepare(c,projection){
  if(!c){if(tex)park();return true;}
  need(!closed&&!hidden()&&admitted.has(c),"current original constellation");
  const [sx,sy,ox,oy]=projection,cap=Math.sqrt(2100000/(1344*862))+1e-9;need(projection.length===4&&projection.every(Number.isFinite)&&sx>0&&sy>0&&sx<=cap&&sy<=cap,"projection cap");
  const [x,y,w,h]=constellationBounds(c.state.age),l=Math.floor(x*sx+ox)-2,t=Math.floor(y*sy+oy)-2,r=Math.ceil((x+w)*sx+ox)+2,b=Math.ceil((y+h)*sy+oy)+2,nw=r-l,nh=b-t;
  need(nw>0&&nh>0&&nw<=150&&nh<=70&&nw*nh<=10500,"bounded transient constellation support");
  const sig=JSON.stringify([c.state.time,c.state.age,...projection,l,t,nw,nh]);
  if(sig!==signature){
   if(!tex){tex=gl.createTexture();need(tex,"original constellation texture");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);scratch=new OffscreenCanvas(nw,nh);}
   if(scratch.width!==nw||scratch.height!==nh){scratch.width=nw;scratch.height=nh;}
   const g=scratch.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g,"original constellation scratch");g.resetTransform();g.clearRect(0,0,nw,nh);g.setTransform(sx,0,0,sy,ox-l,oy-t);
   paintInBox(g,TABLE_LIGHT_BOX,300,216,()=>{
    g.globalAlpha=1;g.lineCap=g.lineJoin="round";
    const star=(x,y,r,c)=>{g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();};
    drawLoungeTableConstellation(g,c.state.time,c.state.age,{...worldPaintHelpers(g),star,halo:(...args)=>paintRadialHalo(g,...args),cyan:"#a5fbff",gold:"#ffe58a"});
   });
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
   try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);
    if(!rect||rect[2]!==nw||rect[3]!==nh)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,scratch);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,scratch);
   }finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"bounded constellation transfer");uploads++;bytes+=nw*nh*4;maxPatchPixels=Math.max(maxPatchPixels,nw*nh);rect=[l,t,nw,nh];signature=sig;
  }
  prepared=c;return true;
 }
 function sample(c,w,h){need(!closed&&!hidden()&&rect&&prepared===c,"exact current constellation");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"original constellation sample");samples++;}
 return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,bytes,samples,maxPatchPixels,allocatedPixels:rect?rect[2]*rect[3]:0,active:!!rect,preparedRevision:prepared?.revision??null,closed})});
 }catch(e){dispose();throw e;}
}
const inside=(p,[x,y,w,h])=>p?.length===2&&p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h;
export function extendNativeCoffeeTableLightAssembly(base,map){
 need(base.fixture&&base.typedLoungeGestures&&eq(map.boxes["coffee-table"],TABLE_BOX)&&base.effects["coffee-table"]?.owner==="player-room"&&base.routes.mugs?.owner==="player-room","exact combined source and painter");
 const prior=base.owners["player-room"],owner=F({create(setup){
  const old=prior.create(setup);let lastT=null,t=0,at=-100,serial=0,captured=null,capturedRevision=-1,paints=0;
  function advance(ctx,first=false){
   const c=ctx.clock;need(c.visible&&Number.isFinite(c.t)&&(lastT===null||c.t>=lastT),"shared visible source clock");
   if(lastT===null)t=c.reduced?0:c.t;else if(!c.reduced)t+=c.t-lastT;
   lastT=c.t;return first?old.initialize(ctx):old.advance(ctx);
  }
  function hit(route,p,ctx){
   const existing=old.hit(route,p,ctx);if(existing)return existing;
   // The original hosted table-light accepts its parent rectangle, but not
   // at the expense of the existing player mug or seating actions.
   if(route==="mugs"&&!ctx.clock.reduced&&inside(p?.point,TABLE_LIGHT_BOX)&&!old.hit("lounge-seats",p,ctx)&&!old.hit("cat",p,ctx))return "table-light";
   return null;
  }
  function activate(route,target,p,ctx){
   if(target!=="table-light")return old.activate(route,target,p,ctx);
   if(hit(route,p,ctx)!==target)return false;
   const c=ctx.clock;at=t+(lastT===null?0:Math.max(0,c.t-lastT));serial++;return true;
  }
  function snapshot(ctx){
   const f=old.snapshot(ctx),c=ctx.clock,s=f.state,slots=f.slots,row=slots[KEY];
   need(s?.revision===c.revision&&row?.commands?.length>0&&lastT===c.t,"same shared final frame");
   const lifted=s.sipPose?.holding?s.sipPose.name:null,age=Math.max(0,t-at),sig=JSON.stringify([c.reduced,c.reduced?0:t,c.reduced?0:age,lifted]);
   if(capturedRevision!==c.revision||captured?.sig!==sig){
    const light=c.reduced?F([]):tableLightCommands(t,age,lifted,false,c.revision);
    captured=F({sig,light});capturedRevision=c.revision;if(light.length)paints++;
   }
   const i=row.commands.findIndex(x=>["coffee-table","table-clean-left","table-clean-right"].includes(x.key));
   need(i>=0&&row.commands.filter(x=>["coffee-table","table-clean-left","table-clean-right"].includes(x.key)).length===1,"original table body/sip order");
   // Painter slot is table before the consolidated plate, same original
   // immediate hosted light and before lifted arm/cup/glove.
   const next=F([...row.commands.slice(0,i+1),...captured.light,...row.commands.slice(i+1)]);
   return F({...f,slots:F({...slots,[KEY]:F({commands:next})}),state:F({...s,tableLight:F({time:t,age,lifted,serial,paints,sourceCommands:captured.light.length,reduced:c.reduced})})});
  }
  return F({...old,initialize:ctx=>advance(ctx,true),advance:ctx=>advance(ctx),hit,activate,snapshot,wantsFrame:f=>!f.reduced||old.wantsFrame(f)});
 }});
 const e=base.effects["coffee-table"],effects=F({...base.effects,"coffee-table":F({...e,requires:F([...new Set([...e.requires,"shape",TABLE_CONSTELLATION_CAP])]),maxCommands:e.maxCommands+TABLE_LIGHT_MAX})});
 return F({...base,capabilities:F([...new Set([...base.capabilities,TABLE_CONSTELLATION_CAP])]),owners:F({...base.owners,"player-room":owner}),effects,maxCommands:base.maxCommands+TABLE_LIGHT_MAX});
}

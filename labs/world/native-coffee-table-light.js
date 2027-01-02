// Original lounge table-light owner, one shared player clock, no Canvas
// raster/upload or new animation scheduler. Capture-only lowering of running
// constellation and idle steam/rings, exact original lifted-cup suppression.
import {drawLoungeTableLight,tableLightDirtyRect} from "../../src/rooms/lounge/media.js";
import {nativeStrokeUnionCommand} from "./gpu-scoped-command-pass.js";
import {packCompoundClip} from "./gpu-native-stencil-scopes.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original coffee-table light: "+m);};
const KEY="effect:coffee-table",STENCIL="native-ordered-compound-stencil",STROKE="native-round-segment-stroke-union";
export const TABLE_LIGHT_BOX=F([424.984375,404.984375,158,114]);
const TABLE_BOX=F([425,405,157.984375,114]),M=F([TABLE_LIGHT_BOX[2]/300,0,0,TABLE_LIGHT_BOX[3]/216,TABLE_LIGHT_BOX[0],TABLE_LIGHT_BOX[1]]);
export const TABLE_LIGHT_MAX=88;
const project=(x,y)=>[M[0]*x+M[4],M[3]*y+M[5]];
const quad=([x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>project(u,v));
const eq=(a,b)=>a?.length===b.length&&a.every((x,i)=>x===b[i]);
function colorMid(hex){const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return "rgba("+v.join(",")+",0.5)";}
export function tableLightCommands(time,age,lifted=null,reduced=false){
 need(Number.isFinite(time)&&time>=0&&Number.isFinite(age)&&age>=0&&[null,"left","right"].includes(lifted)&&eq(tableLightDirtyRect,[50,0,225,120]),"exact authored state");
 if(reduced)return F([]);
 let alpha=1;const stack=[],commands=[];
 const g={save(){stack.push(alpha);},restore(){need(stack.length,"unbalanced original source");alpha=stack.pop();},get globalAlpha(){return alpha;},set globalAlpha(v){need(Number.isFinite(v)&&v>=0&&v<=1,"original alpha");alpha=v;}};
 function shape(type,rect,color,stroke=0,gradient=null,strength=1){
  const [x,y,w,h]=rect,pad=stroke/2+1;need(w>0&&h>0&&[x,y,w,h,strength].every(Number.isFinite),"original bounds");
  // All actual authored draw support lies within the existing canvas and its
  // exact dirty rectangle, except the zero-alpha gradient padding.
  need(x-stroke/2>=49.99&&x+w+stroke/2<=275.01&&y-stroke/2>=-12.01&&y+h+stroke/2<=120.01,"original declared local damage");
  commands.push(F({kind:"shape",shape:type,rect:F(rect),matrix:M,quad:F(quad([x-pad,y-pad,w+2*pad,h+2*pad])),radius:0,stroke,color:gradient?null:color,alpha:alpha*strength,gradient,clip:null}));
 }
 function oval(x,y,rx,ry,fill,stroke=null,width=1){
  if(rx===0)rx=Number.EPSILON;const rect=[x-rx,y-ry,2*rx,2*ry];
  if(fill)shape("ellipse",rect,fill);if(stroke)shape("ellipse",rect,stroke,width);
 }
 function halo(x,y,r,color,strength=1){shape("radial",[x-r,y-r,2*r,2*r],null,0,F({x,y,r,stops:F([[0,color],[.5,colorMid(color)],[1,color+"00"]].map(F))}),strength);}
 function path(stroke,width,...pts){need(pts.length===4,"original constellation line");commands.push(F(nativeStrokeUnionCommand({kind:"native-stroke-group",matrix:M,segments:[pts],style:{alpha,stroke,width,lineJoin:"round",lineCap:"round",union:"one-native-path"}})));}
 function star(x,y,r,color){
  const local=Array.from({length:8},(_,j)=>{const d=j%2?r*.23:r;return [x+d*Math.cos(j*Math.PI/4),y+d*Math.sin(j*Math.PI/4)*1.38];});
  const rect=[x-r,y-r*1.38,2*r,r*2.76],p=project(rect[0],rect[1]),scope={rect:[...p,rect[2]*M[0],rect[3]*M[3]],paths:[{op:"intersect",rule:"nonzero",loops:[local.map(q=>project(...q))]}]};
  packCompoundClip(scope);commands.push(F({kind:"clip-push",scope:F(scope)}));shape("rect",rect,color);commands.push(F({kind:"clip-pop"}));
 }
 if(age<3.6)commands.push(F({kind:"clip-push",scope:F({rect:TABLE_LIGHT_BOX})}));
 drawLoungeTableLight(g,time,age,{cyan:"#a5fbff",gold:"#ffe58a",path,halo,star,oval},lifted);
 if(age<3.6)commands.push(F({kind:"clip-pop"}));
 need(!stack.length&&commands.length<=TABLE_LIGHT_MAX,"original table light command cap");
 return F(commands);
}
const inside=(p,[x,y,w,h])=>p?.length===2&&p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h;
export function extendNativeCoffeeTableLightAssembly(base,map){
 need(base.fixture&&base.typedLoungeGestures&&eq(map.boxes["coffee-table"],TABLE_BOX)&&base.effects["coffee-table"]?.owner==="player-room"&&base.routes.mugs?.owner==="player-room"&&base.capabilities.includes(STENCIL)&&base.capabilities.includes(STROKE),"exact combined source and painter");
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
    const light=c.reduced?F([]):tableLightCommands(t,age,lifted,false);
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
 const e=base.effects["coffee-table"],effects=F({...base.effects,"coffee-table":F({...e,requires:F([...new Set([...e.requires,"shape",STENCIL,STROKE])]),maxCommands:e.maxCommands+TABLE_LIGHT_MAX})});
 return F({...base,owners:F({...base.owners,"player-room":owner}),effects,maxCommands:base.maxCommands+TABLE_LIGHT_MAX});
}

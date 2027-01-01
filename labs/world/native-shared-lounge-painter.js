// Paint-only original lounge provider. One shared player-room snapshot,
// no createLoungeCat, createDeskMotion, mug FSM, clock, RAF, Canvas or upload.
import {spriteTokens,createSpriteRecorder} from "./gpu-command-stream.js";
import {drawHeading,drawHeadingFrame} from "./player-atlas.js";
import {paintCushionContact} from "./lounge-seats.js";
import {paintPetArm,paintPetGlove} from "./lounge-cat.js";
import {paintMugProps} from "./mugs.js";
import {drawCatSleepMarks,sleepBreath} from "../../src/rooms/lounge/cat-sleep.js";
import {createNativeVectorRecorder,createNativePath,nativeVectorRequirements} from "./native-vector-recorder.js";
import {colorPremultiplied} from "./gpu-native-shapes.js";
import {packStrokeUnion,packCompoundClip} from "./gpu-native-stencil-scopes.js";
const check=(v,m)=>{if(!v)throw Error(m);};
const sizes={beanbag:[81,59],cat:[58,30],"coffee-table":[300,216],"table-clean-left":[300,216],"table-clean-right":[300,216],"cup-left":[59,51],"cup-right":[40,39],playerCompact:[1536,715]};
export const SHARED_LOUNGE_PAINT_KEYS=Object.freeze(["effect:beanbag","effect:cat","effect:cat-dreams","effect:coffee-table"]);
export const SHARED_LOUNGE_TEXTURES=Object.freeze(Object.fromEntries(Object.entries(sizes).map(([k,v])=>[k,Object.freeze(v)])));
const inactive=reason=>({commands:[],inactive:reason});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inBox=(g,[x,y,w,h],a,b,fn)=>{g.save();g.translate(x,y);g.scale(w/a,h/b);fn();g.restore();};
const sourcePathCaps=Object.freeze(["native-svg-path-fill","native-svg-path-stroke","native-dynamic-path-stroke"]);
// Exact source polygon stroke (cat Z glyphs), remove only orthonormal local
// rotation before applying authored axis-aligned parent scale. Never flatten
// a quadratic/cubic path. Native stencil edge AA remains unqualified.
export function exactRoundLineStroke(c,box,sourceSize){
 if(c.kind!=="native-vector-path"||c.svg||c.paint!=="stroke"||c.gradient||c.lineCap!=="round"||c.lineJoin!=="round"||!c.ops?.length||c.ops.some(o=>!["moveTo","lineTo"].includes(o.kind)))return null;
 const [l,t,w,h]=box,[sx,sy]=[w/sourceSize[0],h/sourceSize[1]],m=c.matrix,
  a=m[0]/sx,b=m[1]/sy,d=m[2]/sx,e=m[3]/sy,tx=(m[4]-l)/sx,ty=(m[5]-t)/sy;
 const u=Math.hypot(a,b),v=Math.hypot(d,e);
 if(u<=0||Math.abs(u-v)>1e-9||Math.abs(a*d+b*e)>1e-9)return null;
 const project=([x,y])=>[a*x+d*y+tx,b*x+e*y+ty],segments=[];let p=null;
 for(const o of c.ops){const q=project(o.args);if(o.kind==="moveTo")p=q;else{check(p,"Invalid authored Z stroke");segments.push([...p,...q]);p=q;}}
 if(!segments.length)return null;
 const width=c.lineWidth*u;packStrokeUnion(segments,width);
 return {kind:"native-stroke-union",segments,width,premul:colorPremultiplied(c.color,c.alpha),sourceToWorld:[sx,sy,l,t]};
}
export function createNativeSharedLoungePainter({map,textureSizes,capabilities,wiiProps=null,compileSourceVectors=null}){
 const caps=new Set(capabilities);
 check(map?.cat&&map?.mugs&&map?.loungeSeats&&map?.playerCompact,"Wrong frozen c75 lounge map");
 for(const [k,v] of Object.entries(sizes))check(same(textureSizes[k],v),"Missing exact lounge paint texture "+k);
 const tokens=spriteTokens(sizes),headings={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries.headings},
  seated={atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries.seated};
 function rec(fn){const g=createSpriteRecorder(tokens);fn(g);return g.finish();}
 function vec(fn){const g=createNativeVectorRecorder();g.lineCap="butt";g.lineJoin="miter";fn(g);return g.finish();}
 function spritePass(name,commands,requires=["sprite"]){return {name,kind:"native",commands,requires:commands.length?requires:[]};}
 function vectorPass(name,source,box=null,sourceSize=null){
  const commands=[],needs=new Set(),held=[];
  for(const c of source){
   if(c.alpha===0)continue; // literal original zero-opacity operation
   const line=box&&exactRoundLineStroke(c,box,sourceSize);
   if(line){commands.push(line);needs.add("native-round-segment-stroke-union");continue;}
   const r=nativeVectorRequirements([c]);
   // Exact immutable source descriptor retained. A future engine vector
   // backend must prove every named capability; no silently simplified path.
   if(compileSourceVectors&&r.every(x=>caps.has(x))){
    const native=compileSourceVectors(c);
    check(Array.isArray(native)&&native.length>0,"Missing actual source vector compiler output");
    commands.push(...native);for(const k of r)needs.add(k);
   }else{held.push(...r);}
  }
  return {name,kind:"vector",source,commands,requires:[...needs],held:[...new Set(held)]};
 }
 function rider(f,p,{sip=false}={}){
  return rec(g=>{
   if(sip){if(p.contact>.65)drawHeadingFrame(g,headings,p.point,p.heading,true);else drawHeading(g,headings,p.point,p.heading,f.t,!f.reduced);return;}
   g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);drawHeading(g,p.seated||p.wii?seated:headings,p.point,p.heading,f.t,!f.reduced);
  });
 }
 function propsPass(f,p){
  const visible=p?.wii&&(p.wii.phase==="approach"||p.wii.phase==="insert"||p.seated);
  if(!visible)return spritePass("wii-props",[]);
  if(!wiiProps)return {name:"wii-props",kind:"external",commands:[],requires:[],held:["original Wii prop provider"]};
  const q=wiiProps(p,f.t,f.reduced,f);
  check(q&&Array.isArray(q.commands),"Invalid original Wii prop provider");
  return {name:"wii-props",kind:"external",source:q.source??null,commands:q.complete===true?q.commands:[],requires:q.requires??[],held:q.complete===true?[]:q.held??["original Wii prop backend"]};
 }
 function catSprite(f){
  const box=map.boxes.cat,[x,y,w,h]=box,breath=f.reduced?0:sleepBreath(f.t),purr=f.petPose?.kind==="petting"&&!f.reduced?.012*(1+Math.sin(f.t*7)):0;
  return rec(g=>inBox(g,box,58,30,()=>{g.translate(29,25.8);g.scale(1+.008*breath,1+.034*breath+purr);g.translate(-29,-25.8);g.drawImage(tokens.cat,0,0,58,30);})).map(c=>({...c,parentLocal:c.quad.map((v,i)=>i%2?(v-y)/h:(v-x)/w)}));
 }
 function describe(f,key){
  check(f&&Object.isFrozen(f)&&Number.isFinite(f.t),"Immutable shared player paint snapshot required");
  const p=f.petPose,sip=f.sipPose,passes=[];
  const add=(n,c,r)=>passes.push(spritePass(n,c,r));
  const vector=(n,fn,box=null,sourceSize=null)=>passes.push(vectorPass(n,vec(fn),box,sourceSize));
  const body=(q,sip=false)=>add("avatar",rider(f,q,{sip}));
  if(key==="effect:beanbag"){
   const [x,y,w,h]=map.boxes.beanbag;
   add("beanbag",rec(g=>{g.translate(x+w*.54,y+h*.86);g.scale(...f.bagScale);g.translate(-x-w*.54,-y-h*.86);g.drawImage(tokens.beanbag,x,y,w,h);}));
   if(f.bagLayer&&!f.menuOpen){check(!f.deskPose&&!sip&&p,"Conflicting original beanbag rider");body(p);passes.push(propsPass(f,p));}
  }else if(key==="effect:coffee-table"){
   // Original source draw sip rider BEFORE table so foreground properly
   // occludes the player, then cup/arm/glove after the table in source order.
   if(sip&&!f.menuOpen)body(sip,true);
   add("coffee-table",rec(g=>g.drawImage(tokens[sip?.holding?"table-clean-"+sip.name:"coffee-table"],...map.boxes["coffee-table"])));
   if(sip&&!f.menuOpen&&sip.reach){
    vector("sip-arm",g=>paintMugProps(g,sip,tokens,{Path:createNativePath,part:"arm"}));
    add("sip-cup",rec(g=>paintMugProps(g,sip,tokens,{part:"cup"})));
    vector("sip-glove",g=>paintMugProps(g,sip,tokens,{Path:createNativePath,part:"glove"}));
   }
  }else if(key==="effect:cat"){
   add("cushion-contact",rec(g=>paintCushionContact(g,p,f.reduced)),["shape"]);
   const right=f.catLayer&&p.side==="right"&&!f.menuOpen,left=f.catLayer&&!right&&!f.menuOpen;
   if(right||left)check(!f.deskPose&&!sip,"Conflicting original sofa rider");
   if(right){body(p);vector("pet-arm",g=>paintPetArm(g,f.hand));}
   add("cat",catSprite(f),["sprite","sprite-parent-clip"]);
   if(left){body(p);vector("pet-arm",g=>paintPetArm(g,f.hand));}
   if(right||left)vector("pet-glove-heart",g=>paintPetGlove(g,f.hand,{Path:createNativePath}));
  }else if(key==="effect:cat-dreams"){
   const box=map.boxes["cat-dreams"];
   // Parent clip is literal original paintInBox support.
   const scope={rect:[...box]};packCompoundClip(scope);
   add("sleep-clip-push",[{kind:"clip-push",scope}],["native-ordered-compound-stencil"]);
   vector("sleep-marks",g=>inBox(g,box,48,55,()=>drawCatSleepMarks(g,f.t,{still:f.reduced,petting:p?.kind==="petting"})),box,[48,55]);
   add("sleep-clip-pop",[{kind:"clip-pop"}],["native-ordered-compound-stencil"]);
  }else if(key===("hook:avatar/"+f.band)&&p?.wii&&!f.menuOpen&&!f.bagLayer&&!f.sipPose&&!f.deskPose){
   body(p);passes.push(propsPass(f,p));
  }else if(["hook:avatar-locator/tree","hook:avatar-locator/sofa","hook:avatar-locator/table"].includes(key)){
   // Original fallback is only ordinary avatar, matching band, and only
   // if actual depth mask didn't render. Without exact projected mask
   // witness, never claim a translucent player absent or invent locator.
   if(!f.ordinary||f.menuOpen||key!==("hook:avatar-locator/"+f.band))return {key,passes:[],requires:[],held:[],complete:true,commands:[],inactive:"original locator not applicable"};
   return {key,passes:[],requires:[],held:["actual projected original locator mask witness"],complete:false,commands:[]};
  }else return null;
  const required=[...new Set(passes.flatMap(v=>v.requires??[]))],held=[...new Set([...passes.flatMap(v=>v.held??[]),...required.filter(x=>!caps.has(x))])];
  const complete=held.length===0,commands=complete?passes.flatMap(v=>v.commands):[];
  check(!complete||commands.length>0,"Original lounge effect cannot silently omit");
  return {key,passes,requires:required,held,complete,commands};
 }
 function paint(f,heldKeys){
  const out={};for(const key of heldKeys){const d=describe(f,key);if(d?.complete)out[key]=d.commands.length?{commands:d.commands}:inactive(d.inactive);}
  return out;
 }
 return Object.freeze({describe,paint,sourcePathCaps});
}

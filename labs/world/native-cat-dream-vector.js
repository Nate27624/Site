// Restore the authored cat sleep marks without CPU textures, independent
// clocks or raster uploads. Existing native stroke unions preserve rounded
// line joins and the original two-pass Z contrast.
import {sleepMarkPose} from "../../src/rooms/lounge/cat-sleep.js";
import {colorPremultiplied} from "./gpu-native-shapes.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {PROVIDER_ASSETS} from "./native-asset-contract.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Cat dream vector: "+m);};
const ID="cat-dreams",KEY="effect:"+ID,BOX=F([461,338,48,55]),CAP="native-round-segment-stroke-union",MAX=8;
const eq=(a,b)=>a?.length===b.length&&a.every((x,i)=>x===b[i]);
const segs=points=>F(points.slice(0,-1).map((p,i)=>F([...p,...points[i+1]])));
function stroke(segments,width,color,alpha,sourceToWorld){
 return F({kind:"native-stroke-union",segments,width,premul:F(colorPremultiplied(color,alpha)),sourceToWorld:F(sourceToWorld)});
}
function glyph(out,pose,strength){
 if(!pose||pose.alpha<=0)return;
 const {x,y,size,alpha,angle}=pose,c=Math.cos(angle),s=Math.sin(angle);
 const points=[[-size*.42,-size*.36],[size*.40,-size*.36],[-size*.36,size*.37],[size*.44,size*.37]].map(([a,b])=>[x+a*c-b*s,y+a*s+b*c]);
 const segments=segs(points),m=[1,1,BOX[0],BOX[1]],a=alpha*strength;
 out.push(stroke(segments,1.85,"#493951",a,m),stroke(segments,1.05,"#fff0d4",a,m));
}
function quadratic(a,b,c){
 const points=Array.from({length:9},(_,i)=>{const t=i/8,u=1-t;return [u*u*a[0]+2*u*t*b[0]+t*t*c[0],u*u*a[1]+2*u*t*b[1]+t*t*c[1]];});
 return segs(points);
}
const breath1=quadratic([-1,-2],[2,-4],[4,-1.8]),breath2=quadratic([0,.4],[3,-.4],[5,.8]);
export function catDreamVectorCommands(time,{still=false,petting=false}={}){
 need(Number.isFinite(time)&&time>=0&&typeof still==="boolean"&&typeof petting==="boolean","shared source clock");
 const out=[],strength=petting?.4:.91;
 if(still)glyph(out,{x:17,y:23,size:7,alpha:.72,angle:-.08},strength);
 else{
  const p=((time%3.6)+3.6)%3.6/.95;
  if(p<1){
   const a=Math.sin(Math.PI*p)*strength*.58,m=[1+p*.6,1+p*.4,BOX[0]+19+7*p,BOX[1]+49-3*p];
   if(a>0)out.push(stroke(breath1,.65,"#e9e3ce",a,m),stroke(breath2,.65,"#e9e3ce",a,m));
  }
  for(let i=0;i<3;i++)glyph(out,sleepMarkPose(time,i),strength);
 }
 need(out.length<=MAX,"bounded original stroke count");return F(out);
}
function binding(){return F({owner:ID,requires:F([CAP]),maxCommands:MAX,assetKeys:PROVIDER_ASSETS[ID]});}
export function extendNativeCatDreamVectorAssembly(base,map){
 need(base.fixture&&base.pointerOwner==="player-room"&&base.typedLoungeGestures&&base.capabilities.includes(CAP)&&base.fixture.excludedSlotKeys.includes(KEY)&&!base.effects[ID]&&eq(map.boxes[ID],BOX),"exact original shared cat owner and painter support required");
 need(PROVIDER_ASSETS[ID].every(k=>base.fixture.inputKeys.includes(k)),"Original lounge asset inventory already present");
 const selected=new Set([...base.fixture.slotKeys,KEY]),full=createNativeScenePlan(map),keys=full.filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(KEY);
 need(keys[i-1]==="effect:cat","sleep marks must follow cat painter");
 let playerState=null;
 const prior=base.owners["player-room"];
 const player=F({create(setup){
  playerState=null;const original=prior.create(setup);
  return F({...original,snapshot(ctx){
   const snap=original.snapshot(ctx);
   need(snap.state?.revision===ctx.clock.revision&&snap.state?.t===ctx.clock.t&&snap.state?.reduced===ctx.clock.reduced,"current original player pose");
   playerState=F({revision:ctx.clock.revision,time:ctx.clock.t,still:ctx.clock.reduced,petting:snap.state.petPose?.kind==="petting"});
   return snap;
  }});
 }});
 const dream=F({create(setup){
  need(eq(setup.slotKeys[ID],[KEY]),"exact dream painter slot");
  let clock=null;
  function advance(ctx){need(ctx.clock.visible&&(!clock||ctx.clock.revision>clock.revision),"shared visible source revision");clock=ctx.clock;}
  function snapshot(ctx){
   need(clock?.revision===ctx.clock.revision&&playerState?.revision===clock.revision,"dream pose must follow same final player snapshot");
   const commands=catDreamVectorCommands(playerState.time,playerState);
   return F({slots:F({[KEY]:F(commands.length?{commands}:{commands,inactive:"original breath/Z phase empty"})}),state:playerState});
  }
  return F({initialize:advance,advance,snapshot,wantsFrame:f=>!f?.reduced});
 }});
 const fixture=F({...base.fixture,id:base.fixture.id+"-cat-dream-vector",effects:F([...base.fixture.effects,ID]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==KEY))});
 return F({...base,fixture,effects:F({...base.effects,[ID]:binding()}),owners:F({...base.owners,"player-room":player,[ID]:dream}),maxCommands:base.maxCommands+MAX});
}

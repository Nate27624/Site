// Exact c75 original continuous turtle source. One shared pond clock and
// canonical table-band painter; no animation atlas, approximation or RAF.
import {drawPondTurtle} from "../../src/rooms/pond/turtle.js";
import {paintInBox} from "./painter-slots.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {isVerifiedTurtleConsumer} from "./native-asset-registry.js";
import {planProjectedTarget} from "./native-projected-actor-owner.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD turtle source: "+m);},ports=new WeakSet(),witnesses=new WeakMap();
export const TURTLE_BOX=F([109,483,39.984375,29]),TURTLE_HIT=F([111,487,34.984375,23.984375]),TURTLE_CAP="native-owned-turtle-projected-raster";
export const TURTLE_PINS=F({turtleBank:"d3aee74bbbee4dbf7e4f10c4754163e6ab3f302751dd144972ac18e03ff91560",turtlePosed:"c168780782fa3e4f4d277921f18a7c8a151708eb505a21737f777d78b1c6eb10"});
export const TURTLE_PAD=F([1430,2503,68,52]),TURTLE_SLOT=F({page:1,x:1432,y:2505,width:64,height:48}),TURTLE_MAX_PIXELS=3072;
export const isOwnedTurtleRasterPort=p=>ports.has(p);
export function isCurrentTurtleEffect(c,revision){const r=witnesses.get(c);return !!r&&r()&&c.revision===revision;}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function createTurtleRasterSource(map,{hidden=()=>document.hidden}={}){
 need(eq(map.boxes.turtle,TURTLE_BOX)&&eq(map.boxes["turtle-hit"],TURTLE_HIT)&&map.painterBands.table.some(x=>x.effect==="turtle"),"canonical map");
 let lease=null,lastGeneration=0,latest=null,disposed=false;
 function gate(){need(!disposed&&!hidden()&&lease&&lease.live(),"hidden or retired turtle source");}
 function bind(l){need(!disposed&&!hidden()&&!lease&&isVerifiedTurtleConsumer(l)&&l.live()&&l.generation>lastGeneration,"fresh endpoint source lease");lease=l;lastGeneration=l.generation;l.subscribe(()=>{if(lease===l)lease=null;});}
 function advance(clock,state){gate();need(!latest||clock.revision>latest.revision,"shared original fixed revision");
  need(Number.isFinite(state.pose)&&state.pose>=0&&state.pose<=1&&[0,1].includes(state.target)&&typeof state.active==="boolean","exact continuous state");
  const c=F({kind:"native-owned-turtle-raster",key:"turtle-raster",painterBand:"table",revision:clock.revision,state:F({...state,t:clock.t,reduced:clock.reduced})});
  latest=c;witnesses.set(c,()=>!disposed&&!hidden()&&lease?.live()&&latest===c);return c;
 }
 function owns(c){return c===latest&&isCurrentTurtleEffect(c,c?.revision);}
 function plan(c,projection){gate();need(owns(c),"foreign or stale descriptor");const [l,t,w,h]=TURTLE_BOX;return planProjectedTarget([l,t,l+w,t+h],projection,{maxWorldWidth:w,maxWorldHeight:h,maxDim:64,maxTargetPixels:TURTLE_MAX_PIXELS});}
 function paint(g,c){gate();need(owns(c),"stale painter");
  if(!c.state.active){lease.paint(g,c.state.target,TURTLE_BOX);return;}
  paintInBox(g,TURTLE_BOX,40,29,()=>{g.lineCap=g.lineJoin="round";drawPondTurtle(g,c.state.pose,worldPaintHelpers(g));});
 }
 function dispose(){disposed=true;lease=null;latest=null;}
 const port=F({owns,plan,paint});ports.add(port);return F({bind,advance,port,dispose,evidence:()=>({generation:lease?.generation??null,state:latest?.state??null,revision:latest?.revision??null})});
}

import {paintStarBeam,STAR_BEAM_BOX} from "../../src/rooms/observatory/star-beam-motion.js";
import {createBeamRasterGpu} from "./native-beam-raster-gpu.js";
import {createNativeScenePlan} from "./native-scene-order.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Beam: "+m);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const BEAM_ID="star-beam",BEAM_SLOT="effect:"+BEAM_ID,BEAM_CAP="native-original-star-beam";
export const BEAM_BOX=STAR_BEAM_BOX,BEAM_SIZE=F([84,137]);
export const BEAM_PARENT="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7",BEAM_CLEAN="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed",BEAM_BYTES=164296,BEAM_DEST="test/beam-variant/house-3.webp";
const admitted=new WeakMap();
export function ownsStarBeam(c,rev,time,reduced){return admitted.has(c)&&c.revision===rev&&c.state.time===time&&c.state.reduced===reduced&&Object.isFrozen(c.state);}
export function makeStarBeamMap(rack){
 need(rack.serverRackMotion&&!rack.starBeamMotion&&!rack.boxes[BEAM_ID]&&same(rack.captureMembers.find(x=>x.id==="layered-star-beam"),{id:"layered-star-beam",z:390,order:83,originalBand:"house",capture:"house-3"}),"exact registration");
 const map=structuredClone(rack),slots=map.painterBands.house,i=slots.findIndex(x=>x.plate==="house-3");need(i>0&&slots[i-1]?.effect==="orrery","source ordering");
 map.starBeamMotion={native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",box:[...BEAM_BOX],size:[...BEAM_SIZE],cleanPlateSha256:BEAM_CLEAN,parentPlateSha256:BEAM_PARENT,cleanPlateRect:[873,168,956,368],nativeCaptureRun:53244415344};map.boxes[BEAM_ID]=[...BEAM_BOX];slots.splice(i,0,{effect:BEAM_ID});
 map.effectSources.push({id:"layered-star-beam",band:"house",z:390,order:83,box:[...BEAM_BOX],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:BEAM_ID});return map;
}
export function createStarBeamPainter({makeCanvas=(w,h)=>new OffscreenCanvas(w,h)}={}){
 const canvas=makeCanvas(...BEAM_SIZE),g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});need(g,"source context");let signature=null,mask=null,paints=0,closed=false;
 function paint(t,age){need(!closed&&Number.isFinite(t)&&Number.isFinite(age),"original phase");const s=JSON.stringify([t,age]);if(s===signature)return false;g.resetTransform();g.clearRect(0,0,...BEAM_SIZE);g.save();g.lineJoin=g.lineCap="round";try{paintStarBeam(g,t,age);}finally{g.restore();}signature=s;mask=null;paints++;return true;}
 function hit(p){const [x,y,w,h]=BEAM_BOX,u=(p[0]-x)/w,v=(p[1]-y)/h;if(u<0||u>1||v<0||v>1||signature===null)return false;mask??=g.getImageData(0,0,...BEAM_SIZE).data;const i=Math.floor(u*84),j=Math.floor(v*137);for(let y=Math.max(0,j-3);y<Math.min(137,j+4);y++)for(let x=Math.max(0,i-3);x<Math.min(84,i+4);x++)if(mask[(y*84+x)*4+3]>20)return true;return false;}
 return F({canvas,paint,hit,signature:()=>signature,paints:()=>paints,dispose(){closed=true;canvas.width=canvas.height=1;mask=null;}});
}
export function extendNativeStarBeamAssembly(base,map){
 need(/-rack-variant(?:-study-books-workshop-display-scope-variant)?$/.test(base.fixture?.id??"")&&map.starBeamMotion?.cleanPlateSha256===BEAM_CLEAN&&!base.effects[BEAM_ID],"exact source extension");
 const selected=new Set([...base.fixture.slotKeys,BEAM_SLOT]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(BEAM_SLOT);need(keys[i-1]==="effect:orrery"&&keys[i+1]==="plate:house-3","source ordering");
 const owner=F({create({slotKeys}){need(same(slotKeys[BEAM_ID],[BEAM_SLOT]),"one source slot");const painter=createStarBeamPainter();let clock=null,t=0,at=-100,serial=0,reduced=false,closed=false,pose=null,next=null;
 function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
 function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared clock");t=nextTime(c);clock=c;reduced=c.reduced;}
 function hit(route,p){return !closed&&route===BEAM_ID&&p?.point&&painter.hit(p.point)?BEAM_ID:null;}
 function activate(route,id,p,ctx){if(ctx.clock.reduced||id!==BEAM_ID||hit(route,p)!==id)return false;at=nextTime(ctx.clock);serial++;next=null;return true;}
 function snapshot(ctx){need(clock?.revision===ctx.clock.revision,"source frame");const age=t-at,stamp=ctx.paintMs;if(!pose||!reduced&&(age<2.6||next===null||Number.isFinite(stamp)&&stamp+.4>=next)){pose=F({t,age});next=Number.isFinite(stamp)?stamp+4000/60:null;painter.paint(pose.t,pose.age);}
  const state=F({time:clock.t,reduced:clock.reduced,pose,age,serial,paintCount:painter.paints(),signature:painter.signature()});
  const c=F({kind:BEAM_CAP,key:BEAM_ID,revision:clock.revision,state});admitted.set(c,F({canvas:painter.canvas,signature:painter.signature()}));return F({slots:F({[BEAM_SLOT]:F({commands:F([c])})}),state});}
 return F({initialize:advance,advance,snapshot,hit,activate,wantsFrame:()=>!reduced,parkTransientEffects(){next=null;},dispose(){closed=true;painter.dispose();}});
 }});
 const routes=[...base.fixture.routes];routes.splice(routes.indexOf("scope"),0,BEAM_ID);
 const fixture=F({...base.fixture,id:base.fixture.id+"-star-beam",effects:F([...base.fixture.effects,BEAM_ID]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==BEAM_SLOT))});
 return F({...base,fixture,effects:F({...base.effects,[BEAM_ID]:F({owner:BEAM_ID,requires:F([BEAM_CAP]),maxCommands:1,assetKeys:F(["worldMap"])})}),routes:F({...base.routes,[BEAM_ID]:F({owner:BEAM_ID,assetKeys:F(["worldMap"])})}),owners:F({...base.owners,[BEAM_ID]:owner}),capabilities:F([...base.capabilities,BEAM_CAP]),maxCommands:base.maxCommands+1});
}
export const createStarBeamGpu=(gl,options={})=>createBeamRasterGpu(gl,{...options,box:BEAM_BOX,size:BEAM_SIZE,admitted});

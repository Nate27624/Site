// Source-native lounge slice. Shared c75 controllers; no independent clock,
// mutable raster or texture upload. Unsupported art is an explicit hard gate.
import {createLoungeCat,petGeometry} from './lounge-cat.js';
import {mugs,mugPose} from './mug-motion.js';
import {spriteHit} from './sprite-hit.js';
import {drawHeading,drawHeadingFrame} from './player-atlas.js';
import {paintCushionContact} from './lounge-seats.js';
import {beanbagSeat,cushionAt} from '../../src/player/interactions/seats.js';
import {sleepBreath} from '../../src/rooms/lounge/cat-sleep.js';
import {createSpriteRecorder,spriteTokens} from './gpu-command-stream.js';
export const LOUNGE_SIZES=Object.freeze({beanbag:[81,59],cat:[58,30],'coffee-table':[300,216],'table-clean-left':[300,216],'table-clean-right':[300,216],'cup-left':[59,51],'cup-right':[40,39],playerCompact:[1536,715]});
export const LOUNGE_MASK_KEYS=Object.freeze(['lounge-wii-console','lounge-beanbag','coffee-table','sofa','lounge-books','cat']);
const required=(ok,msg)=>{if(!ok)throw Error(msg)};
const inside=([l,t,r,b],x,y)=>x>=l&&x<=r&&y>=t&&y<=b;
const zero=()=>({commands:[],inactive:'original pose not present'});
const bandSlots=(map)=>Object.entries(map.painterBands).flatMap(([band,slots])=>slots.map(s=>({band,id:s.effect}))).map((s,index)=>({...s,index}));
const blockers={
 screen:['crt-nested-svg-clip','authored-shear','linear-gradients','quadratic/cubic paths','original-font-glyphs'],
 props:['quadratic paths','SVG path fill/stroke','ordered alpha'],
 pet:['quadratic paths','SVG glove/heart fill/stroke'],
 dreams:['polyline joins','quadratic paths']
};
// Exact original media.js shot groups and shuffle algorithm; random defaults
// to the same Math.random, injection only supports deterministic source tests.
const pinsInRack=[[23,16],[21,14.5],[25,14.5],[19,13],[23,13],[27,13],[17,11.7],[21,11.7],[25,11.7],[29,11.7]];
const fullRack=(1<<pinsInRack.length)-1,only=(...is)=>is.reduce((mask,i)=>mask|(1<<i),0);
const bowlingFrames=[
 [{before:fullRack,down:fullRack,aim:23,label:'STRIKE!'}],
 [{before:fullRack,down:fullRack^only(6,7),aim:25,label:'8 PINS'},{before:only(6,7),down:only(6,7),aim:19,label:'SPARE!'}],
 [{before:fullRack,down:0,aim:37,label:'GUTTER'},{before:fullRack,down:only(0,1,2,4,5,8),aim:26,label:'6 PINS'}],
 [{before:fullRack,down:fullRack^only(9),aim:22,label:'9 PINS'},{before:only(9),down:0,aim:21,label:'OPEN'}]
];
export function createWiiShotState(random=Math.random){
 let bowlingStart,shotPlan=[];
 return (now,startedAt,active)=>{
  if(bowlingStart!==startedAt||!shotPlan.length){
   bowlingStart=startedAt;const order=bowlingFrames.slice();
   for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
   shotPlan=order.flat();
  }
  const elapsed=Math.max(0,now-bowlingStart)/4400;
  return {shot:{...shotPlan[active?Math.floor(elapsed)%shotPlan.length:0]},phase:active?elapsed%1:.12};
 };
}
function batchMeta(map,id){const x=bandSlots(map).find(s=>s.id===id);required(x,'Missing source slot '+id);return x}
function localClip(commands,[x,y,w,h]){
 return commands.map(c=>{required(!c.kind&&!c.parentLocal,'Unexpected source clip command');return {...c,parentLocal:c.quad.map((v,i)=>i%2?(v-y)/h:(v-x)/w)}});
}
export function createGpuLoungeSystem(map,{masks,detachDesk=()=>{},clearKeys=()=>{},finishMug=()=>{},wakeWii=()=>{},random=Math.random}={}){
 required(map.loungeSeats&&map.cat&&map.mugs&&map.playerCompact&&map.mediaMasks,'Wrong frozen lounge map');
 const cat=createLoungeCat(map.boxes.cat),shotState=createWiiShotState(random),tokens=spriteTokens(LOUNGE_SIZES);
 const table=map.boxes['coffee-table'],meta=map.mediaMasks['coffee-table'];
 for(const key of LOUNGE_MASK_KEYS){
  const size=key==='cat'?map.catSprite.size:map.mediaMasks[key]?.size;
  required(size&&masks?.[key]?.length===size[0]*size[1],'Missing exact source mask '+key);
 }
 const hit=(key,x,y,u)=>{
  const m=key==='cat'?{size:map.catSprite.size,box:map.boxes.cat}:map.mediaMasks[key];
  return spriteHit(masks[key],m.size,m.box,[x,y],u);
 };
 let mug=null,lastT=-Infinity,lastRevision=null,frame=null;
 function activateMug(m,previous,t,still){mug={mug:m,previous,start:t,still};detachDesk(t);cat.leave();clearKeys();return true}
 function action(x,y,u,t,heading,still=false,previous=null){
  required([x,y,u,t,heading].every(Number.isFinite)&&u>0,'Invalid source action');
  // External world caller must already resolve preceding media/printer/mail/
  // desk handlers; stools/greenhouse are also resolved before Wii in seat router.
  const m=mugs.find(v=>inside(v.box,x,y));
  if(m&&hit('coffee-table',x,y,u)){activateMug(m,previous,t,still);return {id:'mug-'+m.name,consumed:true,accepted:true}}
  if(hit('cat',x,y,u)){detachDesk(t);return {id:'cat',consumed:true,accepted:cat.sit([x,y],heading,t,still)}}
  if(hit('lounge-wii-console',x,y,u)){detachDesk(t);const accepted=cat.startWii([x,y],heading,t,still);if(accepted)wakeWii();return {id:'wii',consumed:true,accepted}}
  if(inside(beanbagSeat.area,x,y)&&hit('lounge-beanbag',x,y,u)){detachDesk(t);return {id:'beanbag',consumed:true,accepted:cat.sitAt(beanbagSeat,[x,y],heading,t,still,false,[x,y])}}
  if(hit('sofa',x,y,u)&&!hit('coffee-table',x,y,u)&&!hit('lounge-books',x,y,u)){detachDesk(t);return {id:'sofa',consumed:true,accepted:cat.sitAt(cushionAt(x,y),[x,y],heading,t,still,false,[x,y])}}
  return null;
 }
 function move(point,t,still,u,{pointermove=true}={}){
  if(mug&&pointermove&&Math.hypot(point[0]-mug.mug.center[0],point[1]-mug.mug.center[1])*u<19)return 'sip-retained';
  mug=null;cat.move(point,t,still,u);return 'move';
 }
 function advance(revision,t,still=false,{power='on',menuOpen=false}={}){
  required(revision!==lastRevision&&Number.isFinite(t)&&t>=lastT&&['on','off'].includes(power),'Invalid shared lounge clock/state');
  lastRevision=revision;lastT=t;
  const pose=cat.update(t),wii=cat.wiiState(t),bagScale=cat.bagScale(t);
  let sip=null;
  if(mug){
   sip=mugPose(mug.mug,table,meta.size,map.mugs[mug.mug.name].rear,t-mug.start,mug.still,mug.previous);
   if(sip.done){mug=null;finishMug(sip.point,sip.heading);sip=null;}
  }
  const catLayer=!!pose&&pose.seatKind==='sofa'&&(pose.kind==='petting'||pose.kind==='seated'||pose.kind==='landing'&&pose.seated);
  const bagLayer=pose?.seatKind==='beanbag'&&pose.seated;
  const screen=power==='off'?'off':wii?.bootAt!=null&&(!wii.playing||t<wii.readyAt)&&!still?'boot':wii?.playing?'bowling':'fireside';
  const shot=screen==='bowling'?shotState(t*1000,wii.readyAt*1000,!still):null;
  frame={revision,t,still,pose,wii,bagScale,sip,catLayer,bagLayer,menuOpen,screen,shot,hand:petGeometry(pose,map.boxes.cat,still)};
  return frame;
 }
 function record(fn){const g=createSpriteRecorder(tokens);fn(g);return g.finish();}
 const compact=(seated)=>({atlas:tokens.playerCompact,compactEntries:map.playerCompact.entries[seated?'seated':'headings']});
 function avatar(p,t,still,{sip=false}={}){
  if(!p)return [];
  return record(g=>{
   if(sip){if(p.contact>.65)drawHeadingFrame(g,compact(false),p.point,p.heading,true);else drawHeading(g,compact(false),p.point,p.heading,t,!still);}
   else{g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);drawHeading(g,compact(!!(p.seated||p.wii)),p.point,p.heading,t,!still);}
  });
 }
 // Partial sprite witness is not a renderer provider for unsupported slots.
 // Every output has ordered original internal passes, including capabilities.
 function partial(id,f=frame){
  required(f&&f===frame,'Advance lounge once before paint');const original=batchMeta(map,id),passes=[];
  const add=(name,commands)=>passes.push({name,commands});
  const blocked=(name,needs)=>passes.push({name,blocked:true,needs:needs.slice()});
  const p=f.pose,sip=f.sip;
  if(id==='mountain-screen'){blocked('original-crt-'+f.screen,blockers.screen);}
  else if(id==='beanbag'){
   const [x,y,w,h]=map.boxes.beanbag;
   add('beanbag',record(g=>{g.translate(x+w*.54,y+h*.86);g.scale(...f.bagScale);g.translate(-x-w*.54,-y-h*.86);g.drawImage(tokens.beanbag,x,y,w,h);}));
   if(f.bagLayer&&!f.menuOpen){add('avatar',avatar(p,f.t,f.still));if(p.wii)blocked('wii-remote',blockers.props);}
  }else if(id==='coffee-table'){
   if(sip&&!f.menuOpen)add('sip-avatar',avatar(sip,f.t,f.still,{sip:true}));
   add('table',record(g=>g.drawImage(tokens[sip?.holding?'table-clean-'+sip.name:'coffee-table'],...table)));
   if(sip&&!f.menuOpen&&sip.reach){
    blocked('sip-arm',blockers.pet);
    if(sip.holding)add('cup',record(g=>{const [x,y,w,h,a]=sip.cup;g.translate(sip.left+x,sip.top+y);g.rotate(a);g.drawImage(tokens['cup-'+sip.name],-w/2,-h/2,w,h);}));
    blocked('sip-glove',blockers.pet);
   }
  }else if(id==='cat'){
   add('cushion-contact',record(g=>paintCushionContact(g,p,f.still)));
   const right=f.catLayer&&p.side==='right'&&!f.menuOpen,left=f.catLayer&&!right&&!f.menuOpen;
   if(right){add('avatar',avatar(p,f.t,f.still));if(f.hand?.reach)blocked('pet-arm',blockers.pet);}
   const box=map.boxes.cat,[x,y,w,h]=box;
   add('cat',localClip(record(g=>{const breath=f.still?0:sleepBreath(f.t),purr=p?.kind==='petting'&&!f.still?.012*(1+Math.sin(f.t*7)):0;
    g.translate(x,y);g.scale(w/58,h/30);g.translate(29,25.8);g.scale(1+.008*breath,1+.034*breath+purr);g.translate(-29,-25.8);g.drawImage(tokens.cat,0,0,58,30);}),box));
   if(left){add('avatar',avatar(p,f.t,f.still));if(f.hand?.reach)blocked('pet-arm',blockers.pet);}
   if((right||left)&&f.hand?.reach)blocked('pet-glove-heart',blockers.pet);
  }else if(id==='cat-dreams')blocked('cat-dreams',blockers.dreams);
  else throw Error('Not a lounge provider '+id);
  return {...original,passes,complete:passes.every(v=>!v.blocked),commands:passes.flatMap(v=>v.commands??[])};
 }
 function avatarHook(f=frame){
  required(f&&f===frame,'Advance lounge once before hook');
  if(!f.pose||f.catLayer||f.bagLayer||f.menuOpen)return zero();
  // The outer scene still owns world band selection, avatar visibility,
  // behind-furniture masks and suppression when another interaction owns it.
  const commands=avatar(f.pose,f.t,f.still);
  const w=f.pose.wii;
  if(w&&(w.phase==='approach'||w.phase==='insert'))return {commands,complete:false,blocked:'wii-disc props',needs:blockers.props.slice()};
  return {commands,complete:true};
 }
 // strict compiler integration: fail closed, never silently return partial
 // sprite lists for a slot with unsupported screen/props/dreams.
 function emit(id,f){const out=partial(id,f);required(out.complete,'Unported lounge '+id+': '+out.passes.filter(v=>v.blocked).map(v=>v.name+' ['+v.needs.join(',')+']').join('; '));return out.commands;}
 function emitAvatarHook(f){const out=avatarHook(f);required(out.complete!==false,'Unported lounge avatar: '+out.blocked);return out;}
 return {action,move,advance,partial,emit,avatarHook,emitAvatarHook,leave(){mug=null;cat.leave();},get frame(){return frame}};
}

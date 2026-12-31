// Pure native server-rack LED command emitter; no canvas, DOM, or GPU readback.
// Immutable atlas must be authored and verified by original browser source offline.
// Native 465a3e0416a4e32a55339a77a1b290f27d6ffcc1, workshop.js 8129c5ca7bff6a0fc8750844b2cd2205aa58efff.
export const RACK_KEY='server-rack-led-atlas';
export const RACK_BOX=Object.freeze([715,541,98,126]);
export const RACK_Z=930,RACK_ORDER=146,RACK_CELL=12,RACK_LEVELS=120;
export const RACK_SIZE=Object.freeze([RACK_CELL*RACK_LEVELS,RACK_CELL*12]);
export const RACK_PERIOD=4*1000/60,RACK_OFFSET=2*1000/60;
export function rackDot(i){
 if(!Number.isInteger(i)||i<0||i>=12)throw Error('Native rack dot index');
 const x=i%2?67+(i%3)*5:110+(i%3)*6,y=(i%2?99:70)+Math.floor(i/2)*13-(x-(i%2?64:106))*.36;
 return [x,y,3.2];
}
export function rackStrength(time,age,i){return .11+.11*Math.sin(time*2+i*5)+.25*Math.exp(-age)}
export function rackCell(i){
 const [x,y,r]=rackDot(i),sx=98/124,sy=126/168;
 const l=Math.floor((x-r-19)*sx)-2,t=Math.floor((y-r-29)*sy)-2,R=Math.ceil((x+r-19)*sx)+2,B=Math.ceil((y+r-29)*sy)+2;
 return [l,t,R-l,B-t];
}
function rectQuad(x,y,w,h){return [x,y,x+w,y,x,y+h,x+w,y+h]}
// Browser source alpha quantization is a qualification gate; NAPI matches this f32 model.
export const rackLevel=alpha=>Math.floor(Math.fround(Math.fround(alpha)*255));
export function rackCommands(time,age){
 if(!Number.isFinite(time)||!Number.isFinite(age)||age<0)throw Error('Invalid native rack pose');
 const out=[];
 for(let i=0;i<12;i++){
  const k=rackLevel(rackStrength(time,age,i)),[x,y,w,h]=rackCell(i);
  if(k<0||k>=RACK_LEVELS)throw Error('Unproved native alpha level');
  if(k===0)continue; // strict source oracle must establish all k=0 pixels are transparent.
  out.push(Object.freeze({key:RACK_KEY,source:Object.freeze([k*RACK_CELL,i*RACK_CELL,w,h]),
   quad:Object.freeze(rectQuad(RACK_BOX[0]+x,RACK_BOX[1]+y,w,h)),alpha:1,parentLocal:null}));
 }
 return Object.freeze(out);
}
// One shared visible-time world clock. Only shared native owner resolver may call activateOwned;
// do not route a static rack rectangle ahead of mailbox/shelf/door/other dynamic owners.
export function createRackGpuActor(){
 let activation=-100,serial=0,cached=null,next=0,frozen=false,force=true,last=null;
 function activateOwned(time,{owner,trusted,visible,reduced}){
  if(owner!=='server-rack'||trusted!==true||!visible||reduced)return false;
  if(!Number.isFinite(time))throw Error('Invalid native activation clock');
  activation=time;serial++;force=true;return true;
 }
 function update({time,ms,visible=true,reduced=false,moving=false}){
  if(!visible){cached=null;last=null;force=true;frozen=false;next=0;return null}
  if(!Number.isFinite(time)||!Number.isFinite(ms))throw Error('Invalid world clock');
  if(reduced&&frozen&&!force)return cached;
  if(reduced!==frozen)force=true;
  frozen=reduced;
  const age=Math.max(0,time-activation),active=age<2.6;
  if(!force&&!active&&ms+.4<next)return cached;
  if(!force&&last&&last.time===time&&last.activation===activation)return cached;
  cached=Object.freeze({z:RACK_Z,order:RACK_ORDER,commands:rackCommands(time,age),time,age,serial,active});
  last={time,activation};force=false;
  next=RACK_OFFSET+(Math.floor((ms+.4-RACK_OFFSET)/RACK_PERIOD)+1)*RACK_PERIOD;
  if(moving&&!active&&!reduced)next=Math.max(next,ms+500);
  return cached;
 }
 return {activateOwned,update,get pose(){return cached},get activationSerial(){return serial}};
}

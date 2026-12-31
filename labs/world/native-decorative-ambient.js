// Optional original decorative ambient effect for the GPU-native game scene.
// Every line is the authored source's rounded segment, rendered as an analytic
// capsule; no source raster, CPU texture uploads, or extra scheduler.
import {createSpriteRecorder} from "./gpu-command-stream.js";
import {AMBIENT_HZ,ROCKET_CROP,rocketStreak} from "./native-small-motion.js";
const freeze=Object.freeze;
export const DECORATIVE_AMBIENT_MAX=11;
const key="effect:rocket-thruster";
function ensure(ok,why){if(!ok)throw Error(why);}
export function decorativeAmbientCommands(box,time){
 if(time===null)return [];
 ensure(Array.isArray(box)&&box.length===4&&box.every(Number.isFinite)&&box[2]>0&&box[3]>0&&Number.isFinite(time)&&time>=0,"Invalid decorative ambient frame");
 const [bx,by,bw,bh]=box,[cx,cy,cw,ch]=ROCKET_CROP;
 const g=createSpriteRecorder({});
 // Original source raster crop -> world box, then original painter affine.
 g.save();g.translate(bx,by);g.scale(bw/cw,bh/ch);g.translate(-cx,-cy);g.translate(274,79);g.rotate(-.25);
 for(let j=0;j<10;j++){
  const s=rocketStreak(time,j),dx=s.x2-s.u,dy=s.y2-s.v,len=Math.hypot(dx,dy),r=s.width/2;
  // One capsule per stroke, including round end caps, one blend rather than
  // overlapping translucent discs. No stroke union approximation.
  g.save();g.translate(s.u,s.v);g.rotate(Math.atan2(dy,dx));g.globalAlpha=s.alpha;
  g.fillStyle=s.color;g.beginPath();g.roundRect(-r,-r,len+2*r,2*r,r);g.fill();g.restore();
 }
 g.globalAlpha=.40+.08*Math.sin(time*3.6);
 const gradient=g.createRadialGradient(-10,0,0,-10,0,24);
 // Endpoint-equivalent midpoint required by existing three-stop shader;
 // same hue, linear alpha. Source's two-stop gradient is unchanged.
 gradient.addColorStop(0,"#73f7ff");gradient.addColorStop(.5,"rgba(115,247,255,0.5)");gradient.addColorStop(1,"#73f7ff00");
 g.fillStyle=gradient;g.fillRect(-34,-24,48,48);g.restore();
 const commands=g.finish();ensure(commands.length===DECORATIVE_AMBIENT_MAX,"Unexpected decorative ambient command count");
 return commands;
}
export function createDecorativeAmbientRoom({map,slotKeys}){
 ensure(map.rocketMotion&&slotKeys["decorative-ambient"]?.length===1&&slotKeys["decorative-ambient"][0]===key,"Exact decorative ambient painter slot required");
 let revision=-1,t=undefined,commands=[];
 function advance({clock:c}){
  ensure(c.revision>revision,"Duplicate decorative ambient source revision");revision=c.revision;
  const next=c.reduced?null:Math.floor(c.t*AMBIENT_HZ)/AMBIENT_HZ;
  if(t!==next){t=next;commands=decorativeAmbientCommands(map.boxes["rocket-thruster"],t);}
 }
 function snapshot(){
  ensure(t!==undefined,"Uninitialized decorative ambient frame");
  return {slots:{[key]:commands.length?{commands}:{commands:[],inactive:"original reduced-motion hide"}},state:{time:t}};
 }
 return {initialize:advance,advance,snapshot,wantsFrame:c=>!c.reduced};
}

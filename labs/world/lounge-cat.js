// One clock owns the original cushion seat and petting trajectory. The cat
// remains in its own nap spot, with a foreground pass for a right-side sitter.
import {createStoolPressure} from "./stool-atlas.js";
import {wiiPose,wiiTiming} from "./wii-motion.js";
import {cushionAt,beanbagSeat} from "../../src/player/interactions/seats.js";
const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const arc=(from,to,p)=>from+(to-from)*p;
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const seatKind=s=>s.kitchenStool!=null?"stool":s.greenhouse?"greenhouse":s.beanbag?"beanbag":"sofa";
export function createLoungeCat(box){
  let transition=null,pose=null,seat=null,bagRelease=null,lastTime=0;
  const stools=createStoolPressure();
  function sample(t){
    lastTime=t;
    if(!transition)return pose;
    const q=transition,k=clamp((t-q.start)/q.duration);
    if(q.kind==="wii"){
      const elapsed=Math.max(0,t-q.start),w=wiiPose(q.from,q.to,q.heading,seat.dir,elapsed);
      pose={point:w.point,heading:w.heading,scale:[1,1],seated:w.seated,side:seat.side,seatPoint:[seat.x,seat.y],
        seatKind:"beanbag",pet:false,pressure:w.pressure,kind:w.seated?"seated":"loading",petAge:0,wii:{...w,start:q.start}};
      // Keep advancing only the compact state on the world clock, including
      // the boot/remote phase after landing; no separate animation loop.
      return pose;
    }
    if(seat.greenhouse){
      // Original greenhouse cushion: gather, push past the arms, then
      // fly to the pointer. Keep one anchored avatar through each phase.
      const landing=q.kind==="landing";
      const p=landing?smooth(k):smooth((k-.15)/.85);
      const squash=landing?Math.sin(Math.PI*smooth(Math.max(0,(k-.7)/.3))):k<.24?Math.sin(Math.PI*k/.24):0;
      const release=Math.sin(Math.PI*p),front=Math.sign(q.to[0]-q.from[0])||1;
      pose={point:[arc(q.from[0],q.to[0],p)+(landing?0:front*3.5*release),
          arc(q.from[1],q.to[1],p)+(landing?-9*release+2*squash:3.6*squash+release*(10*(1-p)-7*p))],
        heading:q.heading+angleDelta(q.heading,landing?seat.dir:q.targetHeading)*p,
        scale:[1+.067*squash-.033*release,1-.075*squash+.064*release],
        seated:landing?k>=.7:k<.18,side:seat.side,seatPoint:[seat.x,seat.y],
        seatKind:"greenhouse",pet:false,pressure:landing?k:1-k,kind:landing?(k===1?"seated":"landing"):"departing",petAge:0};
      if(k===1){transition=null;if(landing){pose.point=q.to.slice();pose.heading=seat.dir;pose.scale=[1,1];}else{seat=null;pose=null;}}
      return pose;
    }
    if(q.kind==="landing"){
      const landing=seat.kitchenStool!=null?.78:seat.beanbag?.73:.69;
      const p=smooth(Math.min(k/landing,1));
      const lift=q.lift*Math.sin(Math.PI*p);
      const squash=k>=landing?Math.sin((k-landing)/(1-landing)*Math.PI):0;
      pose={point:[arc(q.from[0],q.to[0],p),arc(q.from[1],q.to[1],p)-lift+2.1*squash],
        heading:q.heading+angleDelta(q.heading,seat.dir)*smooth(k/.72),
        scale:[1+.065*squash,1-.075*squash],seated:p>=.99,
        side:seat.side,seatPoint:[seat.x,seat.y],seatKind:seatKind(seat),pet:seat.pet,pressure:k,kind:k===1?(seat.pet?"petting":"seated"):"landing",petAge:Math.max(0,t-q.start-q.duration)};
      if(k===1){transition=null;pose.point=q.to.slice();pose.heading=seat.dir;pose.scale=[1,1];}
    }else{
      const p=smooth((k-.13)/.87),squash=k<.16?Math.sin(Math.PI*k/.16):0;
      pose={point:[arc(q.from[0],q.to[0],p),arc(q.from[1],q.to[1],p)-(seat.beanbag||seat.kitchenStool!=null?18:23)*Math.sin(Math.PI*p)+3*squash],
        heading:q.heading+angleDelta(q.heading,q.targetHeading)*p,
        scale:[1+.075*squash-.035*Math.sin(Math.PI*p),1-.09*squash+.055*Math.sin(Math.PI*p)],
        seated:k<.16,side:seat.side,seatPoint:[seat.x,seat.y],seatKind:seatKind(seat),pet:seat.pet,pressure:1-k,kind:"departing",petAge:0};
      if(k===1){transition=null;seat=null;pose=null;}
    }
    return pose;
  }
  function compress(t){
    if(seat?.beanbag&&pose?.kind!=="departing"&&pose?.kind!=="loading"){
      const k=seat.still?0:pose?.pressure??0;
      const q=clamp((k-.73)/.27);
      return 1.6*smooth(q/.42)-.6*smooth((q-.42)/.58);
    }
    if(!bagRelease)return 0;
    const q=clamp((t-bagRelease.start)/.42);
    return bagRelease.from*(1-smooth(q));
  }
  function sitAt(place,point,heading,t,still=false,forcePet=false,fromPoint=point){
    const before=sample(t);
    const pet=forcePet||!!place.sofa&&place.x>=406&&place.x<=507;
    const side=place.x<box[0]+box[2]/2?"left":"right";
    if(seat?.kitchenStool!=null&&seat.kitchenStool===place.kitchenStool&&pose?.kind!=="departing")return false;
    if(seat?.greenhouse&&place.greenhouse&&pose?.kind!=="departing")return false;
    if(seat?.beanbag&&!seat.wii&&place.beanbag&&pose?.kind!=="departing")return false;
    if(seat?.sofa&&place.sofa&&Math.abs(seat.x-place.x)<1&&Math.abs(seat.y-place.y)<1&&pose?.kind!=="departing")return false;
    if(seat?.beanbag&&!place.beanbag)bagRelease={from:compress(t),start:t};
    if(place.kitchenStool!=null)stools.start(place.kitchenStool,t,still);else stools.release(t);
    seat={...place,side,pet,anchor:point.slice(),directCat:forcePet};
    const from=before?.point??fromPoint,to=[place.x,place.y+(place.beanbag?1.6:place.greenhouse||place.kitchenStool!=null?0:4)],span=Math.hypot(to[0]-from[0],to[1]-from[1]);
    if(still){transition=null;pose={point:to,heading:place.dir,scale:[1,1],seated:true,side,seatPoint:[place.x,place.y],seatKind:seatKind(place),pet,pressure:0,kind:pet?"petting":"seated",petAge:0};return true;}
    transition={kind:"landing",start:t,duration:place.kitchenStool!=null?.44:place.greenhouse?.31:place.beanbag?(360+Math.min(155,span*.63))/1000:(640+Math.min(220,span*1.05))/1000,
      from:from.slice(),to,heading:before?.heading??heading,lift:place.kitchenStool!=null?12:place.beanbag?Math.min(16,9+span*.043):Math.min(22,11+span*.09)};
    sample(t);return true;
  }
  return {
    sit(point,heading,t,still=false){
      const side=point[0]<box[0]+box[2]/2?"left":"right";
      if(seat?.pet&&seat.side===side&&pose?.kind!=="departing")return false;
      const place=cushionAt(side==="right"?494:412,side==="right"?385:402);
      return sitAt(place,point,heading,t,still,true);
    },
    sitAt,
    startWii(point,heading,t,still=false){
      const before=sample(t);
      if(seat?.wii&&pose?.kind!=="departing")return false;
      if(seat?.beanbag)bagRelease={from:compress(t),start:t};
      stools.release(t);
      seat={...beanbagSeat,wii:true,pet:false,side:"left",anchor:point.slice(),still};
      const to=[seat.x,seat.y+1.6];
      transition={kind:"wii",start:still?t-wiiTiming.ready:t,duration:Infinity,
        from:before?.point.slice()??point.slice(),to,heading:before?.heading??heading};
      if(still){sample(t);pose.pressure=0;}
      else sample(t);
      return true;
    },
    wiiState(t){
      if(!seat?.wii||pose?.kind==="departing")return null;
      const start=transition?.start;
      if(start==null)return null;
      const elapsed=t-start;
      return {start,phase:pose?.wii?.phase,bootAt:elapsed>=wiiTiming.boot?start+wiiTiming.boot:null,
        readyAt:start+wiiTiming.ready,playing:elapsed>=wiiTiming.seat};
    },
    stoolPressure(t,still){return stools.read(t,still);},
    bagScale(t){const p=compress(t);return [1+.047*p,1-.06*p];},
    move(point,t,still=false,unit=1){
      if(!pose)return;
      if(transition?.kind==="departing"){transition.to=point.slice();return;}
      // Small pointer tremors must not immediately dismount a seated player.
      // Native pointer retention is measured in screen/CSS pixels, not authored world units.
      if(seat.wii&&Math.hypot(point[0]-seat.anchor[0],point[1]-seat.anchor[1])*unit<18)return;
      if(seat.sofa&&!seat.directCat){if(Math.hypot(point[0]-seat.anchor[0],point[1]-seat.anchor[1])*unit<18)return;}
      else if(point[0]>=seat.area[0]-5&&point[0]<=seat.area[2]+5&&point[1]>=seat.area[1]-5&&point[1]<=seat.area[3]+5)return;
      const p=sample(t);if(!p)return;
      if(seat.beanbag)bagRelease={from:compress(t),start:t};
      stools.release(t);
      if(still){transition=pose=seat=bagRelease=null;return;}
      const dx=point[0]-p.point[0],dy=point[1]-p.point[1];
      transition={kind:"departing",start:t,duration:seat.greenhouse?.66:seat.beanbag||seat.kitchenStool!=null?.48:.52,from:p.point.slice(),to:point.slice(),heading:p.heading,targetHeading:Math.atan2(dy,dx)};
    },
    update(t){
      const p=sample(t);
      if(p?.kind==="petting")p.petAge=Math.max(0,t-(seat.settledAt??(seat.settledAt=t)));
      return p;
    },
    leave(){stools.release(lastTime);transition=pose=seat=bagRelease=null;},
  };
}

// Reuse native pet-arm and glove geometry in the world coordinate system.
const glovePath="M-3.3 1.2Q-3.6-.3-2.3-1.1L-.65-1Q.6-2.4 1.7-2.15Q2.6-2 2.2-.95L3.25-.98Q4.5-.4 3.7.55L3 1Q3.8 1.4 3.05 2.15L1.5 2.7-1.6 2.75Q-3 2.5-3.3 1.2Z";
const creases="M.2.2L1-.35M.9 1L1.65 .35";
const heartPath="M0 1.9C-4-.7-2.9-3.4-1.4-2.6Q-.65-2.4 0-1.45Q.75-2.55 1.7-2.55C3.45-2.55 3.55-.35 0 1.9Z";
export function petGeometry(p,box,still){
  if(p?.kind!=="petting")return null;
  const left=p.side==="left",side=left?1:-1,t=p.petAge;
  const phase=(t%1.08)/1.08,reach=still?1:smooth(t/.315);
  const brush=smooth(phase/.64)-smooth((phase-.69)/.31),release=smooth((phase-.64)/.10)*(1-smooth((phase-.82)/.18));
  const turn=p.heading+Math.PI/2,baseX=side*8.2,baseY=5.2;
  const ax=p.point[0]+baseX*Math.cos(turn)-baseY*Math.sin(turn);
  const ay=p.point[1]-18+baseX*Math.sin(turn)+baseY*Math.cos(turn);
  const tx=box[0]+box[2]*(left?.47:.68),ty=box[1]+box[3]*(left?.40:.33)-1.2;
  const x=arc(ax,tx,reach)+(still?0:side*6*(brush-.42)*reach);
  const y=arc(ay,ty,reach)-(still?0:2.8*release+1.15*Math.sin(Math.PI*reach));
  return {ax,ay,x,y,tx,ty,side,reach,release,heart:(t%3.24-1.35)/.81,still};
}
export function paintPetArm(g,p){
  if(!p||!p.reach)return;
  g.save();g.lineCap="round";g.lineWidth=1.7;g.strokeStyle="#261d2e";
  g.beginPath();g.moveTo(p.ax,p.ay);g.quadraticCurveTo(arc(p.ax,p.x,.51),p.ay+2.8*p.reach-p.release,p.x-p.side*1.5*p.reach,p.y);g.stroke();g.restore();
}
let glove,lines,heart;
const alternatePetPaths=new WeakMap();
function petPaths(Path){
 if(Path===globalThis.Path2D)return {glove:glove??=new Path(glovePath),lines:lines??=new Path(creases),heart:()=>heart??=new Path(heartPath)};
 let x=alternatePetPaths.get(Path);if(!x){x={glove:new Path(glovePath),lines:new Path(creases),heart:null};alternatePetPaths.set(Path,x);}
 return {glove:x.glove,lines:x.lines,heart:()=>x.heart??=new Path(heartPath)};
}
export function paintPetGlove(g,p,{Path=globalThis.Path2D}={}){
  if(!p||!p.reach)return;
  const paths=petPaths(Path);
  g.save();g.translate(p.x,p.y);g.rotate(p.side*(7-7*p.release)*Math.PI/180);g.scale(p.side*p.reach,p.reach);
  g.fillStyle="#fff6e7";g.strokeStyle="#39283a";g.lineWidth=.74;
  g.fill(paths.glove);g.stroke(paths.glove);
  g.strokeStyle="#ad9698";g.lineWidth=.45;g.stroke(paths.lines);g.restore();
  if(!p.still&&p.heart>0&&p.heart<1){
    g.save();g.translate(p.tx+3*p.heart,p.ty-5-12*p.heart);g.scale(.78,.78);g.globalAlpha=.65*Math.sin(Math.PI*p.heart);
    g.fillStyle="#f7aec0";g.strokeStyle="#7b4e69";g.lineWidth=.65;
    const heart=paths.heart();g.fill(heart);g.stroke(heart);g.restore();
  }
}

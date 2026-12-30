// The flight poses use the exact authored arrow/face/hat paths, baked offline.
// A heading changes the source rectangle, never the destination/anchor.
// Nothing allocates a new canvas or reads pixels during normal play.
import { filterTravel, stepFacing } from "../../src/player/motion/facing.js";
export const FLIGHT_ATLAS = Object.freeze({columns:16, headings:64, cellW:84,cellH:90, width:56,height:60, anchorX:28,anchorY:40});
export function headingFrame(heading, blink=false) {
  const n=FLIGHT_ATLAS.headings,tau=2*Math.PI;
  const phase=(((heading+Math.PI)%tau)+tau)%tau;
  return Math.round(phase/tau*n)%n+(blink?n:0);
}
export function atlasRect(heading,blink=false){
  const a=FLIGHT_ATLAS,i=headingFrame(heading,blink);
  return [(i%a.columns)*a.cellW,Math.floor(i/a.columns)*a.cellH,a.cellW,a.cellH];
}
export function playerBounds(point){
  return [point[0]-30,point[1]-43,60,66];
}
export function createPlayerHeading(initial=-Math.PI*.75){
  let heading=initial,target=initial,x=0,y=0;
  return {
    steer(dx,dy){
      const m=filterTravel(x,y,dx,dy);
      if(!m)return;
      x=m.x;y=m.y;
      if(m.target!==null)target=m.target;
    },
    step(seconds,animate=true){
      heading=stepFacing(heading,target,seconds*1000,animate).heading;
      return heading;
    },
    set(value){heading=target=value;x=y=0;},
    rest(){x=y=0;},
    get turning(){return Math.abs(Math.atan2(Math.sin(target-heading),Math.cos(target-heading)))>=.003;},
    get angle(){return heading;},
    get travel(){return [x*26,y*24];},
  };
}
export function playerBlink(time,animate=true){
  const phase=((time%4.8)+4.8)%4.8/4.8;
  return animate&&(Math.abs(phase-.43)<.018||Math.abs(phase-.89)<.018);
}
export function drawHeading(ctx,image,point,heading,time,animate=true){
  drawHeadingFrame(ctx,image,point,heading,playerBlink(time,animate));
}

export function drawHeadingFrame(ctx,image,point,heading,blink=false){
 const a=FLIGHT_ATLAS;
 if(image.compactEntries){
  const e=image.compactEntries[headingFrame(heading,blink)],c=e.cell,[x,y]=e.offset;
  ctx.drawImage(image.atlas,...c,point[0]-a.anchorX+x*a.width/a.cellW,point[1]-a.anchorY+y*a.height/a.cellH,c[2]*a.width/a.cellW,c[3]*a.height/a.cellH);
 }else ctx.drawImage(image,...atlasRect(heading,blink),point[0]-a.anchorX,point[1]-a.anchorY,a.width,a.height);
}

// Scene motion time never advances while frozen/hidden. A long frame or
// resumed tab cannot teleport an authored animation to a future pose.
export function createRoomClock(){
 const clock={time:0,last:-1,paused:false,
  advance(ms,freeze){
   if(!freeze)clock.time+=Math.min(.12,Math.max(0,(ms-clock.last)/1000));
   clock.last=ms;
   return clock.time;
  },
  resetLast(ms){clock.last=ms;},
  invalidate(){clock.paused=false;},
  settle(freeze){clock.paused=freeze;}
 };
 return clock;
}

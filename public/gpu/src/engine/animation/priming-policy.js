// A first-paint cap counts actual scene surface work, not just elapsed JS.
// When there is a recent pointer/keyboard event, keep the smaller batch.
// When the browser is already presenting slowly, a bounded larger batch can
// reduce the number of expensive compositor passes before the scene is ready.
export function primingLimits({adaptive=false,frameGap=16.7,recentInput=false,density=1}={}){
 if(!adaptive)return {milliseconds:6,layers:Infinity,pixels:Infinity};
 const slow=frameGap>34&&frameGap<=500;
 return recentInput
  ?{milliseconds:4,layers:4,pixels:180000*density*density}
  :{milliseconds:slow?11:8,layers:slow?10:8,pixels:(slow?430000:320000)*density*density};
}
export function primingShouldYield({limits,elapsed,layers,pixels,nextPixels,activating=false}){
 // Always allow one initial item, and never defer a direct reaction.
 return !activating&&layers>0&&(elapsed>=limits.milliseconds||layers>=limits.layers||pixels+nextPixels>limits.pixels);
}

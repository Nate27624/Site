// Original registered focus labels and rectangles; media uses its native hit
// and seat focus uses its explicit source seat constructor, never pointer input.
import {seats} from "../../src/player/interactions/seats.js";
import {mugs} from "./mug-motion.js";
const F=Object.freeze;
export const NATIVE_MEDIA_KEYBOARD_TARGETS=F([
 F({id:"tv-power",label:"Toggle TV power",box:F([227,381,293,440]),point:F([266,411]),route:"media",target:"tv-power"}),
 F({id:"wii",label:"Load Wii disc and play bowling",box:F([242,452,273,471]),point:F([259,458]),route:"lounge-seats",target:"wii"})
]);
const SEAT_IDS=F(["seat-beanbag","seat-sofa","seat-desk","seat-greenhouse"]);
const SEAT_LABELS=F(["Sit on beanbag","Sit on sofa","Sit in desk chair","Sit in greenhouse"]);
export const NATIVE_SEAT_KEYBOARD_TARGETS=F([
 ...seats.map((s,i)=>F({id:SEAT_IDS[i],label:SEAT_LABELS[i],box:F([...s.area]),point:F([s.x,s.y]),route:i===2?"desk":"lounge-seats",target:["beanbag","sofa","desk-chair-model","greenhouse"][i],seatIndex:i})),
 ...[[0,271,327],[1,304,320],[2,339,312]].map(([i,x,y])=>F({id:"seat-stool-"+i,label:"Sit on kitchen stool "+(i+1),box:F([x-17,y-11,x+17,y+20]),route:"lounge-seats",target:"stool-"+i,stoolIndex:i}))
]);
// Exact original focus order. The five source actions use dedicated owner
// entry points, not a synthetic pointer event or a fabricated hit.
export const NATIVE_SEAT_MEDIA_KEYBOARD_TARGETS=F([...NATIVE_SEAT_KEYBOARD_TARGETS.slice(0,4),...NATIVE_MEDIA_KEYBOARD_TARGETS,...NATIVE_SEAT_KEYBOARD_TARGETS.slice(4)]);
export const NATIVE_LOUNGE_KEYBOARD_TARGETS=F([
 F({id:"left-speaker",label:"Play guitar riff on left speaker",box:F([207,409,237,453]),route:"media",target:"left-speaker"}),
 F({id:"right-speaker",label:"Play guitar riff on right speaker",box:F([293,394,312,437]),route:"media",target:"right-speaker"}),
 ...mugs.map(m=>F({id:"mug-"+m.name,label:"Drink from the "+m.name+" coffee mug",box:F([...m.box]),point:F([...m.center]),route:"mugs",target:"mug-"+m.name})),
 F({id:"pet-cat",label:"Sit beside and pet the cat",box:F([403,365,425,410]),point:F([412,402]),route:"cat",target:"pet-cat"})
]);
export const NATIVE_ALL_KEYBOARD_TARGETS=F([...NATIVE_SEAT_KEYBOARD_TARGETS.slice(0,4),NATIVE_MEDIA_KEYBOARD_TARGETS[0],...NATIVE_LOUNGE_KEYBOARD_TARGETS.slice(0,2),NATIVE_MEDIA_KEYBOARD_TARGETS[1],...NATIVE_SEAT_KEYBOARD_TARGETS.slice(4),...NATIVE_LOUNGE_KEYBOARD_TARGETS.slice(2)]);
export function sourceKeyboardSeat(id,map){
 const q=NATIVE_SEAT_KEYBOARD_TARGETS.find(r=>r.id===id);
 if(!q)return null;
 if(q.seatIndex!==undefined){if(q.seatIndex===3&&!map.gardenSeat)return null;return seats[q.seatIndex];}
 const row=map.stools?.find(s=>s.i===q.stoolIndex);if(!row)return null;
 return F({...row.seat,kitchenStool:q.stoolIndex});
}
export function mountNativeMediaKeyboardFocus(port,admitted){
 const rows=[];let locked=true,closed=false;
 function sync(){const pressed=port.pressed();const b=rows.find(r=>r.target.id==="tv-power")?.button;if(b&&(pressed==="true"||pressed==="false")&&b.getAttribute("aria-pressed")!==pressed)b.setAttribute("aria-pressed",pressed);}
 for(const target of port.targets){const button=document.createElement("button");button.type="button";button.className="world-cat-action";button.setAttribute("aria-label",target.label);button.disabled=true;button.style.visibility="hidden";const deregister=port.register(target.id,button);
  const click=e=>{if(!closed&&!locked&&!button.disabled&&e.isTrusted===true&&e.detail===0&&document.activeElement===button&&admitted()){e.stopPropagation();port.activate(e,target.id);}};
  button.addEventListener("click",click);document.body.append(button);rows.push({button,target,click,deregister});
 }
 sync();
 function lock(){locked=true;for(const r of rows)r.button.disabled=true;return true;}
 function layout(g){if(!locked||closed||!g||![g.left,g.top,g.unit].every(Number.isFinite)||g.unit<=0)return false;for(const {button,target} of rows){const [l,t,r,b]=target.box;Object.assign(button.style,{left:g.left+l*g.unit+"px",top:g.top+t*g.unit+"px",width:(r-l)*g.unit+"px",height:(b-t)*g.unit+"px",visibility:""});}return true;}
 function release(){if(closed||!locked)return false;sync();for(const r of rows)r.button.disabled=false;locked=false;return true;}
 function dispose(){if(closed)return;lock();closed=true;for(const r of rows){r.deregister();r.button.removeEventListener("click",r.click);r.button.remove();}}
 return F({lock,layout,release,dispose,sync});
}

// Original two media focus labels and artwork rectangles; keyboard uses
// the native owner route and its verified source hit, never a pointer event.
const F=Object.freeze;
export const NATIVE_MEDIA_KEYBOARD_TARGETS=F([
 F({id:"tv-power",label:"Toggle TV power",box:F([227,381,293,440]),point:F([266,411]),route:"media",target:"tv-power"}),
 F({id:"wii",label:"Load Wii disc and play bowling",box:F([242,452,273,471]),point:F([259,458]),route:"lounge-seats",target:"wii"})
]);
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

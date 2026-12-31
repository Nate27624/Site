// Authored kitchen interaction law, driven only by the unified room clock.
// The textures are offline native source poses, not live nested canvases.
import {panSpecs} from '../../src/rooms/kitchen/bistro-art-data.js';
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{const u=clamp(x);return u*u*(3-2*u);};
export function fridgeProgress(action,t,still=false){
 const age=t-action.at;if(still)return action.to;
 if(action.to===1&&age>3.3)return 1-smooth((age-3.3)/.72);
 return action.from+(action.to-action.from)*smooth(age/(action.to?.65:.55));
}
export function panAngle(age,i,still=false){
 return !still&&age>0&&age<3?(i%2?-1:1)*14.2*Math.sin(age*9.2)*Math.exp(-1.57*age):0;
}
export const kitchenPanIds=panSpecs.map((_,i)=>"kitchen-pan-"+i);
export const kitchenActorIds=[...kitchenPanIds,"kitchen-fridge"];
export function panMotionBounds(box,pivot,before,after){
 const [x,y,w,h]=box,px=x+pivot[0]*w,py=y+pivot[1]*h;
 let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
 for(const degrees of [before,after]){const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  for(const [u,v]of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]]){
   const xx=px+(u-px)*c-(v-py)*s,yy=py+(u-px)*s+(v-py)*c;l=Math.min(l,xx);t=Math.min(t,yy);r=Math.max(r,xx);b=Math.max(b,yy);
  }}
 return [l-2,t-2,r-l+4,b-t+4];
}
export function createKitchenActors(meta){
 let door={at:-50,from:0,to:0},pans=panSpecs.map(()=>-50),serial=0;
 const inside=(x,y,[l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b;
 function toggle(t,still){const from=fridgeProgress(door,t,still),closing=door.to===1&&(still||t-door.at<3.3);door={at:t,from,to:closing?0:1};serial++;}
 function swing(i,t){pans[i]=t;serial++;}
 function hit(x,y,t,still){const [l,v,w,h]=meta.projection,ax=42+(x-l)*488/w,ay=118+(y-v)*388/h;
  for(const [i,[cx,cy,rx,ry,top]] of panSpecs.entries())if(inside(ax,ay,[cx-rx-2,top,cx+rx+2,cy+ry+3]))return "kitchen-pan-"+i;
  if(inside(ax,ay,[431,274,505,391])||inside(ax,ay,[477,391,505,423])||inside(ax,ay,[505,284,521,379])&&fridgeProgress(door,t,still)>.7)return "kitchen-fridge";
  return null;
 }
 return {
  toggle,swing,hit,
  action(x,y,t,still){const target=hit(x,y,t,still);if(!target)return false;if(target==="kitchen-fridge")toggle(t,still);else swing(Number(target.slice(12)),t);return true;},
  update(t,still){const progress=fridgeProgress(door,t,still);return {progress,cell:Math.round(progress*32),angles:pans.map((at,i)=>panAngle(t-at,i,still)),serial};}
 };
}
export function paintKitchenActor(ctx,sprites,meta,id,state,box){
 if(id==="kitchen-fridge"){
  if(state.cell===0)return 0;
  ctx.drawImage(sprites.kitchenFridge,...meta.fridge.entries[state.cell].cell,...box);return 1;
 }
 const i=Number(id.slice(12)),entry=meta.pans[i].entries[0],[x,y,w,h]=box;
 const px=x+entry.pivot[0]*w,py=y+entry.pivot[1]*h,angle=state.angles[i];
 ctx.save();ctx.translate(px,py);ctx.rotate(angle*Math.PI/180);ctx.translate(-px,-py);
 ctx.drawImage(sprites[id],...entry.cell,...box);ctx.restore();return 1;
}

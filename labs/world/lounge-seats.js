// Register all seat actions against offline authored silhouettes, never a
// rectangular approximation of a nearby object or a GPU alpha readback.
import {cushionAt,beanbagSeat,seats,wiiConsoleArea} from '../../src/player/interactions/seats.js';
import {spriteHit} from './sprite-hit.js';
export function createLoungeSeatTargets(map,masks,sit,playWii){
 const buttons=[];
 function hit(name,x,y,unit){
  const meta=map.mediaMasks[name];
  return spriteHit(masks[name],meta.size,meta.box,[x,y],unit);
 }
 function button(label,place){
  const el=document.createElement('button');el.type='button';el.className='world-cat-action';
  el.setAttribute('aria-label',label);el.addEventListener('click',()=>sit(place,[place.x,place.y]));
  document.body.append(el);buttons.push({el,area:place.area});
 }
 button('Sit on beanbag',beanbagSeat);
 button('Sit on sofa',cushionAt(seats[1].x,seats[1].y));
 if(map.stools)for(const s of map.stools)button('Sit on kitchen stool '+(s.i+1),{...s.seat,kitchenStool:s.i});
 if(map.gardenSeat)button('Sit in greenhouse',seats[3]);
 if(playWii){
  const el=document.createElement('button');el.type='button';el.className='world-cat-action';
  el.setAttribute('aria-label','Load Wii disc and play bowling');el.addEventListener('click',()=>playWii([258,463]));
  document.body.append(el);buttons.push({el,area:wiiConsoleArea});
 }
 return {
  action(x,y,unit,before){
   if(map.stools)for(const s of map.stools){const place={...s.seat,kitchenStool:s.i},[l,t,r,b]=place.area;
    if(x>=l&&x<=r&&y>=t&&y<=b&&hit("stool-"+s.i,x,y,unit)){sit(place,[x,y],before);return true;}
   }
   if(map.gardenSeat){const place=seats[3],[l,t,r,b]=place.area;
    if(x>=l&&x<=r&&y>=t&&y<=b&&hit("reading-chair",x,y,unit)){sit(place,[x,y],before);return true;}
   }
   if(playWii&&hit("lounge-wii-console",x,y,unit)){playWii([x,y]);return true;}
   const [l,t,r,b]=beanbagSeat.area;
   if(x>=l&&x<=r&&y>=t&&y<=b&&hit('lounge-beanbag',x,y,unit)){
    sit(beanbagSeat,[x,y]);return true;
   }
   if(hit('sofa',x,y,unit)&&!hit('coffee-table',x,y,unit)&&!hit('lounge-books',x,y,unit)){
    sit(cushionAt(x,y),[x,y]);return true;
   }
   return false;
  },
  resize(left,top,unit){
   for(const {el,area:[l,t,r,b]} of buttons)Object.assign(el.style,{
    left:(left+l*unit)+'px',top:(top+t*unit)+'px',width:(r-l)*unit+'px',height:(b-t)*unit+'px'
   });
  }
 };
}
// Native pressure envelope and warm shadow, applied only to the tiny seat
// contact region. The stationary reference fabric is never resampled/rebaked.
export function paintCushionContact(g,p,still){
 if(!p?.seatPoint||p.seatKind!=='sofa')return;
 const k=p.kind==='departing'?p.pressure:still?1:p.pressure;
 const load=Math.max(0,Math.min(1,(k-.48)/.21)),spring=Math.max(0,k-.69);
 if(!load)return;
 const pressure=load*(1+.65*Math.cos(18*spring)*Math.exp(-8*spring));
 g.save();g.translate(...p.seatPoint);g.scale(15+pressure*3,4.2+pressure);
 const shade=g.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,'#320f27d4');shade.addColorStop(.48,'#4c102986');shade.addColorStop(1,'#450c1a00');
 g.globalAlpha=Math.min(1,Math.max(0,(k-.2)*2));g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
}

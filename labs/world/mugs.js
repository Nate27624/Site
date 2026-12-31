import {mugs,mugPose} from './mug-motion.js';
import {spriteHit} from './sprite-hit.js';
import {drawHeading,drawHeadingFrame} from './player-atlas.js';
let grip,creases;
export function createWorldMugs(g,map,sprites,mask,reduce,{clock,begin,finish,fixed}){
 const meta=map.mediaMasks['coffee-table'],table=map.boxes['coffee-table'];
 let state=null,prior=null,buttons=[];
 function start(mug,previous){if(fixed)return false;state={mug,previous,start:clock(),still:reduce.matches};begin();return true;}
 if(!fixed)for(const mug of mugs){
  const b=document.createElement('button');b.type='button';b.className='world-cat-action';b.setAttribute('aria-label','Drink from the '+mug.name+' coffee mug');
  b.onclick=()=>start(mug,null);document.body.append(b);buttons.push([b,mug.box]);
 }
 return {
  action(x,y,u,previous){const mug=mugs.find(({box:[l,t,r,b]})=>x>=l&&x<=r&&y>=t&&y<=b);return !!mug&&spriteHit(mask,meta.size,table,[x,y],u)&&start(mug,previous);},
  resize(left,top,u){for(const [b,[l,t,r,d]] of buttons)Object.assign(b.style,{left:left+l*u+'px',top:top+t*u+'px',width:(r-l)*u+'px',height:(d-t)*u+'px'});},
  // Native sip stays active while the mouse stays within 19 CSS px of
  // the authored mug center, not the avatar's displaced drinking pose.
  keepsPointer(x,y,u){
   if(!state)return false;
   const [cx,cy]=state.mug.center;
   return Math.hypot(x-cx,y-cy)*u<19;
  },
  stop(){state=null;},
  update(t){
   if(!state){prior=null;return null;}
   const p=mugPose(state.mug,table,meta.size,map.mugs[state.mug.name].rear,t-state.start,state.still,state.previous);
   if(p.done){state=null;prior=null;finish(p.point,p.heading);return null;}
   prior=p;return p;
  },
  snapshot(){return prior;},
  paintTable(p){g.drawImage(sprites[p?.holding?'table-clean-'+p.name:'coffee-table'],...table);},
  paintPlayer(p,t){
   if(!p)return;
   if(p.contact>.65){
    drawHeadingFrame(g,sprites.headings,p.point,p.heading,true);
   }else drawHeading(g,sprites.headings,p.point,p.heading,t,!reduce.matches);
  },
  paintProps(p){paintMugProps(g,p,sprites);}

 };
}

// Source-only optional paint parts preserve the original order and literal
// paths; no new state/clock. Default all-path Canvas call remains identical.
const alternateMugPaths=new WeakMap();
function mugPaths(Path){
 const gripPath='M-2.5 .9Q-2.8-.7-1.4-1.2L-.4-1.1Q.1-2.3 1.1-1.7L1.7-.6Q2.8 0 2.2 1.2L1.5 2.1Q-.45 3.25-1.9 2Z';
 const creasePath='M.2-.8L.8.15M1.3-.5L1.75.35';
 if(Path===globalThis.Path2D)return {grip:grip??=new Path(gripPath),creases:creases??=new Path(creasePath)};
 let p=alternateMugPaths.get(Path);if(!p){p={grip:new Path(gripPath),creases:new Path(creasePath)};alternateMugPaths.set(Path,p);}return p;
}
export function paintMugProps(g,p,sprites,{Path=globalThis.Path2D,part="all"}={}){
 if(!["all","arm","cup","glove"].includes(part))throw Error("Unknown original mug painter part");
 if(!p?.reach)return;
 g.save();g.translate(p.left,p.top);g.lineCap=g.lineJoin='round';
 const [ax,ay,ex,ey,gx,gy]=p.arm;
 if(part==="all"||part==="arm"){
  g.beginPath();g.moveTo(ax,ay);g.quadraticCurveTo(ex,ey,gx,gy);g.strokeStyle='#282033';g.lineWidth=1.65;g.stroke();
 }
 const [x,y,w,h,a]=p.cup;
 if((part==="all"||part==="cup")&&p.holding){g.save();g.translate(x,y);g.rotate(a);g.drawImage(sprites['cup-'+p.name],-w/2,-h/2,w,h);g.restore();}
 if(part==="all"||part==="glove"){
  g.translate(gx,gy);g.rotate(a);g.scale(p.reach*.92,p.reach*.92);
  const {grip,creases}=mugPaths(Path);
  g.fillStyle='#fff6e7';g.strokeStyle='#39283a';g.lineWidth=.68;g.fill(grip);g.stroke(grip);
  g.strokeStyle='#ab9294';g.lineWidth=.38;g.stroke(creases);
 }
 g.restore();
}

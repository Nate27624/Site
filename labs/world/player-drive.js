// One world-space player pose. Reuse the original authored floor/footprint
// geometry and distance-sampled wheel cels; no DOM nodes or texture readback.
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {BASE_BOXES} from "../../src/engine/scene/scene-layout-model.js";
import {createBoxProjection,inside} from "../../src/engine/core/scene-space.js";
import {createContactModel} from "../../src/engine/scene/contact-query.js";
import {cartoonWheelPose,wheelTravelAngle} from "../../src/player/effects/trails.js";
import {drawHeading,headingFrame,playerBlink} from "./player-atlas.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=p=>p*p*(3-2*p);
const lerp=(a,b,t)=>a+(b-a)*t;
export function worldDriveGeometry(map) {
 const {surfaces,baseFootprints,layoutBases,railPaths}=createSceneGeometry(!!map.kitchenActors);
 const placed={...BASE_BOXES,...map.boxes};
 if(map.boxes["blossom-sway"])placed["blossom-tree"]=map.boxes["blossom-sway"];
 // The replacement swivel mesh uses a different art rectangle. Its old
 // physical footprint is the registered native chair footprint, not the mesh box.
 const footprints=baseFootprints.map(([id,p,front,z])=>{
  const b=layoutBases[id],q=placed[id];
  if(!b||!q)return [id,p,front,z];
  const {project,sy}=createBoxProjection(b,q);
  const points=p.map(project),delta=(front-Math.max(...p.map(v=>v[1])))*sy;
  return [id,points,Math.max(...points.map(v=>v[1]))+delta,z];
 });
 const rails=railPaths.map(({id,box,paths})=>{
  const b=box||layoutBases[id],q=placed[id]||b,{sx,sy,project}=createBoxProjection(b,q);
  return {id,width:Math.max(3,6*Math.min(sx,sy)),segments:paths.flatMap(path=>{
   const p=path.map(project);return p.slice(1).map((v,i)=>[p[i],v]);
  })};
 });
 return {surfaces,footprints,rails};
}
export function createWorldDrive(map){
 const geometry=worldDriveGeometry(map),snapshot=createContactModel(geometry).snapshot(()=>true);
 const treeFoot=geometry.footprints.find(p=>p[0]==="blossom-tree")?.[1];
 let last=null,contact=null,from=0,target=0,at=0,extension=0,angle=0,lastMove=-Infinity,energy=0;
 const wheelFrames=Array.from({length:8},(_,i)=>cartoonWheelPose(i*45));
 function reset(){last=contact=null;from=target=extension=angle=energy=0;lastMove=-Infinity;}
 return {
  surfaces:geometry.surfaces,reset,receiver:snapshot.receiver,
  onTreeFoot(point){return !!treeFoot&&inside(...point,treeFoot);},
  update(point,t,unit,animate){
   if(!point){reset();return null;}
   const [x,y]=point;
   const initial=!last,moved=initial||last.x!==x||last.y!==y;
   // Contact and projected shadow only depend on position, not frame rate.
   if(moved){
    const blocked=snapshot.blocked(x,y),id=blocked?null:snapshot.surface(x,y);
    let shadow=blocked?null:id?{x,y,id,dist:0}:snapshot.projection(x,y);
    if(shadow&&shadow.y>257&&shadow.y<431&&shadow.x<834){
     shadow.edge=Math.min(1,(834-shadow.x)/20);shadow.x=Math.min(816,shadow.x);
    }
    contact={id,blocked,shadow};
    if(last&&last.id&&id&&animate){
     const dx=(x-last.x)*unit,dy=(y-last.y)*unit;
     const speed=Math.hypot(dx,dy)/Math.max(8,(t-lastMove)*1000);
     angle=wheelTravelAngle(angle,dx,dy);
     energy=Math.min(1,.35+speed*.8);
    }else energy=0;
    last={x,y,id};lastMove=t;
   }
   const desired=contact.id?1:0;
   if(target!==desired){
    from=extension;target=desired;at=t;
    // First valid pointer pose must look complete, not perform a landing
    // animation from an invisible character.
    if(!animate||initial)extension=from=target;
   }
   extension=animate?lerp(from,target,smooth(clamp((t-at)/(target ? .30 : .21),0,1))):target;
   if(t-lastMove>=.14||!animate||!target)energy=0;
   return {contact:contact.id,blocked:contact.blocked,shadow:contact.shadow,extension,
    wheel:wheelFrames[Math.floor(((angle%360+360)%360)/45)],energy};
  }
 };
}
const locatorSamples=[[-7,-24],[0,-24],[7,-24],[-7,-18],[0,-18],[7,-18],[-7,-12],[0,-12],[7,-12]];
export function avatarMaskOverlap(mask,meta,point){
 if(!mask||!meta)return false;
 const [mw,mh]=meta.size,[x,y,w,h]=meta.box;
 let covered=0;
 for(const [dx,dy] of locatorSamples){
  const px=Math.floor((point[0]+dx-x)*mw/w),py=Math.floor((point[1]+dy-y)*mh/h);
  if(px>=0&&px<mw&&py>=0&&py<mh&&mask[py*mw+px]&&++covered>=2)return true;
 }
 return false;
}
export function driveDamage(shadow){
 if(!shadow)return null;
 const radius=Math.ceil(17*(1+shadow.dist/180))+2;
 return [shadow.x-radius,shadow.y-radius*.4-2,2*radius,radius*.8+4];
}
export function createFloorClip(surfaces){
 const path=new Path2D();
 for(const [,points] of surfaces){path.moveTo(...points[0]);for(let i=1;i<points.length;i++)path.lineTo(...points[i]);path.closePath();}
 return path;
}
export function paintDriveShadow(g,s,clip){
 if(!s)return;
 const radius=17*(1+s.dist/180);
 g.save();g.clip(clip);g.translate(s.x,s.y);g.scale(1,.4);
 const gradient=g.createRadialGradient(0,0,0,0,0,radius);
 gradient.addColorStop(0,`rgba(30,25,35,${Math.max(.25,.7-s.dist/190)*(s.edge??1)})`);
 gradient.addColorStop(.65,"rgba(35,29,39,.22)");gradient.addColorStop(1,"rgba(35,29,39,0)");
 g.fillStyle=gradient;g.fillRect(-radius,-radius,2*radius,2*radius);g.restore();
}
function rect(g,x,y,w,h,r,fill,stroke=null,line=1){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
 if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke();}
}
function wheel(g,x,y,heading,pose,side,extension){
 const dx=Math.cos(heading),dy=Math.sin(heading),perspective=.52+.48*Math.abs(dx),near=side<0?1-.16*Math.max(0,dx):1+.16*Math.min(0,dx);
 const {wheel,energy}=pose;
 // CSS stage override fixed left/right wheel positions. Retain those exact
 // two offset tires with the native facing-dependent perspective and tread.
 g.save();g.translate(x,y+lerp(-9,3,extension));g.globalAlpha*=Math.min(1,extension*2.8);
 g.scale(lerp(.55,1,extension),lerp(.15,1,extension));
 rect(g,-2.2,-13,4.4,8,1.4,"#91aca8","#253945");
 g.transform(1,Math.tan(16*Math.PI/180*dx*dy),0,1,0,0);
 g.scale(perspective*near*(1+(wheel.wide-1)*energy),near*(1+(wheel.tall-1)*energy));
 rect(g,-5.5,-9,11,11,4.2,"#526571","#253443",1.7);
 rect(g,-3.7,-2,7.4,2.5,1,"#293846");
 rect(g,-3.6,-7.7,6.6,1.1,.5,"#93a8aa");
 const baseAlpha=g.globalAlpha;
 g.globalAlpha=baseAlpha*Math.abs(dx);
 g.save();g.translate(0,-3.7);g.rotate(wheel.rotation*Math.PI/180);
 g.beginPath();g.arc(0,0,3,0,2*Math.PI);g.fillStyle="#d4e5da";g.fill();g.strokeStyle="#273b47";g.lineWidth=1;g.stroke();
 g.fillStyle="#4a626d";g.fillRect(-.45,-2,.9,4);g.fillRect(-2,-.45,4,.9);g.restore();
 g.globalAlpha=baseAlpha*(1-Math.abs(dx));g.fillStyle="#a5b7b4";
 for(let i=0;i<3;i++)g.fillRect(-3.2,-6+i*2.2+(wheel.tread%2)*.5,6.4,.8);
 g.restore();
}
function paintPartialJet(g,point,alpha){
 if(alpha<=0)return;
 g.save();g.globalAlpha*=alpha;
 // Registration and colors match the authored CSS jet and the existing
 // flight atlas; only visible during the continuous roll/flight transition.
 const x=point[0]-15,y=point[1]-32;
 rect(g,x+6,y+27,21,6,3,"#98ffef","#257b77");
 g.beginPath();g.ellipse(x+16.5,y+34.1,17.5,1.6,0,0,2*Math.PI);g.strokeStyle="#489d9d";g.lineWidth=.85;g.stroke();
 g.restore();
}
export function paintDriveAvatar(g,sprites,point,heading,t,animate,pose){
 const extension=pose?.extension??0;
 if(extension<=.001){drawHeading(g,sprites.headings,point,heading,t,animate);return;}
 wheel(g,point[0]-7.5,point[1]-2,heading,pose,-1,extension);
 wheel(g,point[0]+7.5,point[1]-2,heading,pose,1,extension);
 paintPartialJet(g,point,1-extension);
 drawHeading(g,sprites.seated,point,heading,t,animate);
}

// Only exact paint inputs participate. Position/backing and active silhouettes
// are already part of the depth painter's separate mask key.
export function drivePaintKey(heading,t,animate,pose){
 const frame=headingFrame(heading,playerBlink(t,animate)),ext=pose?.extension??0;
 if(ext<=.001)return "flight:"+frame;
 return [frame,heading,ext,pose.wheel.frame,pose.energy].join(":");
}

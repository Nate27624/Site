// Same source-local painter order as the old split pond canvas, but it
// operates on the game's only context and consumes already-exported images.
import {drawKoiAtlas} from './koi-atlas.js';
import {paintKoi} from '../../src/rooms/pond/koi-motion.js';
import {forEachPondGlint,forEachPondRing,pondPelletPose} from '../../src/rooms/pond/pond-surface-motion.js';
import {pondWaterPath,pondRimClip} from '../../src/rooms/pond/pond-art.js';
export function createWorldPondPainter({orange,blue,lilies,orangeAtlas,blueAtlas,koiCompact}){
 const waterShape=pondWaterPath(),rim=pondRimClip(),fish=[orange,blue];
 function oval(g,x,y,rx,ry,fill,stroke,width=1){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
 }
 function feed(g,t,state,flying){
  for(const p of state.pellets){
   const pose=pondPelletPose(p,t,flying);if(!pose)continue;
   const {x,y}=pose;
   oval(g,x,y,p.size,flying?p.size*.94:1.1,'#cfaa6d','#644c43',.58);
   g.fillStyle='#f1d394';g.fillRect(x-.7,y-.68,.9,.7);
   if(!flying&&t-p.land<.5){
    const age=(t-p.land)*2;
    oval(g,x,y,2+7*age,.9+2.4*age,null,'rgba(184,239,225,'+(.45*(1-age))+')',.68);
   }
  }
  if(flying)return;
  for(const [x,y] of state.quiet)oval(g,x,y,7,2.6,null,'#b0ebda80',.7);
  for(const {x,y,t:at} of state.nips){
   const f=(t-at)/.62;
   oval(g,x,y,3+13*f,1.2+4*f,null,'rgba(183,241,230,'+(.62*(1-f))+')',.78);
   if(f<.6)oval(g,x+4*f,y-6*f,.82,1.05,'rgba(225,255,240,'+(.58*(1-f))+')');
  }
 }
 function surface(g,t,poses,state,still=false){
  g.save();g.translate(-75,-665);g.lineJoin='round';g.lineCap='round';
  g.clip(waterShape);g.clip(rim,'evenodd');
  forEachPondGlint(still?0:t,(x,y,xx,yy,alpha)=>{
   g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);
   g.strokeStyle='rgba(155,247,255,'+alpha+')';g.lineWidth=1;g.stroke();
  });
  poses.forEach((pose,i)=>{const atlas=i?blueAtlas:orangeAtlas;if(atlas)drawKoiAtlas(g,atlas,pose,koiCompact?.[i?"blue":"orange"]);else paintKoi(g,fish[i],pose);});
  forEachPondRing(still?0:t,(x,y,rx,ry,alpha)=>oval(g,x,y,rx,ry,null,'rgba(143,228,234,'+alpha+')',1));
  feed(g,t,state,false);
  g.drawImage(lilies,160,666);
  g.restore();
 }
 function flight(g,t,state){
  g.save();g.translate(-15,-605);g.lineJoin='round';g.lineCap='round';feed(g,t,state,true);g.restore();
 }
 return {surface,flight};
}

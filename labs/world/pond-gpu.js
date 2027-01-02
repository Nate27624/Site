// c75 pond state and exact source command descriptors. Renderer only; no runtime
// Canvas raster. Missing vector/shadow/clip capabilities MUST reject room enable.
import {createWorldPond} from './pond-simulation.js';
import {createPondAnimals} from './pond-animals.js';
import {drawKoiAtlas} from './koi-atlas.js';
import {createSpriteRecorder,spriteTokens} from './gpu-command-stream.js';
import {forEachPondGlint,forEachPondRing,pondPelletPose} from '../../src/rooms/pond/pond-surface-motion.js';
import {waterVertices} from '../../src/rooms/pond/pond-art.js';
import {glintOpacityBin,glintOpacity} from './pond-glint-batch.js';
const rimFootprint=[[[420,554.5],[427,551.6],2.8],[[415.4,562],[424.4,559.4],5.1],[[411.2,569.8],[421.9,567.2],5],[[407.4,577.8],[419.2,575],4.5],[[404.2,584.2],[416.4,582.5],3.9],[[400.7,590],[411,589.7],2.2]];
const rimLoop=[...rimFootprint.map(([[x,y],_,drop])=>[x-.65,y+drop]),...rimFootprint.map(([,land])=>land).reverse()].map(([x,y])=>[15+(x-12)*560/448,605+(y-484)*320/256]);
export const POND_TEXTURES=Object.freeze({orangeAtlas:[640,713],blueAtlas:[704,808],lilies:[360,108]});
const contains=([l,t,w,h],[x,y])=>x>=l&&x<=l+w&&y>=t&&y<=t+h;
const sourcePoint=([l,t,w,h],[x,y])=>[15+(x-l)*560/w,605+(y-t)*340/h];
const rectQuad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const affine=(box,w,h,x0=0,y0=0)=>[box[2]/w,0,0,box[3]/h,box[0]-x0*box[2]/w,box[1]-y0*box[3]/h];
const project=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
const worldPolygon=(matrix,list)=>list.map(([x,y])=>project(matrix,x,y));
function clipGroup(matrix,box,water=false){
 return {rect:box.slice(),intersection:water?[worldPolygon(matrix,waterVertices)]:[],subtract:water?[worldPolygon(matrix,rimLoop)]:[]};
}
function commandShape(kind,matrix,clip,style,shape){return {kind,matrix,clip,style,...shape}}
function quadSprite(key,width,height,box){return {key,source:[0,0,width,height],quad:rectQuad(box),alpha:1,parentLocal:null}}
function appendFeed(out,matrix,clip,t,state,flying){
 const ellipse=(x,y,rx,ry,fill,stroke,width=1)=>out.push(commandShape('native-ellipse',matrix,clip,{fill,stroke,width,alpha:1,lineJoin:'round',lineCap:'round'},{x,y,rx,ry}));
 for(const p of state.pellets){
  const pose=pondPelletPose(p,t,flying);if(!pose)continue;
  const {x,y}=pose;
  ellipse(x,y,p.size,flying?p.size*.94:1.1,'#cfaa6d','#644c43',.58);
  out.push(commandShape('native-rect',matrix,clip,{fill:'#f1d394',alpha:1},{rect:[x-.7,y-.68,.9,.7]}));
  if(!flying&&t-p.land<.5){const a=(t-p.land)*2;ellipse(x,y,2+7*a,.9+2.4*a,null,'rgba(184,239,225,'+(.45*(1-a))+')',.68)}
 }
 if(flying)return;
 for(const [x,y] of state.quiet)ellipse(x,y,7,2.6,null,'#b0ebda80',.7);
 for(const {x,y,t:at} of state.nips){
  const f=(t-at)/.62;
  ellipse(x,y,3+13*f,1.2+4*f,null,'rgba(183,241,230,'+(.62*(1-f))+')',.78);
  if(f<.6)ellipse(x+4*f,y-6*f,.82,1.05,'rgba(225,255,240,'+(.58*(1-f))+')');
 }
}
// This is the ordered original c75 painter, using its authored atlas,
// exact pose affine, glint opacity binning and exact vector source arguments.
export function pondSurfaceCommands(map,t,poses,state,still=false){
 const box=map.boxes['pond-surface'],matrix=affine(box,470,130,75,665),clip=clipGroup(matrix,box,true),out=[];
 const buckets=Array.from({length:16},()=>[]);
 forEachPondGlint(still?0:t,(x,y,xx,yy,alpha)=>buckets[glintOpacityBin(alpha)].push([x,y,xx,yy]));
 for(let i=0;i<16;i++)if(buckets[i].length)out.push(commandShape('native-stroke-group',matrix,clip,{stroke:'rgba(155,247,255,'+glintOpacity(i)+')',width:1,alpha:1,lineJoin:'round',lineCap:'round',union:'one-native-path'}, {segments:buckets[i]}));
 const tokens=spriteTokens(POND_TEXTURES);
 for(const [i,pose] of poses.entries()){
  const key=i?'blueAtlas':'orangeAtlas',rec=createSpriteRecorder(tokens);
  rec.translate(matrix[4],matrix[5]);rec.scale(matrix[0],matrix[3]);
  // Actual c75 koi painter is pure affine drawing. It sets three native
  // shadow properties. Engine MUST implement this destination-device-space
  // blur, before source sprite composition, not silently drop it.
  drawKoiAtlas(rec,tokens[key],pose,map.koiCompact?.[i?'blue':'orange']);
  const commands=rec.finish();
  if(commands.length!==1||rec.shadowColor!=='#042e52a0'||rec.shadowOffsetY!==3||rec.shadowBlur!==3)throw Error('Unexpected native koi painter');
  // A shadow descriptor retains original image/quad, clip and native parameters.
  // GPU shader/filter must be qualified against actual native coverage; no CPU upload.
  out.push({kind:'native-sprite-shadow',...commands[0],clip,shadow:{color:'#042e52a0',offset:[0,3],blur:3,units:'destination-canvas-pixels'},sourceSpriteFollows:true});
  out.push({kind:'clipped-sprite',...commands[0],clip});
 }
 forEachPondRing(still?0:t,(x,y,rx,ry,alpha)=>out.push(commandShape('native-ellipse',matrix,clip,{fill:null,stroke:'rgba(143,228,234,'+alpha+')',width:1,alpha:1,lineJoin:'round',lineCap:'round'},{x,y,rx,ry})));
 appendFeed(out,matrix,clip,t,state,false);
 const rec=createSpriteRecorder(tokens);
 rec.translate(matrix[4],matrix[5]);rec.scale(matrix[0],matrix[3]);rec.drawImage(tokens.lilies,160,666);
 out.push({kind:'clipped-sprite',...rec.finish()[0],clip});
 return out;
}
export function pondFlightCommands(map,t,state){
 const box=map.boxes['pond-flight'],matrix=affine(box,560,340,15,605),clip=clipGroup(matrix,box),out=[];
 appendFeed(out,matrix,clip,t,state,true);return out;
}
// Actor update and original interaction ownership. Shared frontmost dispatcher
// must resolve the preceding c75 owners (modal, dog, desk, media/printer/mailbox/
// mugs/cat/lounge/kitchen) before calling ownerAt; later scope/city/orrery/journal
// get only unhandled events. Exact inclusive hit boxes and authentic byte-mask.
// Trusted primary completion, cancellation and dynamic ownership enforced by
// common engine. This state module does not create competing listeners/RAF.
export function createPondGpuState(map,mask,bankBox){
 const pond=createWorldPond(mask,bankBox),animals=createPondAnimals();
 let render=null,pending=null,last=null,revision=0,applied=-1;
 function ownerAt(point,{earlierOwner=null,modal=false}={}){
  if(modal||earlierOwner)return null;
  if(contains(map.boxes['frog-hit'],point))return 'frog';
  if(contains(map.boxes['turtle-hit'],point))return 'turtle';
  if(pond.canFeed(...sourcePoint(map.boxes['pond-flight'],point)))return 'pond';
  return null;
 }
 function activateOwned(owner,point,t,{trusted,primary,visible,reduced=false,earlierOwner=null,modal=false}={}){
  if(!trusted||!primary||!visible||ownerAt(point,{earlierOwner,modal})!==owner)return false;
  let accepted=false;
  if(owner==='frog'){animals.jump(t,reduced);accepted=true} // original hit stays consumed after leap.
  else if(owner==='turtle'){animals.toggle(t,reduced);accepted=true}
  else if(owner==='pond'){accepted=pond.feed(...sourcePoint(map.boxes['pond-flight'],point),t,{still:reduced})}
  if(accepted)revision++;return accepted;
 }
 function activateAccessible(owner,t,{visible,reduced=false}={}){
  if(!visible)return false;
  if(owner==='frog'){animals.jump(t,reduced);revision++;return true}
  if(owner==='turtle'){animals.toggle(t,reduced);revision++;return true}
  return false;
 }
 // Keep original fish integration, pellet/nip and animal state on every
 // fixed simulation step. The detached IR is generated only when requested
 // for the latest step, never by running simulation a second time.
 function advanceState({time,visible=true,reduced=false}){
  if(!visible){render=pending=last=null;return null}
  if(!Number.isFinite(time))throw Error('Invalid shared time');
  if(last&&time===last.time&&reduced===last.reduced&&applied===revision)return pending;
  const poses=pond.update(time,{still:reduced}),actors=animals.update(time);
  pending=Object.freeze({actors,poses,time,reduced});render=null;
  last={time,reduced};applied=revision;return pending;
 }
 function captureCurrent(){
  if(!pending)return null;
  if(applied!==revision)throw Error('Pond input changed before next fixed step');
  if(!render){
   const {time,poses,actors,reduced}=pending,state=pond.paintState;
   render=Object.freeze({surface:pondSurfaceCommands(map,time,poses,state,reduced),flight:pondFlightCommands(map,time,state),actors,poses,time,reduced});
  }
  return render;
 }
 function update(input){return advanceState(input)?captureCurrent():null;}
 return {ownerAt,activateOwned,activateAccessible,update,advanceState,captureCurrent,snapshot:t=>({pond:pond.snapshot(t),animals:pending?.actors??null})};
}
export function staticShoreSprites(map,actors,size){
 if(actors.turtle.active)throw Error('HOLD native turtle articulation requires exact vector path renderer');
 if(actors.frog.active)throw Error('HOLD native frog flight/splash requires exact vector path renderer');
 const frog=actors.frog.state==='perched'?'frogPerched':'frogRock',turtle=actors.turtle.target?'turtlePosed':'turtleBank';
 if(!size[frog]||!size[turtle])throw Error('Missing authored animal texture');
 return {frog:quadSprite(frog,...size[frog],map.boxes.frog),turtle:quadSprite(turtle,...size[turtle],map.boxes.turtle)};
}

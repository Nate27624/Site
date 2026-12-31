// Internal c75 portal candidate only. Art/geometry from verified native capture.
import {paintPortalOpening,portalPull} from "./portal-vortex.js";
import {drawNativePortalThreshold,drawNativePassage,createPassageClock,thresholdPulse} from "./native-portal-passage.js";
const OPENING="M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z";
export const PORTAL_DOOR=Object.freeze([419.828125,199.796875,70.3125,131.84375]);
export const PORTAL_SOURCE_BOX=Object.freeze([396.578125,172.5,107.5,174.234375]);
export const PORTAL_THRESHOLD=Object.freeze([365,151,184,225]);
export const PORTAL_STONE=Object.freeze([398.1762325538595,254.49510013125837,14.999574951465675,47.99910848864782]);
export const PORTAL_CENTER=Object.freeze([PORTAL_DOOR[0]+PORTAL_DOOR[2]/2,PORTAL_DOOR[1]+PORTAL_DOOR[3]/2]);
export const PORTAL_OPENING=Object.freeze([PORTAL_SOURCE_BOX[0]+36*PORTAL_SOURCE_BOX[2]/185,PORTAL_SOURCE_BOX[1]+44*PORTAL_SOURCE_BOX[3]/300,111*PORTAL_SOURCE_BOX[2]/185,239*PORTAL_SOURCE_BOX[3]/300]);
const contains=([l,t,w,h],[x,y],strict=false)=>strict?x>l&&x<l+w&&y>t&&y<t+h:x>=l&&x<=l+w&&y>=t&&y<=t+h;
export const portalHit=(point,stoneOnly=false)=>contains(PORTAL_STONE,point,true)||(!stoneOnly&&contains(PORTAL_DOOR,point));
// Native raster sizes: keep original 185x300 source, draw only owned 111x239 interior.
export function createNativePortal(manifest,{allocate=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;},passageProbe=false}={}){
 const equal=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
 if(manifest.capture!==18298174864||!equal(manifest.opening,PORTAL_SOURCE_BOX)||!equal(manifest.threshold,PORTAL_THRESHOLD)||!equal(manifest.stone,PORTAL_STONE)||!equal(manifest.door,PORTAL_DOOR))throw Error("Unverified portal manifest");
 const passage=createPassageClock(PORTAL_CENTER);
 let vortex=null,threshold=null,night=null,vkey=null,pkey=null,openingAt=-Infinity,thresholdAt=-Infinity,openingPath=null,lastPull=0;
 let opened=0,vpaints=0,tpaints=0,npaints=0,pose=null;
 const done=c=>{if(c)c.width=c.height=1;return null};
 const release=()=>{vortex=done(vortex);threshold=done(threshold);night=done(night);vkey=pkey=null;};
 function enter(wall,room,point,still){
   if(still)return false;
   openingAt=wall;thresholdAt=room;opened++;
   if(passageProbe)passage.enter(wall,room,[PORTAL_CENTER[0]-point[0],PORTAL_CENTER[1]-point[1]],false);
   return true;
 }
 function update(wall,room,still){
   if(still){openingAt=thresholdAt=-Infinity;}
   const age=wall-openingAt,acting=age>=0&&age<2,pull=still?0:portalPull(age);
   // Native kitchen motion uses wall clock and 24Hz acting/30Hz ambient.
   const slot=still?0:Math.floor(wall*(acting?24:30));
   const key=still?"still":`${acting}:${slot}`;
   const thresholdAge=room-thresholdAt,pulse=still?0:thresholdPulse(thresholdAge);
   const damage=[];
   if(vkey!==key){
     vortex??=allocate(185,300);const g=vortex.getContext("2d");
     g.resetTransform();g.clearRect(0,0,185,300);g.setTransform(1,0,0,1,-828,-315);
     openingPath??=new Path2D(OPENING);paintPortalOpening(g,openingPath,still?0:wall,pull);lastPull=pull;vkey=key;vpaints++;damage.push(PORTAL_OPENING);
   }
   if(pkey!==pulse){
     threshold??=allocate(184,225);const g=threshold.getContext("2d");
     g.resetTransform();g.clearRect(0,0,184,225);g.lineCap=g.lineJoin="round";drawNativePortalThreshold(g,still?100:thresholdAge);
     pkey=pulse;tpaints++;damage.push(PORTAL_THRESHOLD);
   }
   pose=passageProbe?passage.update(wall,room,still):null;
   if(pose?.damage)damage.push(pose.damage);
   if(pose?.passage){
     night??=allocate(1344,756);const g=night.getContext("2d");g.resetTransform();g.clearRect(0,0,1344,756);
     // 'lighter' must operate on transparent native scratch, not scene pixels.
     drawNativePassage(g,pose.passage,wall);npaints++;
   }else night=done(night);
   return damage;
 }
 return {enter,update,release,paintOpening(g){if(!vortex)return 0;g.drawImage(vortex,36,44,111,239,...PORTAL_OPENING);return 1;},
   paintThreshold(g){if(!threshold)return 0;g.drawImage(threshold,...PORTAL_THRESHOLD);return 1;},
   paintPassage(g){if(!night)return 0;g.drawImage(night,0,0);return 1;},
   snapshot(){return {opened,vpaints,tpaints,npaints,passageProbe,passageQualified:false,flightQualified:false,active:!!pose?.active,
      flightModel:pose?.flight??null,pulse:pkey,pull:lastPull,vortexKey:vkey,scratchPixels:(vortex?185*300:0)+(threshold?184*225:0)+(night?1344*756:0)};}};
}

// Fixed source-world grid and exact existing dense atlas space. No new GPU
// texture or projected target, and no increase to the current projected cap.
import {CRT_MAX_PROJECTION,planPersistentCRT} from "./native-persistent-screen-batch.js";
import {PROJECTED_TARGET_LIMITS,planProjectedTarget} from "./native-projected-actor-owner.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD printer fixed grid: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const PRINTER_BOX=F([974.984375,577,81,105]),PRINTER_MASK_SHA="f46cdd05700f6f5652e62dc0fa3ec4ce49492e2477d8bea98027e9f9feba611a";
export const CHAMBER=F([983,605,42,35]),TRACK=F([990,640,30,10]),LAMP=F([1018,659,5,4]);
export const TRACK_ATLAS=F([180,60]),LAMP_ATLAS=F([10,4]);
export const PRINTER_GRID_CAP=F({chamberPixels:1470,chamberBytes:5880,trackPixels:10800,lampPixels:40,immutableUploadPixels:10840,immutableUploadBytes:43360,atlasAllocationChange:0,projectedPixels:20000,projectedBytes:80000});
const reserve=([x,y,w,h])=>F({page:1,x,y,width:w,height:h});
export const PRINTER_GRID_RESERVATIONS=F({chamber:reserve([1430,2503,46,39]),track:reserve([1476,2503,184,64]),lamp:reserve([1660,2503,14,8])});
export const PRINTER_GRID_SLOTS=F(Object.fromEntries(Object.entries(PRINTER_GRID_RESERVATIONS).map(([k,r])=>[k,F({...r,x:r.x+2,y:r.y+2,width:r.width-4,height:r.height-4})])));
const dog=[reserve([1278,2503,84,69]),reserve([1362,2503,68,52])];
const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export function verifyPrinterGridAtlas(atlas,map){
 need(eq(map?.boxes?.printer,PRINTER_BOX)&&eq(map?.printerMask?.size,[81,105])&&map.printerMask.sha256===PRINTER_MASK_SHA,"Exact canonical printer support");
 need(atlas?.locations?.size===55&&atlas.pages?.length===2&&atlas.pixels===17777160&&atlas.pages[1]?.width===1910&&atlas.pages[1]?.height===2846,"Exact actual dense immutable page");
 const page=atlas.pages[1],rs=[...Object.values(PRINTER_GRID_RESERVATIONS),...dog];
 for(const r of rs){need(r.x>=0&&r.y>=0&&r.x+r.width<=page.width&&r.y+r.height<=page.height,"Reservation outside dense atlas");for(const s of page.slots.values())need(!overlap(r,s),"Reservation overlaps immutable source");}
 for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++)need(!overlap(rs[i],rs[j]),"Printer/dog reservation overlap");
 need(eq([PRINTER_GRID_SLOTS.chamber.width,PRINTER_GRID_SLOTS.chamber.height],CHAMBER.slice(2))&&eq([PRINTER_GRID_SLOTS.track.width,PRINTER_GRID_SLOTS.track.height],TRACK_ATLAS)&&eq([PRINTER_GRID_SLOTS.lamp.width,PRINTER_GRID_SLOTS.lamp.height],LAMP_ATLAS),"Exact grid slot dimensions");
 return PRINTER_GRID_SLOTS;
}
const extent=(w,h,p)=>planProjectedTarget([0,0,w,h],p,{maxWorldWidth:w,maxWorldHeight:h,apron:2,maxDim:PROJECTED_TARGET_LIMITS.maxDim,maxTargetPixels:PROJECTED_TARGET_LIMITS.maxTargetPixels}).pixels;
export function printerGridBudget(projection){
 need(projection?.length===4&&projection[0]>0&&projection[1]>0&&projection[0]<=CRT_MAX_PROJECTION+1e-12&&projection[1]<=CRT_MAX_PROJECTION+1e-12,"Exact capped view");
 const crt=planPersistentCRT(projection).pixels,cat=extent(64,64,projection)+extent(44,44,projection),mug=extent(32,48,projection)+extent(12,12,projection),wii=extent(40,40,projection),worst=crt+Math.max(cat,mug,wii)+PRINTER_GRID_CAP.chamberPixels;
 need(worst<=PROJECTED_TARGET_LIMITS.maxResidentPixels&&worst*4<=PROJECTED_TARGET_LIMITS.maxUploadBytesPerFrame,"Printer projected aggregate exceeded");
 return F({crt,cat,mug,wii,worst,bytes:worst*4,margin:PROJECTED_TARGET_LIMITS.maxResidentPixels-worst});
}
export function printerTrackCell(layer){need(Number.isSafeInteger(layer)&&layer>=1&&layer<=36,"Original discrete layer");const i=layer-1;return F([i%6*30,Math.floor(i/6)*10,30,10]);}
export const printerLampCell=done=>F([done?5:0,0,5,4]);

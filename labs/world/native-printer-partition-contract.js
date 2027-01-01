// Separate original printer feasibility: exact projected static per-layer
// source slices and dynamic head/rail band. No renderer or actual writer.
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {CRT_MAX_PROJECTION,planPersistentCRT} from "./native-persistent-screen-batch.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD exact printer partition: "+m);};
export const PRINT_PARTS=F(["model","motion","reflection","track","lamp"]);
const staticBounds=F({model:F([360,117,398,150]),reflection:F([351,109,405,158]),track:F([359,158,399,172]),lamp:F([396,184,402,190])});
const dims=F({model:F([38,33]),motion:F([49,17]),reflection:F([54,49]),track:F([40,14]),lamp:F([6,6])});
const size=(w,h)=>[w*81/106,h*105/148];
export function partitionPlan(part,map,descriptor,projection){
 need(PRINT_PARTS.includes(part)&&JSON.stringify(map?.boxes?.printer)==="[974.984375,577,81,105]"&&descriptor&&Number.isFinite(descriptor.height)&&descriptor.height>=18&&descriptor.height<=26&&Number.isSafeInteger(descriptor.steps)&&Number.isSafeInteger(descriptor.layer)&&descriptor.layer>=1&&descriptor.layer<=descriptor.steps&&typeof descriptor.done==="boolean","Exact source support/state");
 const headY=descriptor.done?126:Math.max(124,146-(descriptor.layer/descriptor.steps)*descriptor.height-1.6);
 // Conservative original head/rail: ring radius5.2, cap1.45,
 // active head range379±8.7, done head397, bar slope .13.
 const bounds=part==="motion"?[354,headY-11,403,headY+6]:staticBounds[part];
 const [x,y,w,h]=map.boxes.printer,toX=v=>x+(v-340)*w/106,toY=v=>y+(v-69)*h/148,[mw,mh]=size(...dims[part]);
 const p=planProjectedTarget([toX(bounds[0]),toY(bounds[1]),toX(bounds[2]),toY(bounds[3])],projection,{maxWorldWidth:mw,maxWorldHeight:mh,apron:2,maxDim:128,maxTargetPixels:12288});
 if(part==="motion")need(p.pixels<=1232,"Exact dynamic projected spare exceeded");
 return F({...p,part,bounds:F(bounds.slice())});
}
const maxRect=(part)=>[Math.ceil(size(...dims[part])[0]*CRT_MAX_PROJECTION)+5,Math.ceil(size(...dims[part])[1]*CRT_MAX_PROJECTION)+5];
const cap=Object.fromEntries(PRINT_PARTS.map(k=>[k,F(maxRect(k))]));
export const PARTITION_MAX=F(cap);
export function partitionBudget(map){
 const d={height:26,steps:36,layer:1,done:false},q=[CRT_MAX_PROJECTION,CRT_MAX_PROJECTION,0,0],p=partitionPlan("motion",map,d,q),crt=planPersistentCRT(q).pixels;
 const n=(w,h)=>(Math.ceil(w*CRT_MAX_PROJECTION)+5)*(Math.ceil(h*CRT_MAX_PROJECTION)+5),cat=n(64,64)+n(44,44);
 need(p.pixels+crt+cat<=PROJECTED_TARGET_LIMITS.maxResidentPixels&&(p.pixels+crt+cat)*4<=PROJECTED_TARGET_LIMITS.maxUploadBytesPerFrame,"Current aggregate cap exceeded");
 return F({pixels:p.pixels+crt+cat,bytes:(p.pixels+crt+cat)*4,motion:p.pixels,remaining:PROJECTED_TARGET_LIMITS.maxResidentPixels-p.pixels-crt-cat});
}
const reg=(x,y,cols,rows,k)=>F({x,y,cols,rows,width:cols*(cap[k][0]+4),height:rows*(cap[k][1]+4)});
export const PARTITION_RESERVATIONS=F({model:reg(1430,2503,6,6,"model"),track:reg(1724,2503,3,12,"track"),reflection:reg(1430,2780,1,1,"reflection"),motion:reg(1495,2780,1,1,"motion"),lamp:reg(1555,2780,2,1,"lamp")});
const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export function verifyPartitionAtlas(atlas){
 need(atlas?.locations?.size===55&&atlas.pages?.length===2&&atlas.pixels===17777160&&atlas.pages[1]?.width===1910&&atlas.pages[1]?.height===2846,"Exact dense existing page");
 const dog=[{x:1278,y:2503,width:84,height:69},{x:1362,y:2503,width:68,height:52}],r=[...Object.values(PARTITION_RESERVATIONS),...dog];
 for(let i=0;i<r.length;i++){const a=r[i];need(a.x+a.width<=1910&&a.y+a.height<=2846,"Reservation out of bounds");for(const s of atlas.pages[1].slots.values())need(!overlap(a,s),"Immutable source overlap");for(let j=i+1;j<r.length;j++)need(!overlap(a,r[j]),"Part/dog overlap");}
 return true;
}
export function partitionSlot(k,descriptor){
 const row=PARTITION_RESERVATIONS[k],i=k==="model"||k==="track"?descriptor.layer-1:k==="lamp"&&descriptor.done?1:0,w=cap[k][0]+4,h=cap[k][1]+4;
 need(row&&Number.isSafeInteger(i)&&i>=0&&i<row.cols*row.rows,"Original finite partition cell");
 return [row.x+(i%row.cols)*w+2,row.y+Math.floor(i/row.cols)*h+2];
}

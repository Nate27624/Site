import {snapWorldBand} from './band-projection.js';
export const presentationGroups=Object.freeze([
 {kind:'same-box',ids:['lounge-media-bay','lounge-wii-console','lounge-snes-console']},
 {kind:'same-box',ids:['lectern','open-journal']},
 {kind:'same-box',ids:['garden-table','tea-light']},
 {kind:'same-box',ids:['crystal-cabinet','cabinet-drawer-0','cabinet-drawer-1']},
 {kind:'same-box',ids:['mail-post','mail-garden','mailbox','mail-door','mail-flag','mail-letter']},
 {kind:'world',ids:['server-rack','lab-shelf','lab-vials','lab-displays','lab-scope']},
 {kind:'world',ids:['lab-bin','lab-shadow','lab-drawers','lab-bench','lab-tools','lab-ivy','lab-gear','lab-planter','lab-puppy']}
]);
const geometry=['left','top','width','height','transform','transformOrigin'];
export const surfaceSignature=c=>[c.width,c.height,c.className,...geometry.map(k=>c.style[k]),...['zIndex','filter','mixBlendMode','animation','clipPath','maskImage','visibility','display','imageRendering'].map(k=>c.style[k])].join('|');
const identity=t=>t==='none'||t==='matrix(1, 0, 0, 1, 0, 0)';
const normal=(s)=>s.opacity==='1'&&s.filter==='none'&&s.mixBlendMode==='normal'&&
 s.animationName==='none'&&s.clipPath==='none'&&s.maskImage==='none';
export function captureStacking(stage){
 // A hidden intermediate element is still a barrier: revealing it later
 // must not move a precomposed band through its z position.
 return [...stage.children].map(el=>{
  const s=getComputedStyle(el);
  return {el,z:s.zIndex==='auto'?0:Number(s.zIndex)};
 });
}
export function planPresentationBand({stage,group,stacking,dpr}){
 if(group.members.some(o=>!o||o.c.hidden||!Number.isFinite(o.painted)))return null;
 const entries=group.members.map(o=>({o,style:getComputedStyle(o.c)}));
 if(entries.some(({o,style})=>o.c.parentElement!==stage||!normal(style)||!Number.isFinite(Number(style.zIndex))))return null;
 entries.sort((a,b)=>Number(a.style.zIndex)-Number(b.style.zIndex));
 const zs=entries.map(e=>Number(e.style.zIndex)),zMin=zs[0],zMax=zs.at(-1);
 if(zMin>=zMax||new Set(zs).size!==zs.length)return null;
 const memberSet=new Set(entries.map(e=>e.o.c));
 if(stacking.some(({el,z})=>!memberSet.has(el)&&Number.isFinite(z)&&z>=zMin&&z<=zMax))return null;
 const sorted=entries.map(e=>e.o),first=sorted[0].c,last=sorted.at(-1).c;
 const base={sorted,zMin,zMax,kind:group.kind,last};
 if(group.kind==='same-box'){
  if(sorted.some(({c})=>c.width!==first.width||c.height!==first.height||geometry.some(k=>c.style[k]!==first.style[k])))return null;
  return {...base,width:first.width,height:first.height,style:Object.fromEntries(geometry.map(k=>[k,last.style[k]]))};
 }
 if(!identity(getComputedStyle(stage).transform)||entries.some(e=>!identity(e.style.transform)))return null;
 const rects=entries.map(e=>e.o.c.getBoundingClientRect()),p=snapWorldBand(rects,dpr);
 if(!p)return null;
 const area=p.width*p.height,sourceArea=rects.reduce((n,r)=>n+r.width*r.height*dpr*dpr,0);
 if(area>1000000||area>1.35*sourceArea)return null;
 const stageRect=stage.getBoundingClientRect();
 return {...base,width:p.width,height:p.height,
  style:{left:(p.css.left-stageRect.left)+'px',top:(p.css.top-stageRect.top)+'px',width:p.css.width+'px',height:p.css.height+'px'},
  draws:sorted.map((o,i)=>({id:o.id,o,bounds:p.sourceBounds[i],transformKey:[...p.sourceBounds[i],o.c.width,o.c.height].join('|')}))};
}

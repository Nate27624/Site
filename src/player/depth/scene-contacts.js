import {createContactModel,contactPlacementRegion} from '../../engine/scene/contact-query.js';
import {createSceneGeometry} from '../../engine/scene/placement-data.js';
import {frontGap,createBoxProjection} from '../../engine/core/scene-space.js';

// One layout-aware service owns physical footprints, rail projections and
// visibility snapshots. Motion and drawing consumers read the current
// authored geometry without owning layout mutation or depth classification.
export function createPlayerSceneContacts({stage,lookup}){
 const $=lookup;
// Contacts and visual depth profiles share one source of model-space geometry.
const {surfaces,baseFootprints,layoutBases,railPaths,depthGroups}=createSceneGeometry(!!$('layered-kitchen'));
let footprints=baseFootprints;
function behindSprite(id,x,y){
 const group=depthGroups.find(row=>row.ids.includes(id));
 const box=group&&shadowLayout[group.ids[0]];
 return box&&frontGap(box,group.front,x,y)>0;
}
let shadowLayout=layoutBases;
function railSegments(layout){
 const extra=Object.entries(stage.terraceSpans||{}).map(([id,{box,paths,contactPaths}])=>({id,box,paths:contactPaths||paths}));
 return [...railPaths,...extra].map(({id,z,paths,box})=>{
  const b=box||layoutBases[id],q=layout[id]||b;
  const {sx,sy,project}=createBoxProjection(b,q,layout.rotations?.[id]||0);
  return {id,z,box:b,width:Math.max(3,6*Math.min(sx,sy)),height:Math.max(15,(stage.terraceSpans?.[id]?.lamp?94:46)*sy),segments:paths.flatMap(path=>{const p=path.map(project);return p.slice(1).map((v,i)=>[p[i],v])})}
 })
}
let activeRails=railSegments(layoutBases);
stage.addEventListener('layered-layout-change',e=>{const boxes=e.detail;shadowLayout=boxes;activeRails=railSegments(boxes);footprints=baseFootprints.map(([id,p,front,z])=>{const b=layoutBases[id],q=boxes[id];if(!b||!q)return [id,p,front,z];const {sy,project}=createBoxProjection(b,q,boxes.rotations?.[id]||0);const points=p.map(project);const delta=(front-Math.max(...p.map(v=>v[1])))*sy;return [id,points,Math.max(...points.map(v=>v[1]))+delta,z]})});
function layerDepth(id){const el=$('layered-'+id);return el?Number(el.style.zIndex||getComputedStyle(el).zIndex)||0:0}
function physicalLayer(id){const el=$('layered-'+id);return !!el&&!el.hidden&&(Number(el.style.zIndex||getComputedStyle(el).zIndex)||0)>layerDepth('house')}
let contactModel,contactFootprints,contactRails;
function contacts(x,y,from=null){
 if(!contactModel||contactFootprints!==footprints||contactRails!==activeRails){
  contactFootprints=footprints;contactRails=activeRails;
  contactModel=createContactModel({surfaces,footprints,rails:activeRails});
 }
 const houseDepth=layerDepth('house');
 return contactModel.snapshot(id=>{
  const el=$('layered-'+id);
  return !!el&&!el.hidden&&(Number(el.style.zIndex||getComputedStyle(el).zIndex)||0)>houseDepth;
 },contactPlacementRegion(x,y,from));
}
 return {surfaces,layoutBases,depthGroups,behindSprite,layerDepth,physicalLayer,contacts,
  getLayout:()=>shadowLayout,getRails:()=>activeRails};
}

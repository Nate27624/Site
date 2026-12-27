// Backend-neutral retained scene state. Writers publish texture or geometry
// changes independently; the renderer does not need to rediscover/sort the
// world or inspect the DOM on every frame. The legacy DOM adapter may still
// supply records during the migration to direct room registrations.
export const sceneOrder=(a,b)=>a.z-b.z||a.localZ-b.localZ||a.nestedZ-b.nestedZ||a.order-b.order;
export function createRetainedScene(){
 const records=new Set(),textures=new Set(),geometry=new Set();
 let orderVersion=0,orderedVersion=-1,ordered=[];
 function add(r){if(records.has(r))return;records.add(r);textures.add(r);geometry.add(r);orderVersion++;}
 function remove(r){if(!records.delete(r))return;textures.delete(r);geometry.delete(r);orderVersion++;}
 function textureChanged(r){if(records.has(r))textures.add(r);}
 function geometryChanged(r,{order=false,visible=false}={}){if(!records.has(r))return;geometry.add(r);if(order)orderVersion++;if(visible)textures.add(r);}
 function drain(set){const result=[...set];set.clear();return result;}
 return {add,remove,textureChanged,geometryChanged,takeTextures:()=>drain(textures),takeGeometry:()=>drain(geometry),
  get ordered(){if(orderedVersion!==orderVersion){ordered=[...records].sort(sceneOrder);orderedVersion=orderVersion;}return ordered;},
  get orderVersion(){return orderVersion;},get size(){return records.size;}};
}

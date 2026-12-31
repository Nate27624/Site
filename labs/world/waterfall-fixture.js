// Isolated lower-waterfall source fixture only. Not a playable whole pond.
// Shared engine clock and backend; no new RAF, no runtime Canvas/raster.
import {waterfallCommands,WATER_FLOW_BOX} from './waterfall-gpu.js';
import {createOrderedGpuBackend} from './gpu-packed-backend.js';
export const WATERFALL_FIXTURE=Object.freeze([40,650,216,754]); // l,t,r,b in c75 world
export const WATERFALL_FIXTURE_TEXTURES=Object.freeze({
 sky:[1344,756],'base-consolidated-0':[1997,1240],'pond-0':[647,366],'pond-1':[255,391],
 'waterfall-veil':[225,186],'waterfall-streaks':[225,142],'table-consolidated-2':[1793,957]
});
const polygon=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const overlaps=([x,y,w,h],[l,t,r,b])=>x<r&&x+w>l&&y<b&&y+h>t;
export function waterfallFixtureCommands(map,t,still=false){
 if(JSON.stringify(map.boxes['water-flow'])!==JSON.stringify(WATER_FLOW_BOX))throw Error('Wrong c75 waterfall placement');
 const layers=new Map(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 const visible=[...layers].filter(([,q])=>overlaps(q,WATERFALL_FIXTURE)).map(([n])=>n).sort();
 const expected=['base-consolidated-0','pond-0','pond-1','table-consolidated-2'].sort();
 if(JSON.stringify(visible)!==JSON.stringify(expected))throw Error('Unknown fixture crop plate');
 const effects=Object.entries(map.boxes).filter(([,q])=>overlaps(q,WATERFALL_FIXTURE)).map(([n])=>n).sort();
 if(JSON.stringify(effects)!==JSON.stringify(['pond-flight','water-flow']))throw Error('Unexpected interactive actor in crop');
 // Pond-flight bounding canvas intersects, but actual authored food path is
 // entirely at or above source water max y=781, translated into world y<=624.8;
 // c75 source initial y-9 and arch upwards, maximum pellet radius<2 + guard.
 // The fixture crop begins at y650 so no animated food pixel can cross into it.
 const sprite=(key,box)=>({key,source:[0,0,...WATERFALL_FIXTURE_TEXTURES[key]],quad:polygon(box),alpha:1,parentLocal:null});
 return [sprite('sky',[0,0,1344,756]),sprite('base-consolidated-0',layers.get('base-consolidated-0')),
  sprite('pond-0',layers.get('pond-0')),sprite('pond-1',layers.get('pond-1')),
  ...waterfallCommands(t,{still}),sprite('table-consolidated-2',layers.get('table-consolidated-2'))];
}
export function createWaterfallFixture(canvas,map,images,{preflight,hidden=()=>document.hidden,scale=1,onLost=()=>{}}={}){
 if(!preflight||!preflight.ok||!Number.isFinite(scale)||scale<=0)throw Error('Explicit fixture GPU preflight required');
 const [l,t,r,b]=WATERFALL_FIXTURE;const width=Math.round((r-l)*scale),height=Math.round((b-t)*scale);
 if(width<1||height<1)throw Error('Invalid fixture size');
 // No candidate publication, no interactive whole-scene pretense.
 waterfallFixtureCommands(map,0,true);
 canvas.width=width;canvas.height=height;
 const engine=createOrderedGpuBackend(canvas,images,WATERFALL_FIXTURE_TEXTURES,{preflight:()=>preflight,hidden,maxCommands:32,maxMeshVertices:2048,onLost});
 if(!engine.ok)throw Error(engine.reason);
 const projection=[width/(r-l),height/(b-t),-l*width/(r-l),-t*height/(b-t)];
 return {draw(time,still=false){if(hidden())return false;return engine.draw(waterfallFixtureCommands(map,time,still),projection,[[0,0,width,height]])},
  dispose:()=>engine.dispose(true),snapshot:()=>engine.snapshot(),fixtureOnly:true};
}

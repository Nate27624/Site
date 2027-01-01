// Exact original continuous 220x170 CSS source-grid, never finite animation cells.
import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {worldPaintHelpers} from "./paint-helpers.js";
const F=Object.freeze,need=(x,m)=>{if(!x)throw Error("HOLD frog source-grid: "+m);};
export const FROG_SOURCE_CAP="native-frog-source-grid";
export const FROG_SOURCE_SLOTS=F(["effect:frog","effect:frog-flight","effect:frog-splash"]);
export const FROG_BOX=F([349,526,110,85]),FROG_GRID=F([220,170]),FROG_PAD=F([1498,2503,224,174]),FROG_SLOT=F({page:1,x:1500,y:2505,width:220,height:170});
const issued=new WeakMap(),ports=new WeakSet(),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const isFrogGridPort=v=>ports.has(v);
export const isCurrentFrogGrid=(c,revision)=>c?.revision===revision&&issued.get(c)?.()===true;
export function createFrogGridSource(map,{hidden=()=>document.hidden}={}){
 need(eq(map.boxes["frog-flight"],FROG_BOX)&&eq(map.boxes["frog-splash"],FROG_BOX),"exact c75 plane");
 const table=map.painterBands.table,house=map.painterBands.house,at=(rows,k)=>rows.findIndex(x=>x.effect===k);
 need(at(table,"frog")>=0&&at(table,"frog-flight")===at(table,"frog")+1&&at(house,"frog-splash")===at(house,"water-crest")+1,"exact authored painter order");
 let latest=null,lastRevision=-1;
 const owns=c=>c===latest&&isCurrentFrogGrid(c,c?.revision);
 function advance(actors,clock){
  need(!hidden()&&clock.revision>lastRevision,"visible shared revision");lastRevision=clock.revision;
  const f=actors?.frog,active=f?.active===true;
  need(f&&["perched","jumping","water"].includes(f.state)&&(active?Number.isFinite(f.phase)&&f.phase>=0&&f.phase<1.28&&f.state===(f.phase<.7?"jumping":"water"):f.phase===null&&f.state!=="jumping"),"exact continuous original phase");
  latest=null;if(active){latest=F({kind:"native-owned-frog-grid",key:"frog-grid",revision:clock.revision,painterBand:f.phase<.7?"table":"house",state:F({phase:f.phase,t:clock.t})});const c=latest;issued.set(c,()=>latest===c&&!hidden());}
  return F({frog:f.state==="perched"?"frogPerched":"frogRock",flight:latest&&f.phase<.7?F([latest]):F([]),splash:latest&&f.phase>=.7?F([latest]):F([])});
 }
 // Same source grid and Canvas2D default coverage as original layered frog.
 // Never read pixels, never use projected raster/finite frame approximation.
 function paint(g,c){need(owns(c),"retired source phase");g.reset();g.setTransform(2,0,0,2,0,0);drawPondFrogFlight(g,c.state.phase,worldPaintHelpers(g));}
 const port=F({owns,paint});ports.add(port);return F({advance,port});
}

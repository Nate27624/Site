// Exact source-registered workshop display/scope extension. The frozen table
// remains the canonical verified rack variant plus a single exact clean patch.
import {WORKSHOP_IDS,WORKSHOP_SPECS,WORKSHOP_CAP} from "./native-workshop-display-scope-gpu.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {RACK_SOURCE_ROUTE_ORDER} from "./native-server-rack-source.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Workshop display/scope: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const WORKSHOP_SUFFIX="-workshop-display-scope-variant",WORKSHOP_OLD_PLATE="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c";
export const WORKSHOP_MAP_ROW=F({destination:"test/workshop-variant/world.json",bytes:133981,sha256:"8e7dc314d7fa114206232121e304c5dddec3236b553c9c253c6166444d932e96"});
export const WORKSHOP_PLATE_ROW=F({destination:"test/workshop-variant/table-consolidated-2.webp",bytes:593876,sha256:"7f7156fd2b262a6fdb94b1f9ed2ae75976d51c97d783849050c4fba4731e2ba7"});
export const WORKSHOP_SOURCE_ROWS=F([{"id":"lab-displays","z":960,"order":149,"box":[863,542.984375,93,86],"source":[203,22,115,111],"size":[93,86],"duration":1.35,"plateROI":[1185,680,1308,793],"deviceSupport":[1344,899,1467,1012],"post":{"sha256":"bff7b67e7bf97cc9e6918842a716dff172ddddc331e37a39394aa894c63f03ab","bytes":55596,"size":[123,113],"worldBox":[868,546.3333333333334,82,75.33333333333333]},"hit":{"origin":[863,542],"size":[94,88],"allowed":5442,"sha256":"5be7f1b4804b764a64bcf53c484280e5ee97941a64fc679f9f54ac3447b03503","bytes":8272},"bodyAlphaSHA256":"fd385f793a1876ec79a883f49a5137538704d8aadd1c0fd11512caf39089e369"},{"id":"lab-scope","z":970,"order":150,"box":[949,576,31,46],"source":[308,69,40,58],"size":[31,46],"duration":1.25,"plateROI":[1309,735,1348,783],"deviceSupport":[1468,954,1507,1002],"post":{"sha256":"815a644a03ed0297e45c2df07fc6a18026d963c1d422289cbd2c00af626c61dd","bytes":7488,"size":[39,48],"worldBox":[950.6666666666666,583,26,32]},"hit":{"origin":[949,576],"size":[32,47],"allowed":1213,"sha256":"904f18f98183698942c0cd103be7bf0083097ae5baf62a25380382485cc5baa7","bytes":1504},"bodyAlphaSHA256":"c3834653bbb4671765bf509d2e7699712146d9897a068456ca1d6136cd5aa0e9"}]);
export const WORKSHOP_ASSETS=F(Object.fromEntries(WORKSHOP_SOURCE_ROWS.flatMap(r=>[[r.id+"Hit",F({destination:"test/workshop-variant/"+r.id+"-hit.bin",bytes:r.hit.bytes,sha256:r.hit.sha256})],[r.id+"Post",F({destination:"test/workshop-variant/"+r.id+"-post.rgba",bytes:r.post.bytes,sha256:r.post.sha256})]])));
export function verifyWorkshopMapPair(rack,map){
 const m=map.workshopDisplayScopeMotion;
 need(!rack.workshopDisplayScopeMotion&&m?.native==="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"&&m.captureRun===53240370213&&eq(m.rows,WORKSHOP_SOURCE_ROWS),"exact source rows");
 const g=map.staticMerge.groups.find(r=>r.name==="table-consolidated-2");need(g.sha256===WORKSHOP_PLATE_ROW.sha256&&eq(g.nativeWorkshopDisplayScope,{parentSha256:WORKSHOP_OLD_PLATE,captureRun:53240370213,support:WORKSHOP_SOURCE_ROWS.map(r=>r.plateROI)}),"exact clean variant");
 const copy=structuredClone(map);delete copy.workshopDisplayScopeMotion;
 for(const r of WORKSHOP_SOURCE_ROWS){need(eq(copy.boxes[r.id],r.box),"source box");delete copy.boxes[r.id];}
 copy.painterBands.table=copy.painterBands.table.filter(x=>!WORKSHOP_IDS.includes(x.effect));
 const tail=copy.effectSources.splice(-2);need(tail.every((r,i)=>r.nativeSmallMotion===WORKSHOP_IDS[i]&&eq(r.box,WORKSHOP_SOURCE_ROWS[i].box)),"exact author rows");
 const cg=copy.staticMerge.groups.find(r=>r.name==="table-consolidated-2");delete cg.nativeWorkshopDisplayScope;cg.sha256=WORKSHOP_OLD_PLATE;
 need(eq(copy,rack),"no unrelated map changes");
 const plan=createNativeScenePlan(map),i=plan.findIndex(s=>s.key==="effect:server-rack");need(eq(plan.slice(i,i+4).map(s=>s.key),["effect:server-rack","effect:lab-displays","effect:lab-scope","effect:lab-puppy"]),"source painter order");
 return true;
}
const admitted=new WeakSet();
export function ownsWorkshopDisplayScope(c,revision,t,reduced){return admitted.has(c)&&c.revision===revision&&c.state.frameTime===t&&c.state.reduced===reduced;}
const ROUTES=F(RACK_SOURCE_ROUTE_ORDER.flatMap(r=>r==="server-rack"?["lab-scope","lab-displays",r]:[r]));
const ROOM="workshop-display-scope";
function hit(mask,r,p){if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))return false;const [x,y]=p,[l,t,w,h]=r.box,[ox,oy]=r.hit.origin,[cw,ch]=r.hit.size;return x>=l&&x<l+w&&y>=t&&y<t+h&&mask[(Math.floor(y)-oy)*cw+Math.floor(x)-ox]===1;}
export function workshopPostRows(assets,map){
 need(eq(map.workshopDisplayScopeMotion?.rows,WORKSHOP_SOURCE_ROWS),"verified map");
 return F(Object.fromEntries(WORKSHOP_SOURCE_ROWS.map(r=>[r.id,F({box:r.post.worldBox,size:r.post.size,bytes:assets.bytes(r.id+"Post")})])));
}
export function extendNativeWorkshopDisplayScopeAssembly(base,map){
 need(/-rack-variant(?:-study-books)?$/.test(base.fixture?.id??"")&&base.capabilities.includes("native-original-server-rack")&&eq(map.workshopDisplayScopeMotion?.rows,WORKSHOP_SOURCE_ROWS),"exact source assembly");
 const selected=new Set([...base.fixture.slotKeys,...WORKSHOP_IDS.map(id=>"effect:"+id)]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key);
 const i=keys.indexOf("effect:server-rack");need(eq(keys.slice(i,i+4),["effect:server-rack","effect:lab-displays","effect:lab-scope","effect:lab-puppy"]),"ordered authored slots");
 const inputs=WORKSHOP_IDS.flatMap(id=>[id+"Hit",id+"Post"]);
 const owner=F({create({assets,slotKeys}){
  need(eq(slotKeys[ROOM],WORKSHOP_IDS.map(id=>"effect:"+id)),"declared slots");
  const rows=WORKSHOP_SOURCE_ROWS.map(r=>{const mask=assets.bytes(r.id+"Hit");need(mask instanceof Uint8Array&&mask.length===r.hit.bytes&&mask.every(x=>x===0||x===1),"verified hit");return {...r,mask,at:-100,serial:0,pose:null,next:null};});
  let last=null,time=0,frame=null,view=null,reduced=false,parked=false;
  function advance(ctx){const c=ctx.clock;need(c.visible&&(!last||c.revision>last.revision),"shared visible clock");
   if(!last)time=c.reduced?0:c.t;else if(!c.reduced&&!reduced)time+=Math.max(0,c.t-last.t);last=c;reduced=c.reduced;view=ctx.view;parked=false;
  }
  function snapshot(ctx){const c=ctx.clock;need(last?.revision===c.revision,"current shared clock");const slots={},state={};
   for(const r of rows){const age=Math.max(0,time-r.at),stamp=ctx.paintMs;
    // Original background cadence ~15 Hz; direct click ages stay responsive.
    if(!r.pose||!reduced&&(age<2.6||r.next===null||Number.isFinite(stamp)&&stamp+.4>=r.next)){
      r.pose=F({time,age});r.next=Number.isFinite(stamp)?stamp+4000/60:null;
    }
    const st=F({...r.pose,frameTime:c.t,reduced,serial:r.serial}),item=F({kind:WORKSHOP_CAP,key:r.id,revision:c.revision,state:st});admitted.add(item);slots["effect:"+r.id]=F({commands:F([item])});state[r.id]=st;
   }frame=F(state);return F({slots:F(slots),state:frame});
  }
  function find(route,p){const r=rows.find(r=>r.id===route);return r&&hit(r.mask,r,p.point)?r:null;}
  function routeHit(route,p){return find(route,p)?.id??null;}
  function activate(route,target,p,ctx){const r=find(route,p);if(!r||r.id!==target||parked||ctx.clock.reduced||time-r.at<r.duration)return false;
    const rawDelta=last?Math.max(0,ctx.clock.t-last.t):0;r.at=time+rawDelta;r.serial++;r.next=null;return true;}
  function park(){parked=true;for(const r of rows)r.next=null;}
  return F({initialize:advance,advance,snapshot,hit:routeHit,activate,wantsFrame:f=>!f?.reduced,parkTransientEffects:park,dispose:park});
 }});
 const routes=base.fixture.routes.flatMap(id=>id==="server-rack"?["lab-scope","lab-displays",id]:[id]),fixture=F({...base.fixture,id:base.fixture.id+WORKSHOP_SUFFIX,effects:F([...base.fixture.effects,...WORKSHOP_IDS]),routes:F(routes),inputKeys:F([...new Set([...base.fixture.inputKeys,...inputs])]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>!WORKSHOP_IDS.some(id=>k==="effect:"+id)))});
 const effects=Object.fromEntries(WORKSHOP_IDS.map(id=>[id,F({owner:ROOM,requires:F([WORKSHOP_CAP]),maxCommands:1,assetKeys:F(["worldMap",id+"Hit",id+"Post"])})]));
 const routeRows=Object.fromEntries(WORKSHOP_IDS.map(id=>[id,F({owner:ROOM,assetKeys:F(["worldMap",id+"Hit"])})]));
 return F({...base,fixture,effects:F({...base.effects,...effects}),routes:F({...base.routes,...routeRows}),owners:F({...base.owners,[ROOM]:owner}),capabilities:F([...base.capabilities,WORKSHOP_CAP]),maxCommands:base.maxCommands+2});
}

// Independent private packed-sky source inventory. Canonical authored map SHA
// 2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0,
// painter bands plus native-scene-order.js hooks; never inferred from a mounted fixture.
// Feature insertions preserve the independently verified source-owner order and assets.
// Generic legacy fixture validators and leaf source/byte/map/ownership checks remain independent.
import {NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {FULL_NATIVE_INPUT_ORDER} from "./native-world-contract.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Exact packed source inventory: "+m);};
const ordered=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const unique=a=>Array.isArray(a)&&a.every(x=>typeof x==="string")&&new Set(a).size===a.length;
const same=(a,b)=>unique(a)&&a.length===b.length&&b.every(x=>a.includes(x));
const BASE_ID="c75-kitchen-observatory-desk-mail-ui-assembly-projected-cat-projected-mug-combined-lounge-original-library-decorative-ambient-original-atlas-ordinary-world-pointer-static-tree-locator-monitor-raster-pilot-persistent-screen-held-typed-wii-source-held-native-pond";
const BASE_SLOTS=F(["hook:sky","plate:base-0","effect:sky-city","plate:base-consolidated-0","effect:desk-monitors","effect:rocket-thruster","effect:kitchen-pan-0","effect:kitchen-pan-1","effect:kitchen-pan-2","effect:kitchen-pan-3","effect:kitchen-fridge","effect:stool-0","effect:stool-1","effect:stool-2","effect:wall-clock","effect:desk-chair-model","hook:avatar/tree","hook:blossom-tree","hook:avatar-locator/tree","plate:pond-0","effect:pond-surface","effect:pond-flight","plate:pond-1","hook:waterfall","plate:house-consolidated-1","effect:water-crest","effect:frog-splash","effect:windmill","effect:orrery","plate:house-3","effect:observatory-library","effect:library-east","effect:open-journal","hook:lantern","hook:avatar/sofa","plate:sofa-0","effect:cat","effect:cat-dreams","hook:avatar-locator/sofa","hook:avatar/table","effect:coffee-table","plate:table-consolidated-2","effect:lab-puppy","effect:brass-scope","effect:frog","effect:frog-flight","effect:mountain-screen","effect:beanbag","effect:printer","effect:mailbox","effect:mail-door","effect:mail-flag","effect:mail-letter","effect:turtle","hook:avatar-locator/table","hook:pond-petals","hook:avatar/rails","plate:rails-0","hook:avatar/front","hook:occluded-desk-front"]);
const BASE_TEXTURES=F(["sky","base-0","base-consolidated-0","house-3","house-consolidated-1","pond-0","pond-1","rails-0","sofa-0","table-consolidated-2","playerCompact","exteriorAtlas","scopeAtlas","orreryAtlas","clockFace","shelfAtlas","shelfSource","journalAtlas","branches","waterfallStreaks","waterfallVeil","orangeAtlas","blueAtlas","lilies","kitchenFridge","beanbag","cat","coffee-table","table-clean-left","table-clean-right","cup-left","cup-right","mailbox","mail-door","deskCompact","deskMonitors","kitchen-pan-0","kitchen-pan-1","kitchen-pan-2","kitchen-pan-3","stool-0","stool-1","stool-2","mail-glyph-interior-fill","mail-glyph-interior-stroke","mail-glyph-flag-fill","mail-glyph-flag-stroke","mail-glyph-letter-body-fill","mail-glyph-letter-body-stroke","mail-glyph-letter-fold-fill","mail-glyph-letter-fold-stroke","mail-glyph-pole-dark","mail-glyph-pole-light","mail-glyph-seal","mail-glyph-star"]);
const BASE_INPUTS=F(["worldMap","depthBytes","cityHit","scopeHit","orreryHit","blossomMotion","pondMap","pondWaterHit","mailGlyphManifest","mailboxHit","mail-doorHit","mail-postHit","mail-gardenHit","media-consoleHit","mountain-screenHit","deskHit","catHit","coffee-tableHit","sofaHit","lounge-booksHit","lounge-beanbagHit","lounge-wii-consoleHit","reading-chairHit","stool-0Hit","stool-1Hit","stool-2Hit"]);
const BASE_CAPS=F(["sprite","shape","avatar-depth","sprite-parent-clip","projected-authored-target","native-analytic-atlas-shape","native-linear-gradient","native-linear-gradient-3-stop","native-ordered-compound-stencil","native-target-group","native-target-reuse-multiple-outputs","native-monitor-raster","native-persistent-screen-raster","native-owned-typed-lounge-gesture-source","mesh","native-round-segment-stroke-union","native-destination-sprite-shadow"]);
const BASE_HELD=F(["effect:lab-puppy","effect:printer","effect:cat-dreams","effect:frog","effect:frog-flight","effect:frog-splash","effect:turtle"]);
const row=(cap,suffix,slots=[],textures=[],bytes=[],requires=[])=>F({cap,suffix,slots:F(slots),textures:F(textures),bytes:F(bytes),requires:F(requires)});
export const PACKED_FEATURES=F({
 shore:row("native-original-shore-raster","-shore-animals",["frog","frog-flight","frog-splash","turtle"],["frogPerched","frogRock","turtleBank","turtlePosed"]),
 puppy:row("native-owned-puppy-raster-source","-puppy-actual",["lab-puppy"],["puppy"],["puppyAlpha"]),
 printer:row("native-original-printer-raster","-printer-raster",["printer"],[],["printerHit"],["puppy"]),
 dreams:row("native-original-cat-dream-raster","-cat-dream-raster",["cat-dreams"],[],[],["puppy"]),
 rack:row("native-original-server-rack","-rack-variant",["server-rack"],[],["serverRackHit"],["puppy"]),
 study:row("native-original-study-books","-study-books",["study-books"],[],[],["rack"]),
 workshop:row("native-original-workshop-display-scope","-workshop-display-scope-variant",["lab-displays","lab-scope"],[],["lab-displaysHit","lab-scopeHit","lab-displaysPost","lab-scopePost"],["study"]),
 beam:row("native-original-star-beam","-star-beam",["star-beam"],[],[],["shore","rack"]),
 table:row("native-original-table-constellation","",[],[],[]),
 vault:row("native-original-study-vault","-study-vault",["wall-vault"],["vaultCleanPatch"],[],["beam","study","workshop","table"]),
 dish:row("native-original-dish-cels","-dish-cels",["satellite-dish"],["dishCels"],[],["vault"]),
 projector:row("native-original-star-projector","-star-projector",["star-projector","star-projector-glass"],[],[],["dish","beam"]),
 cabinet:row("native-original-cabinet-drawers","-cabinet-drawers",["cabinet-drawers"],["cabinetCels"],["cabinetHit"],["projector","table"]),
 gear:row("native-original-lab-gear-cels","-lab-gear-cels",["lab-gear"],["gearCels"],["gearHit","gearPlanterAlpha"],["dish","study","workshop","beam"]),
 ivy:row("native-original-workshop-ivy","-workshop-ivy",["lab-ivy"],["ivyCels"],["ivyHit","gearPlanterAlpha"],["gear"]),
 dial:row("native-original-star-dial","-star-dial",["star-dial"],["starDialAtlas"],[],["dish","beam"]),
 sakura:row("native-original-sakura-isle","-sakura-isle",["sakura-isle"],[],[],["dial","gear","cabinet","projector","dish"]),
 outer:row("native-original-west-isle","-west-isle",["west-isle"],[],[],["sakura","ivy"]),
 roof:row("native-original-observatory-roof-motion","-observatory-roof-motion",["observatory-roof-motion"],["roofAtlas"],[],["sakura","ivy","dial"]),
 glass:row("native-original-greenhouse-glass","-greenhouse-glass",["garden-glass"],["glassColor","glassAlpha"],["glassHit"],["roof","outer"])
});
// Explicit product selection, not an observation of a fixture or its count.
export const PACKED_FULL77_FEATURES=F(["shore","puppy","printer","dreams","rack","study","workshop","beam","table","vault","dish","projector","cabinet","gear","ivy","dial","sakura","outer","roof","glass"]);
const optBase=F(["native-original-exhaust-cel"]);
export function packedSourceInventory(caps,{selected=null}={}){
 need(unique(caps)&&BASE_CAPS.every(c=>caps.includes(c)),"known base capabilities");
 const features=Object.keys(PACKED_FEATURES).filter(k=>caps.includes(PACKED_FEATURES[k].cap)),has=k=>features.includes(k);
 need(caps.every(c=>BASE_CAPS.includes(c)||optBase.includes(c)||features.some(k=>PACKED_FEATURES[k].cap===c)),"unknown capability");
 if(selected)need(same(features,selected),"selected product feature drift");
 for(const k of features)need(PACKED_FEATURES[k].requires.every(has),"missing predecessor for "+k);
 // The registry has always admitted the combined study/workshop and vault/dish sources.
 need(has("study")===has("workshop")&&has("vault")===has("dish"),"paired source extensions");
 need(!features.some(k=>!["shore","puppy","table"].includes(k))||has("puppy"),"extended painter requires puppy source");
 const id=BASE_ID+(has("shore")?PACKED_FEATURES.shore.suffix:"")+"-original-ambient"+features.filter(k=>k!=="shore").map(k=>PACKED_FEATURES[k].suffix).join("");
 const full=[...BASE_SLOTS],insert=(before,ids)=>{const n=full.indexOf(before);need(n>=0&&!ids.some(x=>full.includes(x)),"unique source anchor");full.splice(n,0,...ids);};
 const effect=id=>"effect:"+id;
 if(has("outer"))insert("effect:sky-city",[effect("west-isle")]);
 if(has("sakura"))insert("plate:base-consolidated-0",[effect("sakura-isle")]);
 if(has("roof"))insert("plate:base-consolidated-0",[effect("observatory-roof-motion")]);
 if(has("dish"))insert("effect:desk-monitors",[effect("satellite-dish")]);
 if(has("vault"))insert("hook:avatar/tree",[effect("wall-vault")]);
 if(has("dial"))insert("plate:house-consolidated-1",[effect("star-dial")]);
 if(has("beam"))insert("plate:house-3",[effect("star-beam")]);
 if(has("projector"))insert("plate:house-3",[effect("star-projector"),effect("star-projector-glass")]);
 if(has("glass"))insert("effect:lab-puppy",[effect("garden-glass")]);
 if(has("cabinet"))insert("effect:lab-puppy",[effect("cabinet-drawers")]);
 if(has("ivy"))insert("effect:lab-puppy",[effect("lab-ivy")]);
 if(has("study"))insert("effect:lab-puppy",[effect("study-books")]);
 if(has("rack"))insert("effect:lab-puppy",[effect("server-rack")]);
 if(has("workshop"))insert("effect:lab-puppy",[effect("lab-displays"),effect("lab-scope")]);
 if(has("gear"))insert("effect:lab-puppy",[effect("lab-gear")]);
 const restored=new Set(features.flatMap(k=>PACKED_FEATURES[k].slots.map(effect)));
 const excluded=full.filter(s=>BASE_HELD.includes(s)&&!restored.has(s)),slots=full.filter(s=>!excluded.includes(s));
 const routes=FULL_NATIVE_INPUT_ORDER.filter(x=>x!=="puppy"||has("puppy")).filter(x=>x!=="printer"||has("printer")).filter(x=>x!=="frog-turtle"||has("shore"));
 const before=(a,...ids)=>{const n=routes.indexOf(a);need(n>=0,"source route anchor");routes.splice(n,0,...ids);};
 if(has("rack"))before("cat","server-rack");
 if(has("workshop"))before("server-rack","lab-scope","lab-displays");
 if(has("gear"))before("lab-scope","lab-gear");
 if(has("ivy"))before("lab-scope","lab-ivy");
 if(has("study"))before("scope","study-books");
 if(has("beam"))before("scope","star-beam");
 if(has("projector"))before("star-beam","star-projector");
 if(has("vault"))before("scope","wall-vault");
 if(has("dish"))routes.splice(routes.indexOf("kitchen")+1,0,"satellite-dish");
 if(has("cabinet"))before("desk","cabinet-drawers");
 if(has("sakura"))before("city","sakura-isle");
 if(has("outer"))routes.splice(routes.indexOf("city")+1,0,"west-isle");
 if(has("glass"))before("scope","garden-glass");
 const textures=[...BASE_TEXTURES,...features.flatMap(k=>PACKED_FEATURES[k].textures)],bytes=[...new Set([...BASE_INPUTS,...features.flatMap(k=>PACKED_FEATURES[k].bytes)])];
 need(unique(full)&&unique(routes)&&unique(textures),"unique authored inventory");
 return F({id,features:F(features),fullSlots:F(full),slots:F(slots),excluded:F(excluded),routes:F(routes),textures:F(textures),bytes:F(bytes)});
}
export function assertPackedInventory(fixture,caps,{selected=null,compiled=null,fullPlan=null,orderedRoutes=null,allowUnreportedSlots=false}={}){
 const e=packedSourceInventory(caps,{selected});
 need(fixture?.id===e.id,"fixture suffix/capability mismatch");
 const inputs=fixture.inputKeys;
 need(unique(inputs)&&inputs.every(k=>Object.hasOwn(NATIVE_ASSET_ALIASES,k))&&same(inputs.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture"),e.textures)&&same(inputs.filter(k=>NATIVE_ASSET_ALIASES[k].kind!=="texture"),e.bytes),"exact texture and nontexture source assets");
 if(!allowUnreportedSlots||fixture.slotKeys!==undefined)need(ordered(fixture.slotKeys,e.slots)&&ordered(fixture.excludedSlotKeys,e.excluded),"canonical selected/excluded painter order");
 if(!allowUnreportedSlots||fixture.routes!==undefined)need(same(fixture.routes,e.routes),"exact source route inventory");
 const effects=e.slots.filter(k=>k.startsWith("effect:")).map(k=>k.slice(7)),hooks=[...new Set(e.slots.filter(k=>k.startsWith("hook:")&&k!=="hook:sky").map(k=>k.slice(5).split("/")[0]))];
 need(same(fixture.effects,effects)&&same(fixture.hooks,hooks),"exact source effects and hooks");
 if(fullPlan)need(ordered(fullPlan.map(s=>s.key),e.fullSlots),"independent canonical full source order");
 if(compiled)need(ordered(compiled.map(s=>s.key),e.slots),"independent canonical compiled source order");
 if(orderedRoutes)need(ordered(orderedRoutes,e.routes),"exact source route precedence");
 return e;
}

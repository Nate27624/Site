// c75 full-scene assembly contract. This is a source inventory, not readiness.
// Input precedence follows original labs/world/world.js pointer action chain;
// monitor is an independent original click path and needs overlap qualification.
export const FULL_NATIVE_EFFECTS=Object.freeze(["beanbag","brass-scope","cat","cat-dreams","coffee-table","desk-chair-model","desk-monitors","frog","frog-flight","frog-splash","kitchen-fridge","kitchen-pan-0","kitchen-pan-1","kitchen-pan-2","kitchen-pan-3","lab-puppy","library-east","mail-door","mail-flag","mail-letter","mailbox","mountain-screen","observatory-library","open-journal","orrery","pond-flight","pond-surface","printer","rocket-thruster","sky-city","stool-0","stool-1","stool-2","turtle","wall-clock","water-crest","windmill"]);
export const FULL_NATIVE_HOOKS=Object.freeze(["avatar","avatar-locator","blossom-tree","lantern","occluded-desk-front","pond-petals","waterfall"]);
export const FULL_NATIVE_INPUT_ORDER=Object.freeze(["puppy","desk","media","printer","mailbox","mugs","cat","lounge-seats","kitchen","frog-turtle","pond","scope","city","orrery","journal","shelves","lamp","blossom","monitor"]);
export const FULL_NATIVE_PLATES=Object.freeze(["base-0","base-consolidated-0","house-3","house-consolidated-1","pond-0","pond-1","rails-0","sofa-0","table-consolidated-2"]);
// Required immutable hit/map data per source route. Dynamic path geometry
// adapters remain responsible for source hit correctness; this is not hit math.
export const NATIVE_ROUTE_ASSETS=Object.freeze(Object.fromEntries(Object.entries({
 "dome-lights":["roofAtlas"],"garden-glass":["glassHit"],"lab-gear":["gearHit","gearPlanterAlpha"],"lab-ivy":["ivyHit","gearPlanterAlpha"],"lab-displays":["lab-displaysHit"],"lab-scope":["lab-scopeHit"],"study-books":[],"server-rack":["serverRackHit"],"wall-vault":["vaultCleanPatch"],"satellite-dish":["dishCels"],"cabinet-drawers":["cabinetHit"],"star-beam":[],"star-projector":[],"sakura-isle":[],"west-isle":[],puppy:["puppyAlpha"],desk:["deskHit"],media:["media-consoleHit","mountain-screenHit"],printer:["printerHit"],
 mailbox:["mailboxHit","mail-doorHit","mail-postHit","mail-gardenHit"],mugs:["coffee-tableHit"],cat:["catHit"],
 "lounge-seats":["sofaHit","lounge-beanbagHit","lounge-wii-consoleHit","lounge-booksHit","coffee-tableHit","reading-chairHit"],
 kitchen:["stool-0Hit","stool-1Hit","stool-2Hit"],"frog-turtle":[],pond:["pondMap","pondWaterHit"],scope:["scopeHit"],city:["cityHit"],orrery:["orreryHit"],journal:[],shelves:[],lamp:[],blossom:[],monitor:[]
}).map(([id,keys])=>[id,Object.freeze(["worldMap",...keys])])));

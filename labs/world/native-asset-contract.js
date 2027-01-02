// Immutable native assets: exact reviewed c75 inputs, with supplemental glyphs
// independently locked. No Canvas bridge, no historical world.js import.
export const C75_MANIFEST_SHA="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
export const MAIL_GLYPH_MANIFEST_SHA="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d";
const freeze=Object.freeze;
const tex=(path)=>freeze({kind:"texture",path});
const json=(path)=>freeze({kind:"json",path});
const bin=(path)=>freeze({kind:"bytes",path});
const root="test/";
const asset=(name)=>tex(root+name);
const hit=(id)=>bin(root+id+"-hit.bin");
const plates=["base-0","base-consolidated-0","house-3","house-consolidated-1","pond-0","pond-1","rails-0","sofa-0","table-consolidated-2"];
const glyphNames=["interior-fill","interior-stroke","flag-fill","flag-stroke","letter-body-fill","letter-body-stroke","letter-fold-fill","letter-fold-stroke","pole-dark","pole-light","seal","star"].map(x=>"mail-glyph-"+x);
const entries={
 sky:tex("assets/layered/sky.webp"),worldMap:json(root+"world.json"),depthBytes:bin(root+"world-depth-alpha.bin"),
 playerCompact:asset("player-compact.webp"),exteriorAtlas:asset("exterior-atlas.png"),scopeAtlas:asset("scope-atlas.png"),orreryAtlas:asset("orrery-atlas.png"),clockFace:asset("clock-face.png"),shelfAtlas:asset("shelf-atlas.png"),shelfSource:asset("shelf-source.png"),journalAtlas:asset("journal-atlas.png"),
 cityHit:hit("city"),scopeHit:hit("scope"),orreryHit:hit("orrery"),
 branches:tex("assets/layered/blossom-branches.png"),blossomMotion:json("assets/layered/blossom-motion.json"),
 waterfallStreaks:tex("assets/layered/prepared-waterfall/waterfall-streaks.png"),waterfallVeil:tex("assets/layered/prepared-waterfall/waterfall-veil.png"),
 orangeAtlas:asset("pond/orange-atlas.png"),blueAtlas:asset("pond/blue-atlas.png"),lilies:asset("pond/lilies.png"),pondMap:json(root+"pond/pond.json"),pondWaterHit:bin(root+"pond/water-hit.bin"),frogPerched:asset("frog-perched.png"),frogRock:asset("frog-rock.png"),turtleBank:asset("turtle-bank.png"),turtlePosed:asset("turtle-posed.png"),
 kitchenFridge:asset("fridge-atlas.png"),
 beanbag:asset("beanbag.png"),cat:asset("cat.png"),"coffee-table":asset("coffee-table.png"),
 "table-clean-left":asset("table-clean-left.png"),"table-clean-right":asset("table-clean-right.png"),"cup-left":asset("cup-left.png"),"cup-right":asset("cup-right.png"),
 mailbox:asset("mailbox.png"),"mail-door":asset("mail-door.png"),mailGlyphManifest:freeze({kind:"glyph-manifest",path:"manifest.json",supplemental:true}),
 deskCompact:asset("desk-compact.png"),deskMonitors:asset("desk-monitors.webp"),puppy:asset("puppy.png"),puppyAlpha:bin(root+"puppy-alpha.bin"),serverRackHit:bin(root+"rack-variant/server-rack-hit.bin"),gearCels:asset("gear-variant/gear-cels.webp"),gearHit:bin(root+"gear-variant/gear-hit.bin"),gearPlanterAlpha:bin(root+"gear-variant/lab-planter-alpha.bin"),glassColor:tex(root+"greenhouse-glass/foreground-color.png"),glassAlpha:tex(root+"greenhouse-glass/glass-alpha.png"),glassHit:bin(root+"greenhouse-glass/glass-hit.bin"),ivyCels:tex(root+"workshop-ivy/ivy-cels.webp"),ivyHit:bin(root+"workshop-ivy/ivy-hit.bin"),cabinetCels:tex(root+"cabinet-cels/cabinet-cels.webp"),cabinetHit:bin(root+"cabinet-cels/cabinet-hit.bin"),dishCels:tex(root+"dish-cels/dish-cels.webp"),starDialAtlas:tex(root+"dial-variant/dial-parts.webp"),roofAtlas:tex(root+"roof-variant/dome-rail-endpoints.webp"),vaultCleanPatch:tex(root+"vault-variant/vault-clean-patch.png"),
 "lab-displaysHit":bin(root+"workshop-variant/lab-displays-hit.bin"),"lab-scopeHit":bin(root+"workshop-variant/lab-scope-hit.bin"),"lab-displaysPost":bin(root+"workshop-variant/lab-displays-post.rgba"),"lab-scopePost":bin(root+"workshop-variant/lab-scope-post.rgba"),
};
for(const id of plates)entries[id]=asset(id+".webp");
for(let i=0;i<4;i++)entries["kitchen-pan-"+i]=asset("pan-"+i+".png");
for(let i=0;i<3;i++){entries["stool-"+i]=asset("stool-"+i+".png");entries["stool-"+i+"Hit"]=hit("stool-"+i);}
for(const id of ["lounge-wii-console","lounge-beanbag","coffee-table","sofa","lounge-books","cat","mailbox","mail-door","mail-post","mail-garden","desk","media-console","mountain-screen","printer","reading-chair"])entries[id+"Hit"]=hit(id);
for(const id of glyphNames)entries[id]=freeze({kind:"texture",path:id+".png",supplemental:true});
export const NATIVE_ASSET_ALIASES=freeze(entries);
const group=(keys)=>freeze([...new Set(["worldMap",...keys])]);
const lounge=["beanbag","cat","coffee-table","table-clean-left","table-clean-right","cup-left","cup-right","playerCompact",...["lounge-wii-console","lounge-beanbag","coffee-table","sofa","lounge-books","cat"].map(id=>id+"Hit")];
const mail=["mailbox","mail-door","mailGlyphManifest",...glyphNames,...["mailbox","mail-door","mail-post","mail-garden"].map(id=>id+"Hit")];
// Required aliases are conservative per current actual provider families.
// Scope is not a capability or full-scene completion claim.
export const PROVIDER_ASSETS=freeze({
 "sky-city":group(["exteriorAtlas","cityHit"]),windmill:group(["exteriorAtlas"]),
 "brass-scope":group(["scopeAtlas","scopeHit"]),orrery:group(["orreryAtlas","orreryHit"]),"wall-clock":group(["clockFace"]),
 "observatory-library":group(["shelfAtlas","shelfSource"]),"library-east":group(["shelfAtlas","shelfSource"]),"open-journal":group(["journalAtlas"]),
 "blossom-tree":group(["branches","blossomMotion"]),"pond-petals":group(["blossomMotion"]),
 "pond-surface":group(["pondMap","pondWaterHit","orangeAtlas","blueAtlas","lilies"]),"pond-flight":group(["pondMap","pondWaterHit"]),
 frog:group(["frogPerched","frogRock"]),turtle:group(["turtleBank","turtlePosed"]),
 "frog-flight":group(["frogPerched","frogRock"]),"frog-splash":group(["frogRock"]),
 "kitchen-fridge":group(["kitchenFridge"]),
 ...Object.fromEntries(Array.from({length:4},(_,i)=>["kitchen-pan-"+i,group(["kitchen-pan-"+i])])),
 ...Object.fromEntries(Array.from({length:3},(_,i)=>["stool-"+i,group(["stool-"+i,"stool-"+i+"Hit","playerCompact","depthBytes"])])),
 ...Object.fromEntries(["beanbag","cat","cat-dreams","coffee-table","mountain-screen"].map(id=>[id,group(lounge)])),
 ...Object.fromEntries(["mailbox","mail-door","mail-flag","mail-letter"].map(id=>[id,group(mail)])),
 avatar:group(["playerCompact","depthBytes",...lounge]),"avatar-locator":group([]),
 waterfall:group(["waterfallStreaks","waterfallVeil"]),"desk-monitors":group(["deskMonitors"]),
 "desk-chair-model":group(["deskCompact","deskHit","playerCompact"]),"occluded-desk-front":group(["deskCompact","depthBytes"]),
 "lab-displays":group(["lab-displaysHit","lab-displaysPost"]),"lab-scope":group(["lab-scopeHit","lab-scopePost"]),
 "lab-puppy":group(["puppy","puppyAlpha"]),"server-rack":group(["serverRackHit"]),"lab-gear":group(["gearCels","gearHit","gearPlanterAlpha"]),"satellite-dish":group(["dishCels"]),"wall-vault":group(["vaultCleanPatch"]),"garden-glass":group(["glassColor","glassAlpha","glassHit"]),"lab-ivy":group(["ivyCels","ivyHit","gearPlanterAlpha"]),"cabinet-drawers":group(["cabinetCels","cabinetHit"]),"star-beam":group([]),"star-dial":group(["starDialAtlas"]),"observatory-roof-motion":group(["roofAtlas"]),"star-projector":group([]),"star-projector-glass":group([]),"sakura-isle":group([]),"west-isle":group([]),"east-isle":group([]),"study-books":group([]), "rocket-thruster":group([])
});
export const NATIVE_PLATES=freeze(plates);
export const MAIL_GLYPH_KEYS=freeze(glyphNames);

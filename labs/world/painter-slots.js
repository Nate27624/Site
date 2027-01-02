import {kitchenActorIds} from "./kitchen-actors.js";
const bands = ["base", "pond", "house", "sofa", "table", "rails"];
const effectsFor = map => new Set(["water-crest","cat-dreams",...(map.serverRackMotion?["server-rack"]:[]),...(map.starBeamMotion?["star-beam"]:[]),...(map.starDialMotion?["star-dial"]:[]),...(map.observatoryRoofMotion?["observatory-roof-motion"]:[]),...(map.kitchenStewMotion?["kitchen-stew"]:[]),...(map.starProjectorMotion?["star-projector","star-projector-glass"]:[]),...(map.sakuraMotion?["sakura-isle"]:[]),...(map.westIsleMotion?["west-isle"]:[]),...(map.studyBooksMotion?["study-books"]:[]),...(map.studyVaultMotion?["wall-vault"]:[]),...(map.labGearMotion?["lab-gear"]:[]),...(map.workshopDisplayScopeMotion?["lab-displays","lab-scope"]:[]),...(map.rocketMotion?["rocket-thruster"]:[]),...(map.puppyMotion?["lab-puppy"]:[]),...(map.cat?["cat"]:[]),...(map.media?["mountain-screen"]:[]),...(map.mugs?["coffee-table"]:[]),...(map.printer?["printer"]:[]),...(map.loungeSeats?["beanbag"]:[]),...(map.stools?map.stools.map(s=>"stool-"+s.i):[]),...(map.kitchenActors?kitchenActorIds:[]),...(map.exterior?["sky-city","windmill"]:[]),...(map.telescope?["brass-scope"]:[]),...(map.orrery?["orrery"]:[]),...(map.clock?["wall-clock"]:[]),...(map.desk?["desk-chair-model"]:[]),...(map.shelves?["observatory-library","library-east"]:[]),...(map.journal?["open-journal"]:[]),...(map.mailbox?["mailbox","mail-door","mail-flag","mail-letter"]:[]),...(map.pond?["pond-surface","pond-flight"]:[]),...(map.animals?["frog","frog-flight","frog-splash","turtle"]:[])]);

// The default committed bake predates the migrating effects. New bakes must
// declare both the plate splits and effect insertion points together.
export function painterSlots(map){
  if(map.animals&&!map.pond)throw new Error("Animals require pond");
  if(map.pond&&!map.painterBands)throw new Error("Pond requires exclusive painter slots");
  if(!map.painterBands)return Object.fromEntries(bands.map(name=>[name,[{plate:name}]]));
  const names=new Set(map.layers.map(l=>l[0]).filter(n=>n!=="player"));
  const unseen=effectsFor(map);
  if(Object.keys(map.painterBands).length!==bands.length)throw new Error("Incomplete painter bands");
  for(const band of bands){
    const slots=map.painterBands[band];
    if(!Array.isArray(slots))throw new Error("Missing painter band "+band);
    for(const slot of slots){
      if(Object.keys(slot).length!==1)throw new Error("Ambiguous painter slot");
      if("plate" in slot){
        if(!names.delete(slot.plate))throw new Error("Duplicate or missing plate "+slot.plate);
      }else if("effect" in slot){
        if(!unseen.delete(slot.effect))throw new Error("Unknown or duplicate effect "+slot.effect);
        const box=map.boxes[slot.effect];
        if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)||box[2]<=0||box[3]<=0)
          throw new Error("Invalid effect bounds "+slot.effect);
      }else throw new Error("Unknown painter slot");
    }
  }
  if(names.size||unseen.size)throw new Error("Incomplete painter manifest");
  return map.painterBands;
}

// Exact all-state support of the immutable authored workshop painter.
// Source box [340,69,106,148] -> map.boxes.printer. Coordinates include
// >=3 source px beyond rail stroke, all six model paths and transformed
// ellipses, and head glow/housing at all continuous angles and completion.
// The unchanged chamber reflection is repainted over every dirty pixel.
// Keep track and lamp's existing supports, even between layer changes.
export function printerAuthoredDamage(map){
 const [x,y,w,h]=map.boxes.printer;
 const toWorld=([l,t,r,b])=>[x+(l-340)*w/106,y+(t-69)*h/148,(r-l)*w/106,(b-t)*h/148];
 return [[351.55,110,405.45,149],[358,115,407,153]].map(toWorld).concat(map.printerDamage.slice(1));
}

export function migratedEffectBounds(map,{changedPrinter=false}={}){
  return map.painterBands?[...effectsFor(map)].filter(id=>!["rocket-thruster","lab-puppy","sky-city","windmill","brass-scope"].includes(id)&&!id.startsWith("stool-")&&!kitchenActorIds.includes(id)&&id!=="wall-clock"&&id!=="orrery"&&!["pond-flight","frog","frog-flight","frog-splash","turtle","printer","beanbag","coffee-table","open-journal","desk-chair-model","observatory-library","library-east","mailbox","mail-door","mail-flag","mail-letter"].includes(id)).map(id=>map.boxes[id]).concat(map.printer?(changedPrinter?printerAuthoredDamage(map):map.printerDamage):[]):[];
}

// Map an authored source rectangle into a game-world box. The clip preserves
// the exact native canvas extent; callers never clear or mask the whole world.
export function paintInBox(ctx,box,width,height,paint){
  const [x,y,w,h]=box;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.translate(x,y);ctx.scale(w/width,h/height);
  try{paint(ctx);}finally{ctx.restore();}
}

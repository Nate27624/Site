// Source-only packing witness. Same old exact dense layout and two pages.
// This is NOT admitted by the current backend/boot/resize exact55 guards.
import {planDenseImmutableTexturePages} from "./gpu-dense-immutable-atlas.js";
const need=(v,s)=>{if(!v)throw Error("HOLD frog source atlas: "+s);};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),F=Object.freeze;
export const FROG_STATIC_SLOTS=F([F(["frogRock",1800,2800,44,40]),F(["frogPerched",1844,2800,44,40])]);
export function planFrogSourceAtlas(sizes){
 need(sizes&&Object.keys(sizes).length===57&&eq(sizes.frogRock,[40,36])&&eq(sizes.frogPerched,[40,36]),"exact 55+2 texture inventory");
 const originals={...sizes};delete originals.frogRock;delete originals.frogPerched;
 const base=planDenseImmutableTexturePages(originals,{includeBlossom:true,includeMonitor:true});
 need(base.pages.length===2&&base.pixels===17777160&&base.sourcePixels===16697299&&base.locations.size===55,"old layout drift");
 const pages=base.pages.map(p=>({...p,slots:new Map(p.slots)})),locations=new Map(base.locations);
 for(const [id,x,y,w,h] of FROG_STATIC_SLOTS){
  const p=pages[1];need(x+w<=p.width&&y+h<=p.height&&!locations.has(id),"new slot bounds");
  for(const q of p.slots.values())need(x>=q.x+q.width||x+w<=q.x||y>=q.y+q.height||y+h<=q.y,"new slot overlaps existing/reserved source");
  p.slots.set(id,{x,y,width:w,height:h});locations.set(id,{page:1,x:x+2,y:y+2,width:w-4,height:h-4});
 }
 return {pages,locations,pixels:base.pixels,sourcePixels:base.sourcePixels+2880,sourceOnly:true,responsiveIntegrationHeld:true};
}

// Reject altered placements, dimensions, counts, page shapes and padded
// slots, even when caller provides a plausible new atlas object.
export function assertFrogSourceAtlas(atlas){
 need(atlas?.locations instanceof Map&&atlas?.pages?.length===2&&atlas.locations.size===57&&atlas.pixels===17777160&&atlas.sourcePixels===16700179,"exact 57 inventory");
 const sizes=Object.fromEntries([...atlas.locations].map(([k,v])=>[k,[v.width,v.height]])),expected=planFrogSourceAtlas(sizes);
 for(const [k,v] of expected.locations)need(eq(atlas.locations.get(k),v),"foreign source location "+k);
 for(let i=0;i<2;i++){const a=atlas.pages[i],b=expected.pages[i];need(a.width===b.width&&a.height===b.height&&a.area===b.area&&a.slots instanceof Map&&a.slots.size===b.slots.size,"foreign page geometry");
  for(const [k,v] of b.slots)need(eq(a.slots.get(k),v),"foreign padded slot "+k);}
 return true;
}

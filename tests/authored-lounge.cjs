/* Run with node tests/authored-lounge.cjs. No browser required for pure geometry. */
const assert=require("node:assert/strict");
require("../art-lab/authored-lounge.js");
const a=globalThis.AuthoredLounge;
assert.equal(a.replaced.size,6);
assert.equal(a.groups.flatMap(g=>g.parts).length,6);
for(const g of a.groups){
 for(let i=1;i<g.profile.length;i++)assert(g.profile[i][0]>g.profile[i-1][0]);
 for(let x=350;x<=850;x+=5){const y=a.contact(g.profile,x);assert(a.foreground(g,x,y-1));assert(!a.foreground(g,x,y+1));}
}
for(const id of ["sofa","search-globe","book-stack"])assert.equal(a.pose(id, "unrelated",1000),0);
console.log("Authored lounge contact and inventory checks passed.");

// Shared authored atlas geometry, not presentation-layer coordinates.
export const panSpecs=[
  [328.7,291.8,13.8,14.1,258,328.4],
  [359.4,293.2,15.8,15.2,254,357.9],
  [386.2,272.1,10.1,10.3,254,386.8],
  [416.2,276.7,11,11.1,256,416.4]
 ];
export const outline='M47 284L93 266L105 248L218 219L242 177L261 152L345 151L435 152L504 163L527 197L527 245L515 259V422L496 421L460 432L314 484L282 497L203 473L100 460L47 441Z';
export const stoolSpecs=[[0,352,438],[1,397,428],[2,443,417]];

// The original mask is a union of handle and basin silhouettes. A normalized
// axis at least two radii away guarantees a negative basin contribution
// (2*1.27 > 1.6), which cannot increase the nonnegative union. Skip those
// expensive hypot calls but keep the exact calculation inside the bounds.
export function panCoverage(x,y){
 let coverage=0;
 for(const [cx,cy,rx,ry,hinge,hx] of panSpecs){
  const dx=(x-cx-.75)/(rx+1.2),dy=(y-cy-2.7)/(ry+1.2);
  const basin=Math.abs(dx)>=2||Math.abs(dy)>=2?0:1.6-Math.hypot(dx,dy)*1.27;
  const lever=y>hinge+4&&y<cy-ry+2?(4.2-Math.abs(x-hx-.72))*.38:0;
  coverage=Math.max(coverage,basin,lever);
 }
 return Math.min(1,Math.max(0,coverage));
}

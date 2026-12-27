// Conservative source-pixel support of authored moving effects. Keep
// disjoint glows disjoint. No sampled frame is used as a maximum; each
// envelope comes from the actual drawing bounds and is padded for filtering.
const rackLights=Array.from({length:12},(_,i)=>{
 const x=i%2?67+(i%3)*5:110+(i%3)*6;
 const y=(i%2?99:70)+Math.floor(i/2)*13-(x-(i%2?64:106))*.36;
 return [x-3.2,y-3.2,6.4,6.4];
});
const definitions={
 'server-rack':{rect:[19,29,124,168],size:[98,126],supports:rackLights},
 'lab-shelf':{rect:[130,15,79,89],size:[62,68],supports:[[139,23,64,64]]},
 'lab-displays':{rect:[203,22,115,111],size:[93,86],supports:[[216,33,88,84]]},
 'lab-scope':{rect:[308,69,40,58],size:[31,46],supports:[[317,84,20,28]]},
 'lab-bench':{rect:[165,141,203,109],size:[162.4,81.75],supports:[[248,156,44,44]]},
 'lab-tools':{rect:[175,110,169,88],size:[135.2,66],supports:[[204,127,16,16],[318,150,12,12]]},
 'lab-core':{rect:[340,69,106,148],size:[81,105],supports:[[352,110,52,47],[360,159,37,11],[397,185,4,4]]}
};
export function workshopEffectRegions(id,density,width,height){
 if(!Number.isFinite(density)||density<=0||!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0)throw new TypeError('Invalid workshop source dimensions');
 const def=definitions[id];
 // Gear teeth, foliage and the puppy rotate/deform; preserve their
 // full authored canvas until an analytic motion envelope is available.
 if(!def)return [[0,0,width,height]];
 const [x,y,w,h]=def.rect,sx=def.size[0]/w*density,sy=def.size[1]/h*density,pad=2;
 return def.supports.flatMap(([l,t,rw,rh])=>{
  const a=Math.max(0,Math.floor((l-x)*sx-pad)),b=Math.max(0,Math.floor((t-y)*sy-pad));
  const c=Math.min(width,Math.ceil((l+rw-x)*sx+pad)),d=Math.min(height,Math.ceil((t+rh-y)*sy+pad));
  return c>a&&d>b?[[a,b,c-a,d-b]]:[];
 });
}

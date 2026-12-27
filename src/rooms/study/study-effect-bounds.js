// Conservative authored support of small study effects. Lanterns swing,
// books tilt, drawers slide; keep their entire existing source footprints.
// Only the keyboard glint, mug steam and globe light are tightly bounded.
const definitions={
 'desk-keys':{rect:[1254,452,86,24],size:[60,18],supports:[[1264,458,38,13]]},
 'desk-mug':{rect:[1331,413,43,67],size:[28,45],supports:[[1337,414,18,41]]},
 'cabinet-globe':{rect:[1394,457,95,147],size:[60,94],supports:[[1416,467,54,54]]}
};
export function studyEffectRegions(id,density,width,height){
 if(!Number.isFinite(density)||density<=0||!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0)throw new TypeError('Invalid study source dimensions');
 const def=definitions[id];if(!def)return [[0,0,width,height]];
 const [x,y,w,h]=def.rect,sx=def.size[0]/w*density,sy=def.size[1]/h*density,pad=2;
 return def.supports.flatMap(([l,t,rw,rh])=>{
  const a=Math.max(0,Math.floor((l-x)*sx-pad)),b=Math.max(0,Math.floor((t-y)*sy-pad));
  const c=Math.min(width,Math.ceil((l+rw-x)*sx+pad)),d=Math.min(height,Math.ceil((t+rh-y)*sy+pad));
  return c>a&&d>b?[[a,b,c-a,d-b]]:[];
 });
}

// SOURCE-ONLY proof of reserved placements. Never imported by a route or GL writer.
import {planDenseImmutableTexturePages} from "./gpu-dense-immutable-atlas.js";
import {DEPTH_PLANE_LIMIT,planDepthAtlas} from "./gpu-depth-groups.js";
import {PUPPY_SOURCE_LIMITS as limits} from "./native-puppy-source.js";

const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("HOLD puppy atlas reservation: "+m);};
const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const slot=(a)=>F({page:a[0],x:a[1],y:a[2],width:a[3],height:a[4]});
const rows=pack=>F(pack.pages.map((p,page)=>F({width:p.width,height:p.height,area:p.area,
 slots:F([...p.slots].map(([key,r])=>F({key,page,x:r.x,y:r.y,width:r.width,height:r.height})))})));
const location=(s)=>F({page:s.page,x:s.x+2,y:s.y+2,width:s.width-4,height:s.height-4});
function reserve(pages,s,prior=[]){
 const p=pages[s.page];need(p&&s.x>=0&&s.y>=0&&s.x+s.width<=p.width&&s.y+s.height<=p.height,"slot outside original page");
 need([...p.slots,...prior.filter(r=>r.page===s.page)].every(r=>!overlap(s,r)),"slot overlaps original padding");
}
export function planHeldPuppyReservation(sizes,depth,options={}){
 need(sizes&&Object.keys(sizes).length===56&&sizes.puppy?.[0]===80&&sizes.puppy?.[1]===65,"exact immutable56 catalog");
 const {puppy,...baseline}=sizes;
 const old=planDenseImmutableTexturePages(baseline,{...options,includeBlossom:true,includeMonitor:true});
 need(old.pages.length===2&&old.locations.size===55&&old.pixels===17777160,"exact retained dense55 plan");
 const original=rows(old),immutablePuppy=slot(limits.immutablePaddedSlot),mutableRaster=slot(limits.rasterPaddedSlot);
 reserve(original,immutablePuppy);reserve(original,mutableRaster,[immutablePuppy]);
 need(location(immutablePuppy).width===80&&location(immutablePuppy).height===65&&location(mutableRaster).width===64&&location(mutableRaster).height===48,"exact source and raster sizes");
 const pages=F(original.map((p,i)=>F({...p,slots:F(i===immutablePuppy.page?[...p.slots,F({key:"puppy",...immutablePuppy})]:[...p.slots])})));
 const locations=F([...old.locations].map(([key,l])=>F({key,...l})).concat(F({key:"puppy",...location(immutablePuppy)})));
 const dp=planDepthAtlas(depth);need(dp.planes.length===39&&DEPTH_PLANE_LIMIT===40&&dp.width===464&&dp.height===1246,"exact original depth plan and cap");
 const staticDepth=F([...dp.slots].map(([key,r])=>F({key,x:r.x,y:r.y,width:r.width,height:r.height})));
 const [x,y,width,height]=limits.depthSlot,mutableDepth=F({x,y,width,height});
 need(x>=0&&y>=0&&x+width<=dp.width&&y+height<=dp.height&&staticDepth.every(r=>!overlap(r,mutableDepth))&&width===64&&height===48,"R8 reserved slot overlap or extent");
 need(limits.maxDirtyPuppyBytes===15360&&limits.existingProjectedBytes===80000&&limits.maxDirtyPuppyTexels===6144&&limits.existingProjectedPixels===20000,"explicit update cap");
 return F({sourceOnly:true,actualWriter:false,releaseQualified:false,pages,locations,pixels:old.pixels,immutableUploads:locations.length,
  sourcePixels:old.sourcePixels+80*65,immutablePuppy,mutableRaster:F({...mutableRaster,inner:location(mutableRaster)}),
  depth:F({width:dp.width,height:dp.height,area:dp.area,staticDepth,staticPlaneCount:dp.planes.length,maxPlanes:DEPTH_PLANE_LIMIT,mutableDepth}),
  byteBudget:F({puppyRGBA:12288,puppyR8:3072,puppyTotal:15360,existingProjected:80000,combinedProjectedAndPuppy:95360}),
  texelBudget:F({puppy:6144,existingProjected:20000,combinedProjectedAndPuppy:26144})});
}

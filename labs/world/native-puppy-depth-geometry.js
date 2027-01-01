import {frontGap} from "../../src/engine/core/scene-space.js";
import {playerBounds} from "./player-atlas.js";
export const PUPPY_BOX=Object.freeze([867.1875,609.25,64,48.75]);
export function puppyDepthNeeded(data,point,unit){
 if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||!Number.isFinite(unit)||unit<=0)return false;
 const bench=data.groups.find(g=>g.id==="lab-bench"),a=playerBounds(point),b=PUPPY_BOX;
 return !!bench&&frontGap(bench.base,bench.front,...point)>0&&a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
}

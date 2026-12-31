import { contactY } from "../../engine/core/scene-space.js";
// Continuous seat bands in native scene coordinates, from the blanket
// across the inside bend to the far arm. Backrest clicks use the same x.
const sofaArea=[317,328,674,464];
const cushionRows=[
 [340,404,409],[357,400,413],[382,395,415],[404,394,409],
 [430,387,402],[463,379,394],[486,376,388],[513,372,383],
 [524,372,383],[547,377,388],[576,383,395],[606,389,401],
 [621,392,402],[638,390,398],[654,386,393]
];
export function cushionAt(x,y){
 const sx=Math.max(340,Math.min(654,x));
 const back=contactY(cushionRows,sx)-2;
 const edge=contactY(cushionRows.map(([u,,v])=>[u,v]),sx)+2;
 const t=Math.min(1,Math.max(0,(sx-486)/59));
 const dir=-1.03-.97*t*t*(3-2*t);
 return {x:sx,y:Math.min(edge,Math.max(back,y)),area:sofaArea,dir,sofa:true};
}
export const beanbagSeat={area:[306,449,367,492],x:328,y:466,dir:Math.atan2(410-466,266-328),beanbag:true};
export const wiiConsoleArea=[242,452,273,471];
export const seats=[
 beanbagSeat,
 {area:sofaArea,x:393,y:402,dir:-1.03,sofa:true},
 {area:[961,381,1023,457],x:991,y:427,dir:-2,desk:true},
 {area:[1107,184,1172,248],x:1137,y:224,dir:-2.3,greenhouse:true}
];

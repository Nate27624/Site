// Native canvas plates use CSS-rounded source boxes. At fractional device
// density, a CSS integer does not necessarily land on a physical pixel.
// Expand the transparent plate to the nearest small common grid, rather
// than scaling its backing bitmap a second time at the final CSS draw.
export function physicalPlateBounds(bounds,dpr){
 if(!Number.isFinite(dpr)||dpr<=0)return bounds.slice();
 let grid=1;
 while(grid<=16&&Math.abs(grid*dpr-Math.round(grid*dpr))>1e-6)grid++;
 if(grid>16)return bounds.slice(); // uncommon non-rational zoom: old safe path
 const [l,t,r,b]=bounds;
 return [Math.floor(l/grid)*grid,Math.floor(t/grid)*grid,Math.ceil(r/grid)*grid,Math.ceil(b/grid)*grid];
}

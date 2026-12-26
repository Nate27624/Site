// Match Chromium's normal CSS compositor: it snaps each source's CSS box
// edges to whole CSS pixels, then samples its backing store at device scale.
// Keep the target aligned to an integer device-pixel grid, so the browser
// does not resample the entire already-reprojected world band a second time.
const EPSILON=1e-6;
export function deviceGrid(dpr,maxPeriod=64){
 if(!Number.isFinite(dpr)||dpr<=0||!Number.isSafeInteger(maxPeriod)||maxPeriod<1)return null;
 for(let css=1;css<=maxPeriod;css++){
  const pixels=Math.round(dpr*css);
  if(pixels>0&&Math.abs(dpr*css-pixels)<=EPSILON)return {css,pixels};
 }
 return null;
}
export function snapWorldBand(rects,dpr,{margin=2,maxPeriod=64}={}){
 const grid=deviceGrid(dpr,maxPeriod);
 if(!grid||!Array.isArray(rects)||!rects.length||!Number.isFinite(margin)||margin<0)return null;
 const snapped=[];
 for(const r of rects){
  if(!r||![r.left,r.top,r.right,r.bottom].every(Number.isFinite)||r.right<=r.left||r.bottom<=r.top)return null;
  const box=[r.left,r.top,r.right,r.bottom].map(Math.round);
  if(box[2]<=box[0]||box[3]<=box[1])return null;
  snapped.push(box);
 }
 const left=Math.floor((Math.min(...snapped.map(b=>b[0]))*dpr-margin)/grid.pixels)*grid.pixels;
 const top=Math.floor((Math.min(...snapped.map(b=>b[1]))*dpr-margin)/grid.pixels)*grid.pixels;
 const right=Math.ceil((Math.max(...snapped.map(b=>b[2]))*dpr+margin)/grid.pixels)*grid.pixels;
 const bottom=Math.ceil((Math.max(...snapped.map(b=>b[3]))*dpr+margin)/grid.pixels)*grid.pixels;
 const width=right-left,height=bottom-top;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0)return null;
 return {grid,left,top,right,bottom,width,height,
  css:{left:left/dpr,top:top/dpr,width:width/dpr,height:height/dpr},
  sourceBounds:snapped.map(([x0,y0,x1,y1])=>[x0*dpr-left,y0*dpr-top,x1*dpr-left,y1*dpr-top])};
}

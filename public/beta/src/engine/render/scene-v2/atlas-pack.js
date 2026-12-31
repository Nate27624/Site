// Deterministic compact shelf packing for a small band of projection slots.
// Each source has already been padded to its own device-pixel box; integer
// atlas placement never changes its fractional sampling origin.
export function packAtlas(items,{maxWidth=4096,maxHeight=4096,maxArea=Infinity}={}){
 if(!Array.isArray(items)||!items.length)return null;
 const ids=new Set();
 for(const i of items){
  if(typeof i.id!=='string'||ids.has(i.id)||!Number.isSafeInteger(i.width)||!Number.isSafeInteger(i.height)||i.width<1||i.height<1||
     i.width>maxWidth||i.height>maxHeight)return null;
  ids.add(i.id);
 }
 const sorted=[...items].sort((a,b)=>b.height-a.height||b.width-a.width||a.id.localeCompare(b.id));
 const minWidth=Math.max(...items.map(i=>i.width)),total=items.reduce((n,i)=>n+i.width*i.height,0);
 if(total>maxArea)return null;
 const widths=new Set([minWidth,Math.min(maxWidth,Math.ceil(Math.sqrt(total))),Math.min(maxWidth,items.reduce((n,i)=>n+i.width,0)),maxWidth]);
 // Shelf boundaries shift only when a row can hold a different subset.
 // Include simple cumulative widths and a bounded range of practical sizes.
 let sum=0;for(const i of sorted){sum+=i.width;if(sum<=maxWidth)widths.add(sum);}
 const step=Math.max(1,Math.ceil((maxWidth-minWidth)/40));
 for(let w=minWidth;w<=maxWidth;w+=step)widths.add(w);
 let best=null;
 for(const limit of widths){
  if(limit<minWidth)continue;
  let x=0,y=0,shelf=0,width=0;const slots=new Map();
  for(const i of sorted){
   if(x+i.width>limit&&x>0){y+=shelf;x=0;shelf=0;}
   slots.set(i.id,{x,y,width:i.width,height:i.height});
   x+=i.width;shelf=Math.max(shelf,i.height);width=Math.max(width,x);
  }
  const height=y+shelf,area=width*height;
  if(height>maxHeight||area>maxArea)continue;
  if(!best||area<best.area||(area===best.area&&Math.max(width,height)<Math.max(best.width,best.height)))best={width,height,area,slots};
 }
 return best;
}

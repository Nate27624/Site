// Exact integer-pixel depth mask. Consecutive rows containing the same
// horizontal alpha interval can share one rectangle. This changes only SVG
// encoding, not the sampled alpha levels, overlap threshold, or coverage.
export function depthMaskRectangles(width,height,fixedAlpha,liveRGBA){
 const lines=['','','',''];let covered=0,previous=[];
 const emit=r=>{lines[r.k]+='M'+r.x+' '+r.y+'h'+r.w+'v'+r.h+'H'+r.x+'Z'};
 for(let y=0;y<height;y++){
  let start=0,level=0,prior=0;const next=[];
  for(let x=0;x<=width;x++){
   const offset=y*width+x;
   const live=liveRGBA&&x<width?liveRGBA[offset*4+3]:0;
   const alpha=fixedAlpha&&x<width?live+fixedAlpha[offset]*(1-live/255):live;
   const k=alpha<78?0:alpha<139?1:alpha<206?2:3;
   if(k&&(x-48)**2+(y-52)**2<529)covered+=k;
   if(level===k)continue;
   if(level){
    while(prior<previous.length&&previous[prior].x<start)emit(previous[prior++]);
    let r=previous[prior];
    if(r&&r.x===start){
     prior++;
     if(r.k===level&&r.w===x-start){r.h++;next.push(r)}
     else{emit(r);next.push({x:start,y,w:x-start,h:1,k:level})}
    }else next.push({x:start,y,w:x-start,h:1,k:level});
   }
   start=x;level=k;
  }
  while(prior<previous.length)emit(previous[prior++]);
  previous=next;
 }
 previous.forEach(emit);
 return {lines,covered};
}

// Conservative hull of the authored absolute M/L/Q path. Quadratic
// curves lie inside their control-point hull. Any other command, malformed
// coordinate list, or empty path means that we must keep the original clip.
export function authoredForegroundBounds(path,box,source){
  if(typeof path!=="string"||!/^[MLQZ0-9.,\s-]+$/.test(path))return null;
  const coords=[];
  for(const match of path.matchAll(/([MLQZ])([^MLQZ]*)/g)){
    const [,op,raw]=match,nums=raw.match(/-?(?:\d+(?:\.\d*)?|\.\d+)/g)||[];
    if(raw.replace(/-?(?:\d+(?:\.\d*)?|\.\d+)/g,"").replace(/[\s,]/g,""))return null;
    const stride=op==="Q"?4:2;
    if(op==="Z"?nums.length!==0:!nums.length||nums.length%stride!==0)return null;
    for(let i=0;i<nums.length;i+=2)coords.push([Number(nums[i]),Number(nums[i+1])]);
  }
  if(!coords.length||!/^\s*M/.test(path))return null;
  const [x,y,w,h]=box,[a,b,c,d]=source;
  if(!(w>0&&h>0&&c>0&&d>0))return null;
  const xs=coords.map(p=>x+(p[0]-a)*w/c),ys=coords.map(p=>y+(p[1]-b)*h/d);
  if(![...xs,...ys].every(Number.isFinite))return null;
  const l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),b0=Math.max(...ys);
  return [l,t,r-l,b0-t];
}
// Only intersect overlapping rectangles. Unknown/disjoint authored supports
// conservatively retain the clip; this helper never changes its geometry.
export function shelfForegroundSupport(bounds,box){
  if(bounds.length!==2||bounds.some(v=>!v))return null;
  const l=Math.max(box[0],Math.min(...bounds.map(v=>v[0]))),
    t=Math.max(box[1],Math.min(...bounds.map(v=>v[1]))),
    r=Math.min(box[0]+box[2],Math.max(...bounds.map(v=>v[0]+v[2]))),
    b=Math.min(box[1]+box[3],Math.max(...bounds.map(v=>v[1]+v[3])));
  return r>l&&b>t?[l,t,r-l,b-t]:null;
}
export function restShelfClipRequired(support,dirtyWorld,scaleX,scaleY){
  if(!support||!dirtyWorld||!(scaleX>0&&scaleY>0&&Number.isFinite(scaleX)&&Number.isFinite(scaleY)))return true;
  // dirtyWorld already has one backing-pixel broad-phase padding. Keep
  // an additional two-pixel AA guard (and at least two world units).
  const gx=Math.max(2,2/scaleX),gy=Math.max(2,2/scaleY),[x,y,w,h]=support;
  return dirtyWorld.some(([l,t,dw,dh])=>x-gx<=l+dw&&x+w+gx>=l&&y-gy<=t+dh&&y+h+gy>=t);
}

// Two independent depth surfaces share this immutable-pose equality
// contract. Source paints and geometry events set the caller's dirty bit.
export function matchesStationaryPose(watchPaint,cache,x,y,s,layout){
 return watchPaint&&!cache.dirty&&cache.x===x&&cache.y===y&&cache.s===s&&cache.layout===layout;
}
export function rememberStationaryPose(cache,x,y,s,layout){
 cache.dirty=false;cache.x=x;cache.y=y;cache.s=s;cache.layout=layout;
}

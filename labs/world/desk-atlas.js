// One native chair surface projection, sampled in 96 evenly spaced headings.
// The rider foreground is independent of the texture and has the same pivot.
export const DESK_ATLAS=Object.freeze({count:96,columns:12,rows:8,width:161,height:163,
 sourceWidth:159,sourceHeight:161,padX:13,padTop:15,designWidth:80,designHeight:92});
export function deskFrame(angle){
 const tau=2*Math.PI;return ((Math.round(angle/tau*DESK_ATLAS.count)%DESK_ATLAS.count)+DESK_ATLAS.count)%DESK_ATLAS.count;
}
export function deskCell(angle){
 const a=DESK_ATLAS,i=deskFrame(angle);
 return [(i%a.columns)*a.width+1,Math.floor(i/a.columns)*a.height+1,a.sourceWidth,a.sourceHeight];
}

export function deskCompactDraw(entry,box){
 const [x,y,w,h]=box,[l,t]=entry.offset,c=entry.cell;
 return {source:c,dest:[x+l*w/159,y+t*h/161,c[2]*w/159,c[3]*h/161]};
}

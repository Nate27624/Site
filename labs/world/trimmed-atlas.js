// Original source-local cell is cropped offline only where alpha is zero.
// Convert the trim offset to the exact previous destination affine.
// A missing compact entry retains the native untrimmed atlas format.
export function trimmedDestination(entry,[x,y,w,h]){
 const [fw,fh]=entry.full,[l,t]=entry.offset,[,,cw,ch]=entry.cell;
 return [x+l*w/fw,y+t*h/fh,cw*w/fw,ch*h/fh];
}
export function drawTrimmed(ctx,image,entry,source,dest){
 if(!entry){ctx.drawImage(image,...source,...dest);return;}
 ctx.drawImage(image,...entry.cell,...trimmedDestination(entry,dest));
}

// The source coordinates and transform pivot do not move when a transparent
// host-following surface is cropped. Its backing density remains identical.
export function hostCropStyle(style,w,h,crop){
 const [x,y,cw,ch]=crop;
 const width=parseFloat(style.width),height=parseFloat(style.height);
 const origin=(style.transformOrigin||'50% 50%').split(/\s+/);
 const px=parseFloat(origin[0]||'50')/100*w,py=parseFloat(origin[1]||'50')/100*h;
 return {left:'calc('+style.left+' + '+width*x/w+'%)',top:'calc('+style.top+' + '+height*y/h+'%)',
  width:width*cw/w+'%',height:height*ch/h+'%',transformOrigin:(px-x)/cw*100+'% '+(py-y)/ch*100+'%'};
}
// Conservative analytic envelope of the existing exhaust streaks/nozzle halo,
// including filter/antialias margin across all phases of their continuous loop.
export const rocketExhaustCrop=Object.freeze([120,44,180,92]);

// Explicitly model the CSS effects that the sharp GPU experiment can
// spell in its atlas pass. Never silently drop an unknown clipping/mask.
function lengthFraction(value,size){
 if(value==='0'||value==='0px'||value==='0%')return 0;
 if(/^[-+]?\d*\.?\d+%$/.test(value))return parseFloat(value)/100;
 if(/^[-+]?\d*\.?\d+px$/.test(value)&&size>0)return parseFloat(value)/size;
 return NaN;
}
export function sourceEffects(style){
 const clip=[0,0,1,1],ramp=[0,0];let error=null;
 if(style.clipPath&&style.clipPath!=='none'){
  const match=/^inset\(([^()]*)\)$/.exec(style.clipPath),tokens=match?.[1].trim().split(/\s+/)??[];
  if(tokens.length<1||tokens.length>4)error='Unsupported clip '+style.clipPath;
  else{
   const [top,right=top,bottom=top,left=right]=tokens,w=parseFloat(style.width),h=parseFloat(style.height);
   const values=[lengthFraction(left,w),lengthFraction(top,h),1-lengthFraction(right,w),1-lengthFraction(bottom,h)];
   if(values.some(v=>!Number.isFinite(v)||v<0||v>1)||values[2]<values[0]||values[3]<values[1])error='Unsupported clip '+style.clipPath;
   else clip.splice(0,4,...values);
  }
 }
 if(style.maskImage&&style.maskImage!=='none'){
  // Current rocket uses this exact horizontal transparent-to-opaque mask;
  // other gradients, images and layered masks remain native-only.
  const match=/^linear-gradient\(to right, (?:transparent|rgba\(0, 0, 0, 0\)) (\d+(?:\.\d+)?)%, (?:#000|rgb\(0, 0, 0\)) (\d+(?:\.\d+)?)%\)$/.exec(style.maskImage);
  if(match&&+match[1]<+match[2]&&+match[2]<=100)ramp.splice(0,2,+match[1]/100,+match[2]/100);
  else error='Unsupported mask '+style.maskImage;
 }
 if(style.mixBlendMode&&style.mixBlendMode!=='normal')error='Unsupported blend '+style.mixBlendMode;
 if(style.filter&&style.filter!=='none')error='Unsupported filter '+style.filter;
 return {clip,ramp,error};
}
export function sameSourceEffects(a,b){return !a&&!b||!!a&&!!b&&a.error===b.error&&a.clip.every((v,i)=>v===b.clip[i])&&a.ramp.every((v,i)=>v===b.ramp[i]);}

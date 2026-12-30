// Same authored stand-off, rim alignment and sip timing as the native player.
// Source masks are prepared offline; no canvas readback at runtime.
export const mugs=Object.freeze([
 {name:"left",center:[463.5,450],box:[449,435,478,463],source:[44,57,59,51]},
 {name:"right",center:[550.5,450],box:[541,438,560,460],source:[220,62,40,39]}
]);
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
export function mugPose(mug,table,size,rear,elapsed,still=false,previous=null){
 const [l,t,w,h]=table,[sw,sh]=size,[x,y,cw,ch]=mug.source;
 const side=mug.name==="left"?1:-1,mx=l+(x+cw/2)*w/sw,my=t+(y+ch/2)*h/sh,W=cw*w/sw,H=ch*h/sh;
 const clearTop=left=>{
  const lo=Math.max(0,Math.floor((left-l-1)*sw/w)),hi=Math.min(sw-1,Math.ceil((left+36-l)*sw/w));
  let edge=sh;for(let col=lo;col<=hi;col++)edge=Math.min(edge,rear[col]);
  return t+edge*h/sh-35-2.25;
 };
 const step=Math.max(11,Math.min(16,w*.088)),rx=mx-side*step-15,ry=Math.min(my-18,clearTop(rx));
 const adjacent=previous&&Math.abs(previous[0]-15-rx)<8&&Math.abs(previous[1]-32-ry)<16&&previous[1]-32<=clearTop(previous[0]-15);
 const fromX=adjacent?previous[0]-15:rx-2.5*side,fromY=adjacent?previous[1]-32:ry-5;
 const ms=elapsed*1000,approach=still?1:ease(ms/265);
 const lift=still?1:ms<310?0:ms<795?ease((ms-310)/485):ms<1280?1:1-ease((ms-1280)/465);
 const reach=still?1:ms<310?ease((ms-150)/160):ms<1745?1:1-ease((ms-1745)/235);
 const left=fromX+(rx-fromX)*approach+side*1.7*lift,top=Math.min(fromY+(ry-fromY)*approach-.7*lift,clearTop(left));
 const contact=still?1:ease((ms-640)/155)*(1-ease((ms-1260)/135));
 const angle=-side*(.50*lift+.12*contact),sinA=Math.sin(angle),cosA=Math.cos(angle),rimX=-side*W*.13,rimY=-H*.40;
 const drinkX=15.4+side*2.4-(rimX*cosA-rimY*sinA),drinkY=17.6-(rimX*sinA+rimY*cosA);
 const cupX=mx-left+(drinkX-(mx-left))*lift+side*2.7*Math.sin(Math.PI*lift);
 const cupY=my-top+(drinkY-(my-top))*lift-6.5*Math.sin(Math.PI*lift);
 const ax=15+side*7.8,ay=20.2,gripX=-side*W*.34,gripY=H*.17;
 const gx=ax+(cupX+gripX*cosA-gripY*sinA-ax)*reach,gy=ay+(cupY+gripX*sinA+gripY*cosA-ay)*reach;
 return {name:mug.name,point:[left+15,top+32],left,top,heading:-Math.PI/2+.16*side,holding:still||(ms>=310&&ms<1745),done:ms>(still?750:2000),
   contact,reach,cup:[cupX,cupY,W,H,angle],arm:[ax,ay,ax+(gx-ax)*.56,ay+(gy-ay)*.45+3.2*reach,gx,gy],
   clearance:clearTop(left)-top+2.25,distance:Math.abs(mx-(left+15))};
}

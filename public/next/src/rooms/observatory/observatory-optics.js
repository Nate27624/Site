import {registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {bindDrawRegistration} from "../../engine/render/room-drawing.js";

// Conservative bound of the animated chart at both authored densities.
export const projectorGlassDirtyRect=Object.freeze([20,6,240,130]);
export const projectorBaseDirtyRect=Object.freeze([43,20,64,62]);
// The chart's source-space motion is bounded, but the host draws at either
// density. Project its actual area rather than uploading the larger shared
// density-independent union every time.
export function projectorGlassDirtyBounds(m,width,height){
 const corners=[[897,264],[1014,264],[897,329],[1014,329]].map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]);
 const l=Math.max(0,Math.floor(Math.min(...corners.map(c=>c[0])))-2),t=Math.max(0,Math.floor(Math.min(...corners.map(c=>c[1])))-2);
 const r=Math.min(width,Math.ceil(Math.max(...corners.map(c=>c[0])))+2),b=Math.min(height,Math.ceil(Math.max(...corners.map(c=>c[1])))+2);
 return r>l&&b>t?[l,t,r-l,b-t]:null;
}
export function registerObservatoryProjector({registerArt,getContext,setContext,lookup,
 chart,cyan,halo,path,ramp,star}) {
 const $=lookup,{sin,cos}=Math;
 let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
// One transform in the editor, two depth planes during play.
const glass=document.createElement('canvas');glass.id='layered-star-projector-glass';registerVisualSurface(glass);
glass.width=304;glass.height=240;glass.setAttribute('aria-hidden','true');
const glassPen=canvas2D(glass);
art('star-projector','Star projector',[663,232,152,120],[865,253,180,148],(t,a)=>{
 // Keep the transparent chart in its original depth plane.
 const reveal=Math.exp(-a*.9);
 halo(954,316,35,'#56ebff',.08+.28*reveal);
 const base=g,transform=base.getTransform();
 g=glassPen;setContext(g);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,304,240);
 g.save();g.setTransform(transform);g.globalAlpha=.48+.52*reveal;g.translate(-8,1.4*sin(t)-5*Math.exp(-a));
 g.fillStyle=ramp(0,270,0,327,'#32bdff4f','#1465c788','#285fb15e');
 g.fillRect(906,272,114,54);
 g.globalCompositeOperation='lighter';
 g.drawImage(chart,906,272);
 path('#7bffff70',.65,906,274+(t*7)%50,1020,274+(t*7)%50);
 for(let i=0;i<3;i++)star(924+i*34+9*cos(t+i),300+10*sin(t+i),1.6,cyan);
 g.restore();g=base;setContext(g);notifyVisualPaint(glass,projectorGlassDirtyBounds(transform,glass.width,glass.height));
},{dirtyRect:projectorBaseDirtyRect});
const projector=$('layered-star-projector');
projector.after(glass);
function syncGlass(){
 glass.style.cssText=projector.style.cssText;
 glass.style.pointerEvents='none';
 glass.hidden=projector.hidden;
}
glass.className='chart-glass';
new MutationObserver(syncGlass).observe(projector,{attributes:true,attributeFilter:['style','hidden']});syncGlass();
}

export function registerObservatoryTelescope({registerArt,getContext,contact,cut,halo,oval,path,pivot,star}) {
 const {sin,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
art('brass-scope','Brass telescope',[607,177,105,135],[772,216,148,178],(t,a)=>{
 const feet=[[818,375],[847,382],[871,375]];
 g.save();g.translate(846,378);g.rotate(-.15);contact(0,1,41,8.2);g.restore();
 for(const [x,y] of feet){
  g.save();g.translate(x,y);g.rotate(-.31);g.scale(1,.48);contact(-7,1,17,5.8);g.restore();
  contact(x,y+.5,5.5,2.7);
 }
 // The four struts surround actual openings in the stand.
 cut('M826.8 347.6L843.6 342.4 843.6 346.2 827.2 350.6Z M848.6 342.4L863.8 347.6 863.8 350.4 848.6 346.2Z M827 350.2L845.2 354.4 845.2 357.8 826.8 353.2Z M848.8 354.6L864.6 350.2 864.6 353.2 848.8 357.8Z');
 cut('M836.4 313.2L840 314.4 829.4 349.2 828.2 353 820.6 372.8Q821 377.8 815.2 376L815.2 373.2 823 352.4 823.6 348.6Z M843 315L848.6 315.2 849.4 353 849.6 357.4 850 375.6Q852 382.6 846.4 383Q842.8 382.4 843.6 376.4L843.8 357 842.8 352.2Z M850 314.6L854.4 314 866.6 348 867.6 352.4 874.4 371.4Q875.6 376.8 869.8 376L867.6 374.4 861.6 353.6 860.6 349.8Z');
 cut('M837.6 294.2L849 287Q853.2 289 852.6 296.4L850.2 299.8 851.6 304.8Q856.8 306 854.8 313.2Q847.2 317 835.2 313Q832.2 307 839.8 305.2L840.8 299.8Z');
 for(const [x,y] of feet){
  oval(x,y+.1,3.25,1.45,'#402b36','#2c222f',.4);
  oval(x,y-.5,2.95,1.05,'#9c735b');
  path('#c49a7170',.58,x-2.3,y-.9,x+.7,y-1.15);
 }
 const focus=sin(PI*Math.min(1,a/3.3));
 pivot(845,293,-.34*focus*focus+.004*sin(t*.53),()=>{
  cut('M799.8 300L809.8 294 812 291 814.4 290.2 816.8 285.2 820.6 281.6 823 281.4 828.8 278 831.6 274.6 842.6 269.2 847.8 265.2 852.6 262.8 856.8 262.2 867 255.4Q869 247.8 875.4 248C886.4 249 895.2 269.2 886.2 275.2L882 278 879.6 276.2 866.2 283 862 283.4 858.6 286 853.4 287.8 839.2 294.6 835.6 294.2 829.8 296.8 824.6 297.2 818.6 300.2 810.4 301 802.4 304.4Z');
  halo(884,259,12,'#b2ddff',.15+.13*focus);
  star(885,257,.7+2.9*focus,'#e7f7ff');
 });
});
 }

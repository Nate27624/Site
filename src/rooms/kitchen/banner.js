import { bindDrawRegistration } from "../../engine/render/room-drawing.js";
export function registerKitchenBanner({registerArt,getContext,cut}) {
 const {sin}=Math;let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
art('sun-banner','Kitchen • embroidered pennant',[1,206,79,142],[0,280,100,180],(t,a)=>{
 g.translate(48,300);g.rotate(.014*sin(t*.88)+.095*Math.exp(-a*2)*sin(6*a));g.translate(-48,-300);cut('M16 345.5L25.5 339.5 46.5 307.5 44.5 300 49.5 293 52 305 49 308 27.5 340 67 332.5 49 308.5 51 307.5 70 331.5 78.5 329.5 81.5 335 71.5 338.5 71 437.5 49.5 421.5 25.5 443.5 25.5 350 18.5 349.5Z');
});
}

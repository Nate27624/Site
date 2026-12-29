// Authored pressure envelope, quantized exactly as the native kitchen.
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>v*v*(3-2*v);
export function stoolPressure(p,q){
 const u=clamp(p/.17),v=clamp(q/.31),load=smooth(u)*(1-smooth(v));
 const relax=p>0&&p<.8?Math.sin(p*16)*Math.exp(-p*6):0;
 const unload=q>0&&q<.48?Math.sin(q*18)*Math.exp(-q*6):0;
 return Math.round((1.65*load+.94*relax*(1-v)-.68*unload)*24);
}
export function stoolCell(n,cell=[62,80]){
 if(!Number.isInteger(n)||n< -18||n>60)throw new RangeError('Unbaked stool pressure');
 const i=n+18,[w,h]=cell;return [(i%10)*w+1,Math.floor(i/10)*h+1,w-2,h-2];
}
export function createStoolPressure(){
 const seats=Array.from({length:3},()=>({sat:Infinity,released:Infinity}));let active=null;
 return {
  start(i,t,still){if(active!==null)seats[active].released=t;active=still?null:i;if(active!==null)seats[i]={sat:t,released:Infinity};},
  release(t){if(active!==null){seats[active].released=t;active=null;}},
  read(t,still=false){return seats.map(s=>still?0:stoolPressure(t-s.sat-.32,t-s.released));}
 };
}

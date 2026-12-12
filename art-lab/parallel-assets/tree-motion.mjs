export const W=296,H=248,N=24,MS=160;
export function shift(y,i){const t=Math.max(0,(184-y)/184);return Math.round(4*t*t*Math.sin(2*Math.PI*i/N));}
export function petal(seed,age){const t=(age-(seed%7)*75)/1000;if(t<0||t>2.7)return null;return {dx:Math.round((7+seed%9)*t+8*Math.sin(t*3+seed)-8*Math.sin(seed)),dy:Math.round(12*t+14*t*t),alpha:Math.max(0,Math.min(1,(2.7-t)*2)),flip:Math.floor(t*5+seed)%2};}
export function framePixels(src,i){const out=new Uint8ClampedArray(src.length);for(let y=0;y<H;y++){const d=shift(y,i),from=Math.max(0,-d),to=Math.min(W,W-d);out.set(src.subarray((y*W+from)*4,(y*W+to)*4),(y*W+from+d)*4)}return out}

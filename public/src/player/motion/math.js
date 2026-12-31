// Pure motion interpolation shared by the desk model and player controller.
export const deskClamp=n=>Math.max(0,Math.min(1,n));
export const deskEase=t=>t*t*(3-2*t);
export const deskMix=(a,b,t)=>a+(b-a)*t;
export const deskTurnDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

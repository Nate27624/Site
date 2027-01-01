// Distance-sampled authored trail and wheel cels. No stage or DOM state.
export const exhaustPalette={r:"#a74736",o:"#f07836",y:"#ffbf51",w:"#fff0a8",d:"#4c5264",s:"#a8aab0",l:"#e6e2db"};
export const exhaustCels={
 flame:[
 ["...r...","...o...","..oy.r.","..owy..",".royyo.",".oywyo.","royyyor",".orrro."],
 [".r.....",".o..r..",".yo.o..",".yowyo.","roywyo.","royyyor",".orrr.."],
 ["....r..","..r.o..","..o.y..",".oyoyo.",".oywyo.","royyyor",".orrro."],
 ["..r....","..o....",".oy..r.",".yw.oo.","roywyo.","royyyor",".orrro."]],
 smoke:[
 ["..dd...","..sld..",".dsssd.",".dssdd.","..dd..."],
 ["..ddd..",".dslsd.","dssllsd","dsssssd",".dssdd.","..ddd.."],
 [".ddd...","dssld..","dsslsdd",".dssssd","..dddd."]],
 ember:[[".y.","ywy",".o."],[".o.","oyo",".r."]]
};
export function exhaustProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 // Speed is CSS pixels per millisecond: only deliberate fast swipes ignite.
 if(v<1.2)return {fire:0,spacing:Infinity,size:0};
 const fire=Math.max(.35,Math.min(1,(v-1.2)/1.6+.35));
 return {fire,spacing:5-1.5*fire,size:1+fire*1.25};
}
// Smoke is a softer, distance-sampled trail at ordinary rolling speeds.
export function smokeProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 if(v<.12||exhaustProfile(v).fire)return {active:false,spacing:Infinity,energy:0};
 const energy=Math.min(1,(v-.12)/.9);
 return {active:true,spacing:6-2*energy,energy};
}
export function trailSamples(previous,current,spacing,carry,limit=64){
 const dx=current.x-previous.x,dy=current.y-previous.y,d=Math.hypot(dx,dy);
 if(d<.1)return {points:[],carry};
 let offset=spacing-Math.min(carry,spacing);
 if(d-offset>spacing*(limit-1))offset+=Math.floor((d-offset)/spacing-(limit-1))*spacing;
 const points=[];
 for(;offset<=d&&points.length<limit;offset+=spacing){const t=offset/d;points.push({x:previous.x+dx*t,y:previous.y+dy*t,t});}
 return {points,carry:(carry+d)%spacing};
}
export function wheelTravelAngle(angle,dx,dy,radius=4.5){
 const sign=Math.abs(dx)>=Math.abs(dy)*.2?Math.sign(dx):Math.sign(dy);
 return (angle+sign*Math.hypot(dx,dy)*180/(Math.PI*radius))%360;
}
// Eight authored cel-like wheel poses. Distance selects the frame, not time,
// so stationary wheels never spin and reversing travel reverses the sequence.
export function cartoonWheelPose(angle){
 const frame=Math.floor(((angle%360+360)%360)/45);
 const poses=[
  [0,1,1,0,0],[45,.86,1.17,1,-2],[90,1.24,.80,2,1.5],[135,1.08,.94,3,.75],
  [180,1,1,4,0],[225,.86,1.17,5,-2],[270,1.24,.80,6,1.5],[315,1.08,.94,7,.75]
 ];
 const [rotation,wide,tall,tread,bounce]=poses[frame];
 return {frame,rotation,wide,tall,tread,bounce};
}
export function drawExhaustCel(g,cel,x,y,scale,alpha){
 g.globalAlpha=alpha;const left=Math.round(x-cel[0].length*scale/2),top=Math.round(y-cel.length*scale);
 for(let j=0;j<cel.length;j++)for(let i=0;i<cel[j].length;i++){const color=exhaustPalette[cel[j][i]];if(!color)continue;g.fillStyle=color;g.fillRect(left+i*scale,top+j*scale,scale,scale);}
}

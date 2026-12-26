import {joinHearth} from './bistro-hearth-art.js';
import {panSpecs,stoolSpecs,outline} from './bistro-art-data.js';

// The original authored masonry and contact shadows are built in one
// deterministic off-DOM raster. The same painter accepts an HTML canvas or
// an OffscreenCanvas factory; no mounting, interaction or timing state.
export function buildBistroMasonry(art,scale,canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}){
 const {sin,cos,PI}=Math;
 const source=canvas(530,506),b=source.getContext('2d');b.drawImage(art,0,0);
 function surface(id,x,y,w,h){
  const c=canvas(w*scale,h*scale),g=c.getContext('2d');
  g.setTransform(scale,0,0,scale,-x*scale,-y*scale);return g;
 }
 function draw(g,path,from){g.save();g.clip(new Path2D(path));g.drawImage(from,0,0);g.restore();}
 const rectified=canvas(376,470),registered=rectified.getContext('2d',{willReadFrequently:true});
 const slope=.22;
 registered.setTransform(1,slope,0,1,0,0);
 registered.drawImage(art,0,0);
 const finish=canvas(376,470),material=finish.getContext('2d',{willReadFrequently:true});
 // Copy two uninterrupted drawers and the countertop nosing at their
 // existing pitch. The final joint follows the intact corner drawer.
 material.drawImage(rectified,191,401,68,54,246,401,68,54);
 material.drawImage(rectified,258,401,3,54,313,401,10,54);
 // The parts of the backsplash hidden by the chef are lit by the same
 // arch lamp. Use the warm edge colors of the original brick courses,
 // interpolated across the wall with soft corners and fine stone grain.
 const knots=[
  [344,[242,142,48],[250,171,70]],
  [352,[229,140,46],[246,155,63]],
  [355,[203,106,32],[223,116,48]],
  [358,[247,153,53],[246,154,54]],
  [377,[239,131,43],[248,141,55]],
  [381,[214,109,33],[220,116,45]],
  [384,[249,167,65],[253,170,72]],
  [395,[229,131,49],[239,130,57]],
  [398,[184,84,32],[203,99,44]],
  [401,[243,178,102],[246,176,99]],
  [405,[250,212,140],[252,201,126]]
 ];
 const tile=material.getImageData(239,343,89,63),mortarPixels=tile.data;
 for(let j=0;j<63;j++){
  const y=343+j;
  let n=1;while(n<knots.length-1&&y>knots[n][0])n++;
  const [p0,west0,east0]=knots[n-1],[p1,west1,east1]=knots[n];
  const v=Math.min(1,Math.max(0,(y-p0)/(p1-p0)));
  for(let i=0;i<89;i++){
   const x=239+i,idx=(j*89+i)*4,u=Math.min(1,Math.max(0,(x-246)/73));
   const phase=(x+3*(y>357)+18*(y>383))%36;
   const mortar=y<396 ? Math.exp(-(((phase-16)/1.45)**2)) : 0;
   const jitter=((Math.imul(x*137+j*237,2654435761)>>>19)&31)/31-.5;
   const grain=5.4*jitter+2.3*cos(x*.32-y*.18)+2.1*sin(x*.22+y*.49);
   const lamp=7*sin(PI*u)*Math.max(0,1-(y-344)/56);
   for(let k=0;k<3;k++){
    const a=west0[k]*(1-u)+east0[k]*u,d=west1[k]*(1-u)+east1[k]*u;
    const val=a*(1-v)+d*v+grain+lamp-mortar*(k===0?18:13);
    mortarPixels[idx+k]=y<401?val:mortarPixels[idx+k]*v+val*(1-v);
   }
   mortarPixels[idx+3]=255;
  }
 }
 material.putImageData(tile,239,343);
 // The blend just covers the old character, retaining original shelves,
 // other objects, and intact corners around the cleaned area.
 const stencil=canvas(376,470),mask=stencil.getContext('2d');
 mask.filter='blur(3px)';
 mask.fill(new Path2D('M239 350Q258 345 276 348Q301 348 307 361Q322 373 306 384L310 392Q321 399 319 412L309 427Q325 437 313 451L269 454 255 447 258 422Q252 414 250 405L254 387 247 376Q240 368 239 350Z'));
 material.globalCompositeOperation='destination-in';material.drawImage(stencil,0,0);
 b.save();b.transform(1,-slope,0,1,0,0);b.drawImage(finish,0,0);b.restore();
 // Lift the actual handles and cookware without carrying a ring of the
 // backsplash with them. Repair only the original silhouettes and their
 // painted shadows; borrow from nearby pixels along the same brick course.

 const tex=canvas(143,82),panWall=tex.getContext('2d'),region=[299,241,143,82];
 panWall.drawImage(art,...region,0,0,143,82);
 const nearby=panWall.getImageData(0,0,143,82),repair=panWall.createImageData(143,82);
 const course=x=>(x-345)*(x<345?-.195:.155);
 const masked=(x,y)=>{
  let coverage=0;
  for(const [cx,cy,rx,ry,hinge,hx] of panSpecs){
   const basin=1.6-Math.hypot((x-cx-.75)/(rx+1.2),(y-cy-2.7)/(ry+1.2))*1.27;
   const lever=y>hinge+4&&y<cy-ry+2?(4.2-Math.abs(x-hx-.72))*.38:0;
   coverage=Math.max(coverage,basin,lever);
  }
  return Math.min(1,Math.max(0,coverage));
 };
 function sample(x,y){
  const i=Math.round(x-region[0]),j=Math.round(y-region[1]);
  if(i<0||i>=143||j<0||j>=82)return null;
  const idx=(j*143+i)*4,a=nearby.data;
  if(a[idx]<98||a[idx+1]>a[idx]*.85||a[idx+2]>a[idx]*.57)return null;
  return [a[idx],a[idx+1],a[idx+2]];
 }
 for(let j=0;j<82;j++)for(let i=0;i<143;i++){
  const x=region[0]+i,y=region[1]+j,k=(j*143+i)*4;
  const f=masked(x,y);
  if(f<.025)continue;
  const values=[];
  // Interpolate along both sides of the same mortar horizon. Filtering
  // excludes the steam already painted into the stove side of the atlas.
  for(const dir of [-1,1]){
   for(let d=3;d<61;d+=2){
    const sx=x+d*dir,sy=y+course(sx)-course(x);
    if(masked(sx,sy)>.025||(sx>=397&&sx<=408&&sy>279)||(sx>=357&&sy>310))continue;
    const c=sample(sx,sy);
    if(c){values.push([c,1/(5+d),sx]);break}
   }
  }
  if(!values.length)continue;
  const grain=1.1*sin(x*1.04+y*.27)+.8*sin(x*.625-y*.8);
  const total=values.reduce((sum,v)=>sum+v[1],0);
  for(let c=0;c<3;c++)repair.data[k+c]=values.reduce((sum,[rgb,w,sx])=>sum+(rgb[c]+(sx-x)*(.34-c*.05))*w,0)/total+grain;
  const edge=Math.min(1,f*1.55);
  repair.data[k+3]=255*edge*edge*(3-2*edge);
 }
 panWall.putImageData(repair,0,0);
 // Soften tiny interpolation transitions while retaining the exact stencil
 // at the original rack and circular shadows.
 const softened=canvas(143,82),soft=softened.getContext('2d');
 soft.filter='blur(1.15px)';soft.drawImage(tex,0,0);
 const blurred=soft.getImageData(0,0,143,82).data;
 for(let i=0;i<repair.data.length;i+=4){
  if(repair.data[i+3]<4||blurred[i+3]<6)continue;
  for(let c=0;c<3;c++)repair.data[i+c]=.18*repair.data[i+c]+.82*blurred[i+c];
 }
 panWall.putImageData(repair,0,0);
 b.drawImage(tex,region[0],region[1]);
 const apron=surface('hearth-landing',143,350,419,201);
 function shadow(x,y,w,h,angle,opacity){
  apron.save();apron.translate(x,y);apron.rotate(angle);apron.scale(w,h);
  const f=apron.createRadialGradient(0,0,0,0,0,1);
  f.addColorStop(0,'#31162d');f.addColorStop(.53,'#31162d99');f.addColorStop(1,'#31162d00');
  apron.globalAlpha=opacity;apron.fillStyle=f;apron.fillRect(-1,-1,2,2);apron.restore()
 }
 shadow(364,465,144,28,-.21,.57);
 shadow(385,464,120,8,-.21,.47);
 shadow(484,421,65,22,.12,.55);
 shadow(246,483,61,18,.31,.47);
 // Keep the whole stove arch in a single texture through the shared pier.
 const wall=surface('hearth-arches',42,118,496,388);
 draw(wall,outline,source);
 const stone=surface('gateway-stonework',466,190,204,285);
 joinHearth(stone,art,canvas);
 for(const [,x,y] of stoolSpecs){
  shadow(x+1,y+45,26,7,-.17,.46);
  for(const dx of [-18,0,18])shadow(x+dx,y+(dx?44:48),5,2.5,-.17,.72);
 }
 // Extend the local tile pattern behind the three stool legs.
  wall.save();wall.clip(new Path2D('M314 433L469 402V469L314 499Z'));
  wall.clearRect(314,402,156,99);wall.restore();
 const masonry=surface('gateway-stonework',42,118,628,433);
 masonry.drawImage(apron.canvas,143,350,419,201);
 masonry.drawImage(wall.canvas,42,118,496,388);
 masonry.drawImage(stone.canvas,466,190,204,285);
 const pin=stone.canvas.pin;
 masonry.canvas.pin={...pin,x:pin.x+scale*(466-42),y:pin.y+scale*(190-118)};
 return {canvas:masonry.canvas,pin:masonry.canvas.pin};
}

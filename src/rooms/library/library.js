import {defineAuthoredSplit} from '../../engine/render/authored-split-paint.js';
import {retainedRasterPart} from '../../engine/render/retained-raster-art.js';
import {retainedHaloPart} from '../../engine/render/radial-light.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Bookshelf and journal art and reactions. Library owns its book pointer,
// shelf state and page textures; the renderer owns atlas and paint clock.
export function registerLibrary({registerSprite,registerArt,registerNook,getContext,setContext,getTime,
 stage,getAccents,motion,reduce,gold,cyan,contact,halo,oval,path,ramp,cut,pivot,star,bakedGroundLight,journalAtlas=null,captureJournalTile=null,Path=globalThis.Path2D}) {
 const {sin,cos,PI}=Math;
 let g,accents;
 const enter=context=>{g=context;accents=getAccents();};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
 const nookPart=bindDrawRegistration(registerNook,5,getContext,enter,true);
// Each row uses its own sloping shelf baseline. Store the current pose on
// reversal so a second click during the cascade never snaps a spine.
const shelves=new Map();
function rowOfBooks(id,edges,heights,y,slope,delay=0,enclosed=false){
 const row={edges,heights,y,slope,delay,enclosed,angles:heights.map(()=>0),lifts:heights.map(()=>0)};
 if(!shelves.has(id))shelves.set(id,{down:false,start:-10,rows:[]});
 shelves.get(id).rows.push(row);
 return row;
}
function toggleShelf(id,now){
 const shelf=shelves.get(id);if(!shelf)return;
 shelf.down=!shelf.down;shelf.start=now;
 for(const row of shelf.rows){row.from=row.angles.slice();row.liftFrom=row.lifts.slice()}
}
function books(id,t,{stateOnly=false,alreadyAdvanced=false}={}){
 const shelf=shelves.get(id);
 if(!shelf.box&&!shelf.down&&t-shelf.start>1.85){
  if(!alreadyAdvanced)for(const row of shelf.rows){row.angles.fill(0);row.lifts.fill(0)}
  return;
 }
 for(const row of shelf.rows){
  const {edges,heights,y,slope,delay,enclosed}=row,n=heights.length;
  const base=x=>enclosed?y-(x-left)*slope:386-Math.max(0,x-1159)*.323;
  const left=edges[0],right=edges[n];
  if(enclosed&&!stateOnly){
   g.save();const bay=new Path('M'+left+' '+y+'L'+right+' '+base(right)+'v-24l-'+(right-left)+' '+(y-base(right))+'Z');
   g.clip(bay);g.fillStyle=ramp(0,y-28,0,y,'#211628','#43252c','#633831');
   g.fillRect(left,y-43,right-left,44);
  }
  for(let i=n-1;i>=0;i--){
   const x=edges[i],r=edges[i+1],b=base(r),h=heights[i];
   const elapsed=t-shelf.start-delay-(shelf.down?i:n-1-i)*.118;
   const u=Math.min(1,Math.max(0,elapsed/(shelf.down?.39:.57)));
   // Accelerate until contact and let the cover rebound once.
   const impact=Math.min(1,u/.74);
   const k=shelf.down?impact*impact-.045*Math.sin(PI*Math.max(0,u-.74)/.26)
                     :1-(1-u)**3+2.2*u*u*(1-u)**2;
   const target=shelf.down? (enclosed?.82:.92+.29*i/(n-1)):0;
   const angle=alreadyAdvanced?row.angles[i]:(row.angles[i]=(row.from?.[i]??0)*(1-k)+target*k);
   const lift=alreadyAdvanced?row.lifts[i]:(row.lifts[i]=(row.liftFrom?.[i]??0)*(1-u)+(shelf.down?0:Math.sin(PI*u)*(enclosed?2.6:4.5)));
   let pop=0;
   if(enclosed){
    if(alreadyAdvanced)pop=row.hover[i];
    else {
     const [bx,by,bw,bh]=shelf.box;
     const px=673+(bookPointer.x-bx)*60/bw,py=232+(bookPointer.y-by)*125/bh;
     const hovered=!shelf.down&&t-shelf.start>1.65&&px>=x&&px<r&&py<=b&&py>=b-h;
     row.hover??=heights.map(()=>0);
     pop=row.hover[i]+=(Number(hovered)-row.hover[i])*.39;
    }
   }
   // Native fixed-step callers preserve the exact spring/reversal update
   // but do not record any draw operations for undrawn simulation steps.
   if(stateOnly)continue;
   g.save();
   if(enclosed){
    if(pop>.005){
     g.translate(-1.4*pop,-3.6*pop);
     halo(r-3,b-h+5,7,'#ffca61',pop*.47);
    }
    const shift=14*Math.sin(angle)*(x-left)/(right-left);
    g.translate(-shift,shift*slope);
   }
   // Settle against the inclined shelf instead of floating above it.
   const settle=enclosed?0:Math.max(0,angle-.7)*4;
   g.translate(r,b-lift+settle);g.rotate(angle);g.translate(-r,-b);
   const top=b-h;
   const d=!enclosed&&i===0?'M1139 383L1139 354 1165 356 1165 385 1159 386Z':'M'+x+' '+base(x)+'L'+x+' '+(top+1)+'L'+r+' '+top+'L'+r+' '+b+'Z';
   g.fillStyle='#2c1529';g.fill(new Path(d));cut(d);
   if(!shelf.down&&u>0&&u<1){
    g.globalAlpha*=Math.sin(PI*u);
    halo(r-2,top+4,8,'#9bfaff',.66);star(r-2,top+2,2.3,gold);star(x+1,top+12-12*u,1.25,cyan);
   }
   g.restore();
  }
  if(enclosed&&!stateOnly)g.restore();
 }
}
const libraryArchSource=[0,0,192,300];
let libraryArchPaint=null;
function paintLibraryArchBase(paint){
 paint();
 // Seat the inner end of the roof rail behind the trailing leaves.
 g.fillStyle=ramp(94,0,107,0,'#44222a','#b56433','#663324','#321623');
 g.fillRect(94,12,13,30);path('#38172a',6,94,12,106,12);
 path('#efa259',3,94,10,106,10);path('#632d20',4,94,40,106,40);
}
function retainedLibraryArch(visual){
 let parts;
 return {parts(){
  if(!libraryArchPaint)return null;
  if(!parts){
   const base=retainedRasterPart(visual,libraryArchSource,libraryArchSource,ctx=>{
    const old=g,outer=getContext();g=ctx;setContext(ctx);
    try{paintLibraryArchBase(libraryArchPaint);}finally{g=old;setContext(outer);}
   });
   parts=[{id:'arch-and-rail',...base},retainedHaloPart(visual,libraryArchSource,{id:'arch-warm-light',x:64,y:167,r:54,color:'#ff9c32',alpha:t=>.16+.014*sin(t*.89)})];
  }
  return parts;
 },frame:t=>t};
}
nookPart('library-arch','Library • masonry arch',[503,80,150,222],libraryArchSource,
 'M0 38L11 33 5 26 16 26 22 12 26 23 39 17 38 30 51 27 57 17 64 18 74 6 77 19 89 22 84 32 91 43 116 38 144 38 144 20 100 16 100 11 145 14 153 10 162 15 162 32 187 37V65L180 66 180 80 188 80V98L175 103V248L152 254V178L49 199 47 182 32 179 25 174 10 180 0 192Z',
 defineAuthoredSplit((t,a,paint,{capture=false}={})=>{
  if(!capture)libraryArchPaint=paint;
  paintLibraryArchBase(paint);
 },t=>{
  halo(64,167,54,'#ff9c32',.16+.014*sin(t*.89));
 }),480,78,{retainedMotion:retainedLibraryArch});
// The two bays are one fitted unit beneath the original sill. Establish the
// floor by continuing the clock's front-foot line across the alcove.
const libraryPitch=.226;
const libraryFoot=x=>314.5-(x-546)*libraryPitch;
const libraryBackingBox=[541,200,89,124];
sprite('library-recess','Library • fitted walnut backing',libraryBackingBox,()=>{
 g.translate(-541,-200);
 const foot=libraryFoot;
 const timber=(d,material)=>{
  g.fillStyle=material;g.fill(new Path(d));
 };
 // Soft contact under the continuous plinth, projected into the floor.
 g.save();g.translate(585,foot(585)+.8);g.transform(1,-libraryPitch,0,1,0,0);
 contact(0,0,44,3.55);g.restore();
 timber(`M544 220L625 201V${foot(625)}L546 ${foot(546)}L544 ${foot(544)-1.2}Z`,
    ramp(544,215,624,301,'#5c392c','#3c282a','#261c23'));
 // Closely spaced grain in the same direction as the millwork, and a
 // narrow dark seam directly beneath the stone, never a flat cap.
 g.save();g.translate(544,220);g.transform(1,-.234,0,1,0,0);
 g.fillStyle=ramp(0,0,0,16,'#1e1521','#392326','#72452f','#442a28');g.fillRect(0,0,81,15);
 path('#d2925577',.9,1,7.1,79,7.1);
 path('#3a2525',1.5,1,12.77,80,12.77);
 for(let i=0;i<20;i++){
  const x=1+i*19%64,y=1.4+i*11%13;
  path(i%3?'#f5a46421':'#2a192650',.45,x,y,x+4+i*13%12,y+.22*sin(i));
 }
 g.restore();
 // The foot is a separate thickness of wood, not a drawn gold outline.
 // The bookcase faces can recede above this plinth without leaving holes.
 g.save();g.translate(546,foot(546));g.transform(1,-libraryPitch,0,1,0,0);
 g.fillStyle=ramp(0,-9,0,0,'#362125','#75513e','#62412f','#342631');
 g.fillRect(0,-9,79,9);
 path('#a77b56',.72,.5,-6.4,78.5,-6.4);
 path('#332332',.9,.1,-.62,78.9,-.62);
 for(let i=0;i<14;i++){
  const x=2+i*23%67,y=-2.4-i*17%6;
  path(i%2?'#c693602e':'#351e2c38',.46,x,y,x+3+i*9%9,y+.15*sin(i));
 }
 g.restore();
});
nookPart('library-ivy','Library • climbing ivy',[616,163,47,74],[145,112,67,105],
 'M151 136L158 132 166 137 171 124 177 128 179 117 184 121 181 132 193 128 190 134 184 138 197 140 193 144 178 142 185 149 174 147 179 154 171 153 176 163 169 161 174 174 168 170 171 186 164 180 164 197 157 207 155 194 159 182 153 188 156 174 151 176 154 161 149 167 149 152 145 150 154 144Z',
 (t,a,paint)=>pivot(169,135,.025*sin(.64*t)+.09*sin(a*5)*Math.exp(-2*a),paint));
nookPart('library-vine','Library • hanging vine',[505,124,45,110],[3,59,57,149],
 'M6 61L20 66 28 73 38 67 45 77 58 75 53 86 42 90 53 96 48 103 39 101 51 108 46 115 36 111 44 125 38 132 44 142 34 138 43 155 37 153 41 170 37 168 36 186 30 201 28 181 23 174 26 165 20 155 26 149 18 136 22 129 14 120 20 112 8 109 17 98 4 93 15 84Z',
 (t,a,paint)=>pivot(28,65,.023*sin(.48*t+2)+.07*sin(4*a)*Math.exp(-a),paint));
nookPart('reading-lamp','Library • amber lantern',[528,163,66,70],[32,112,85,94],
 'M67 143L72 134 76 143 88 151 86 155 86 176 90 180 73 185 56 181 59 176 59 155 56 151Z',
 defineAuthoredSplit((t,a,paint)=>paint(),(t,a)=>{
  halo(72,164,39,'#ffab35',.29+.016*sin(t*.93)+.3*Math.exp(-a));
  halo(73,174,16,'#ffcf57',.17);
 }));
const libraryIds=['observatory-library','library-east'];
const bookPointer={x:-1,y:-1};
stage.addEventListener('pointermove',event=>{
 const rect=stage.playerBounds?.()||stage.getBoundingClientRect();
 bookPointer.x=(event.clientX-rect.left)*1344/rect.width;
 bookPointer.y=(event.clientY-rect.top)*756/rect.height;
});
stage.addEventListener('pointerleave',()=>{bookPointer.x=bookPointer.y=-1});
// Keep the final pixels on each shelf canvas. Both bays tip on either click.
function shelfAtRest(id){
 const shelf=shelves.get(id);
 if(getTime()-shelf.start<2.5)return false;
 const [x,y,w,h]=shelf.box;
 if(!shelf.down&&bookPointer.x>=x&&bookPointer.x<=x+w&&bookPointer.y>=y&&bookPointer.y<=y+h)return false;
 return !shelf.rows.some(row=>row.hover?.some(pop=>pop>.005));
}
function bookPoseSnapshot(shelf){
 return {down:shelf.down,start:shelf.start,pointer:{...bookPointer},rows:shelf.rows.map(row=>({
  angles:row.angles.slice(),lifts:row.lifts.slice(),hover:row.hover?.slice(),from:row.from?.slice(),liftFrom:row.liftFrom?.slice()
 }))};
}
function restoreBookPose(shelf,snapshot){
 shelf.down=snapshot.down;shelf.start=snapshot.start;Object.assign(bookPointer,snapshot.pointer);
 shelf.rows.forEach((row,i)=>{
  const state=snapshot.rows[i];row.angles=state.angles.slice();row.lifts=state.lifts.slice();
  for(const key of ['hover','from','liftFrom'])if(state[key])row[key]=state[key].slice();else delete row[key];
 });
}
for(const [index,id] of libraryIds.entries()){
 // The casework and its three book rows use the same wall projection.
 const x=546+39.25*index;
 const box=[x,libraryFoot(x)-98.3,40,100.8];
 rowOfBooks(id,[682,690,696,702,708,714,719,723,727],[21,21,18,22,21,21,20,19],276,.21,0,true);
 rowOfBooks(id,[682,690,696,703,709,716,721,727],[18,20,18,21,19,19,18],307,.235,.14,true);
 rowOfBooks(id,[682,687,692,697,703,710,716,722,727],[19,19,20,19,20,20,18,18],338,.24,.28,true);
 const shelf=shelves.get(id);
 shelf.box=box;
 let priorPose;
 art(id,index?'Library • east bookcase':'Library • west bookcase',box,[673,232,60,125],defineAuthoredSplit(()=>{
  // Clip the source timber as three faces: the front plane and two exposed
  // outer returns. The joined center is a stile, not two shelf side panels.
  const silhouette=index
   ?'M674.2 248L730.5 234V339.4L679 353.7L674.2 352.3Z'
   :'M673 246.3L731.5 233.7V339.1L679 353.8L673 352Z';
  cut(silhouette);
  // Restore the original tabletop bullnose, excluding the source planters.
  cut('M673.1 244.3L683 244 697 241 715 237 730.8 233.8V238.4L711 244 687 250.3L676 252 673.1 249Z');
  g.save();g.translate(679,349.9);g.transform(1,-.27,0,1,0,0);
  path('#251c25',1.6,0,2.7,49.5,2.7);
  path('#b0825f9a',.76,.5,-1.9,49,-1.9);
  path('#422729a0',.55,2,.5,46,.5);
  g.restore();
 },(t,a,options)=>{
  const capture=options?.capture===true;
  const after=capture?bookPoseSnapshot(shelf):null;
  if(capture){if(!priorPose)throw Error('Library source pose unavailable');restoreBookPose(shelf,priorPose);}
  else if(options&&!options.poseAlreadyAdvanced)priorPose=bookPoseSnapshot(shelf);
  try{
   books(id,t,{alreadyAdvanced:options?.poseAlreadyAdvanced===true});
   for(const row of shelf.rows){
   const y=row.y-23;
   g.save();g.translate(682,y);g.transform(1,-row.slope,0,1,0,0);
   g.fillStyle=ramp(0,0,0,18,'#ffbd5447','#ff992000');g.fillRect(0,0,45,18);
    path('#ffcb7666',.9,1,0,44,0);g.restore();
   }
  }finally{if(after)restoreBookPose(shelf,after);}
 }));
}

// Both pieces share the same coordinates, but the pages move above the stand.
const lecternLight=bakedGroundLight(120,130,()=>{
 contact(67,105,52,10);
 contact(20,111,9,3);contact(49,119,10,3.4);contact(107,107,8,3);
});
nookPart('lectern','Library • walnut lectern',[542,240,97,106],[94,217,120,130],
 'M109 271L171 254 206 280 206 289 199 291 205 323 201 325 198 317 145 330 145 337 140 338 137 313 119 307 116 329 111 330 113 300 110 287 104 281Z M119 288L135 300 136 311 119 307Z M147 327L195 316 195 313 146 324Z M145 302L194 291 194 300 175 298 146 308Z',
 (t,a,paint)=>{lecternLight(94,217);paint()});
// Each strip of the top leaf carries its own source lettering. The two
// binding endpoints never move. The underlying paper stack and cover remain
// as the leaf curls, so there is no alpha fade or detached highlight.
const journalEdge=[[149,255],[172.2,249.8],[169.2,282.4],[197,274.3]];
const journalCurlFrames=new Map();
let journalPaper;
const journalFlat=(u,v)=>[0,1].map(i=>{
 const top=journalEdge[0][i]+(journalEdge[1][i]-journalEdge[0][i])*u;
 const bottom=journalEdge[2][i]+(journalEdge[3][i]-journalEdge[2][i])*u;
 return top+(bottom-top)*v;
});
function journalProject(u,v,bend,turn){
 const [x,y]=journalFlat(u,v);
 if(turn!==null){
  const [bx,by]=journalFlat(0,v),angle=PI*turn;
  const yaw=cos(angle),lift=sin(angle)*u;
  return [bx+(x-bx)*yaw-2.5*lift*u,by+(y-by)*yaw-(17.5+3.8*(1-v))*lift-2.2*lift*u];
 }
 const curl=bend*u*u*(.62+.38*(1-v));
 return [x-3.4*curl,y-8.3*curl];
}
function journalSheet(amount,turn=null){
 // Idle and turned pages share the original paper texture and separate
 // small pose caches. Endpoint poses exactly coincide with the stock book.
 const turning=turn!==null,step=Math.round((turning?turn:amount)*32);
 if(!step||(turning&&step>=32))return;
 const key=step+(turning?32:0),pose=turning?step/32:null;
 const [left,top,width,height]=turning?[118,226,84,62]:[147,240,56,48];
 const baked=journalAtlas?.(key);
 if(journalAtlas&&!baked)throw Error('Missing journal pose '+key);
 if(!baked&&!journalPaper){
  journalPaper=document.createElement('canvas');journalPaper.width=56;journalPaper.height=38;
  const c=canvas2D(journalPaper);c.filter='saturate(79%) brightness(102%)';
  c.drawImage(accents,627,325,56,38,0,0,56,38);
 }
 let tile=journalCurlFrames.get(key);
 if(!baked&&!tile){
  tile=document.createElement('canvas');tile.width=width*2;tile.height=height*2;
  journalCurlFrames.set(key,tile);
  const c=canvas2D(tile),bend=turning?0:step/32;
  c.scale(2,2);c.translate(-left,-top);
  const triangle=(S,D)=>{
   const [s,p,q]=S,[d,r,t]=D;
   const u=p[0]-s[0],v=p[1]-s[1],w=q[0]-s[0],z=q[1]-s[1],det=u*z-v*w;
   const a=((r[0]-d[0])*z-(t[0]-d[0])*v)/det;
   const b=((r[1]-d[1])*z-(t[1]-d[1])*v)/det;
   const k=((t[0]-d[0])*u-(r[0]-d[0])*w)/det;
   const l=((t[1]-d[1])*u-(r[1]-d[1])*w)/det;
   c.save();c.beginPath();c.moveTo(...d);c.lineTo(...r);c.lineTo(...t);c.closePath();c.clip();
   c.transform(a,b,k,l,d[0]-a*s[0]-k*s[1],d[1]-b*s[0]-l*s[1]);
   c.drawImage(journalPaper,147,247);
   c.restore();
  };
  const outline=new Path();
  const segments=7;
  outline.moveTo(...journalProject(0,0,bend,pose));
  for(let i=1;i<=segments;i++)outline.lineTo(...journalProject(i/segments,0,bend,pose));
  outline.lineTo(...journalProject(1,1,bend,pose));
  for(let i=segments-1;i>=0;i--)outline.lineTo(...journalProject(i/segments,1,bend,pose));
  outline.closePath();
  // Underpaint only the tiny antialias overlap between mesh cells.
  c.fillStyle='#e8ba82';c.fill(outline);
  for(let i=0;i<segments;i++){
   const u=i/segments,v=(i+1)/segments,uv=[[u,0],[v,0],[u,1],[v,1]];
   const src=uv.map(p=>journalFlat(...p)),dst=uv.map(p=>journalProject(...p,bend,pose));
   for(const face of [[0,1,2],[2,1,3]])triangle(face.map(j=>src[j]),face.map(j=>dst[j]));
  }
  if(turning&&pose>.5){
   c.fillStyle='rgba(249,211,155,'+(Math.min(.37,(pose-.5)*2.7))+')';c.fill(outline);
  }
  c.strokeStyle='rgba(255,234,185,'+(turning?.38*Math.sin(PI*pose):.47*bend)+')';c.lineWidth=.65;
  c.beginPath();c.moveTo(...journalProject(.39,0,bend,pose));
  for(let i=3;i<=7;i++)c.lineTo(...journalProject(i/7,0,bend,pose));
  c.lineTo(...journalProject(1,1,bend,pose));c.stroke();
  captureJournalTile?.(key,tile);
 }
 if(!turning){
  // The idle fold casts its shadow onto the underlying leaf only.
  g.save();
  const under=new Path('M169 250L175 250 198 274 194 276Z');
  g.clip(under);g.globalAlpha=.16*step/32;g.fillStyle='#753a39';g.fill(under);
  g.restore();
 }
 if(baked){
  const trim=baked.trim;
  if(trim){const [fw,fh]=trim.full,[x,y]=trim.offset,[,,cw,ch]=trim.cell;
   g.drawImage(baked.image,...trim.cell,left+x*width/fw,top+y*height/fh,cw*width/fw,ch*height/fh);}
  else g.drawImage(baked.image,...baked.rect,left,top,width,height);
 }
 else g.drawImage(tile,left,top,width,height);
}
nookPart('open-journal','Library • enchanted journal',[542,240,97,106],[94,217,120,130],
 'M109 266L115 263 115 258 137 252Q142 251 147 257Q148 252 153 252L170 248 175 249 199 269 203 277 204 281 169 290 141 297 138 295Z',
 defineAuthoredSplit((t,a,paint)=>paint(),(t,a)=>{
  const turning=a<1.65;
  const idlePhase=t%10.1;
  const envelope=(from,to)=>idlePhase>from&&idlePhase<to?sin(PI*(idlePhase-from)/(to-from))**2:0;
  const idle=envelope(.85,3.9)+.13*envelope(3.9,4.6);
  const f=turning?Math.min(1,a/1.65):0;
  if(!motion.checked||reduce.matches)return;
  if(turning){
   // Stagger the paper, not the binding. Once each leaf lands it merges
   // back into the stock open spread at the same position.
   for(let j=0;j<3;j++){
    const progress=Math.max(0,Math.min(1,(f-j*.15)/.7));
    if(progress>0&&progress<1)journalSheet(0,progress);
   }
   for(let i=0;i<8;i++){
    const p=(f-i*.052)/.62;if(p<=0||p>=1)continue;
    star(158+30*sin(i*4+p*2),273-47*p,2.5*sin(p*PI),gold);
   }
  }else journalSheet(idle);
  if(turning)halo(156,271,42,'#ffaf3b',.09+.22*sin(f*PI));
 }));
sprite('library-dust','Library • lamplit motes',[532,176,103,158],t=>{
 for(let i=0;i<13;i++){
  const f=(i*.618+t*(.032+i%3*.007))%1;
  g.globalAlpha=.56*sin(PI*f);
  oval(12+(i*17)%80+5*sin(i+t*.53),145-130*f,.7+i%3*.16,.9,'#ffdf8f');
 }
});
 return {libraryIds,shelves,shelfAtRest,toggleShelf,
  advanceShelfPose(id,t){if(!shelves.has(id)||!Number.isFinite(t))throw Error('Invalid original shelf pose');books(id,t,{stateOnly:true});},
  setBookPointer(x,y){bookPointer.x=x;bookPointer.y=y;},
  prepareJournalTile(key){enter(getContext());journalSheet(key<=32?key/32:0,key<=32?null:(key-32)/32);}
 };
}

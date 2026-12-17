(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const stage=document.getElementById('layered-stage'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const W=1670,H=942;
const surfaces=[
 ['roof',[[1209,281],[1392,247],[1630,301],[1470,365]]],
 ['upper',[[60,450],[321,361],[501,424],[722,341],[924,314],[1057,340],[1057,530],[1311,472],[1637,543],[1320,677],[1017,617],[980,631],[888,603],[805,675],[548,775],[410,682],[72,640]]],
 ['main-stairs',[[884,602],[980,631],[841,801],[741,770]]],
 ['landing',[[643,809],[741,770],[856,801],[867,839],[777,879],[643,834]]],
 ['basement',[[760,885],[933,802],[1063,754],[1329,837],[1196,911],[1102,885],[1025,918],[975,902],[916,934]]]
];
const solids=[[210,401,471,467],[459,450,790,549],[551,563,769,623],[273,525,434,608],[82,505,254,648],[1084,474,1351,528],[1187,466,1250,549],[1058,784,1235,846],[881,811,938,900],[807,354,1030,414]];
function blocked(x,y){return solids.some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b)}
function inside(x,y,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes}return yes}
function surface(x,y){for(const [id,p] of surfaces)if(inside(x,y,p))return id;return null}
function receiver(x,y){return blocked(x,y)?null:surface(x,y)}
function projection(x,y){const direct=receiver(x,y);if(direct)return {x,y,id:direct,dist:0};for(let dy=3;dy<=112;dy+=3){const id=receiver(x,y+dy);if(id)return {x,y:y+dy,id,dist:dy}}return null}
const cursor=document.createElement('span');cursor.id='layered-player';cursor.hidden=true;cursor.setAttribute('aria-hidden','true');cursor.dataset.drive='flight';cursor.innerHTML='<span class="bot-trail"></span><span class="bot-wheel bot-wheel-left"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-wheel bot-wheel-right"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-thruster"></span>';
cursor.insertAdjacentHTML('beforeend',`<svg class="pointer-pal" viewBox="0 0 35 36" width="35" height="36" style="position:absolute;left:0;top:0;overflow:visible;z-index:4" stroke="#241d31" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
 <g class="pointer-arrow" style="transform-origin:15px 14px;transform:rotate(var(--arrow-turn))">
  <path fill="#fffbed" d="M15 -5L30 23 19 20 19 30 11 30 11 20 0 23Z"/>
  <path fill="#86dcd4" stroke="none" d="M2 21L7 13 5 19 12 18 12 28 18 28 18 29 12 29 12 19Z M18 18L25 19 22 10 28 21Z"/>
 </g>
 <g transform="translate(4.5 0)">
  <path stroke="#ff9981" d="M4.7 17h1M16.3 16.7h1"/>
  <g class="pointer-gaze">
   <g class="pointer-eyes" fill="#232137" stroke="none">
    <rect x="5.6" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <rect x="12.4" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <circle fill="white" cx="6.7" cy="12.5" r=".65"/><circle fill="white" cx="13.5" cy="12.5" r=".65"/>
   </g>
   <path class="pointer-happy" opacity="0" d="M5.5 14.5Q7 10.5 9 14.5M12 14.5Q14 10.5 15.5 14.5" fill="none" stroke-width="1.7"/>
   <path d="M9.4 16.8Q10.8 18.6 12.1 16.7" fill="none" stroke-width="1.25"/>
  </g>
  <g style="transform:var(--cap-pose)"><g class="pointer-hat" stroke-width="1.45">
   <g transform="rotate(23 15 8)">
    <path d="M9 8L10 2Q14 -.8 20 2L21 8Z" fill="#d78949"/>
    <path d="M12 2.8L16 2" stroke="#ffdc8e"/>
    <path d="M10 5.5H20" stroke="#533348" stroke-width="2.4"/>
    <path fill="#ffce78" d="M6 7Q15 6 24 7L23 9Q14 10 7 9Z"/>
   </g>
  </g>
 </g>
 </g>
</svg>`);
const canvas=document.createElement('canvas');canvas.id='layered-player-fx';canvas.width=W;canvas.height=H;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');stage.append(canvas,cursor);const g=canvas.getContext('2d');
function drawRailWindow(){if(last)stage.depth?.(last.x,last.y)}
let travelX=0,travelY=0;
let last=null,shadow=null,particles=[],raf=null,angle=0,carry=0,lastKind=null,idleTimer=null,serial=0;
const exhaustPalette={r:"#a74736",o:"#f07836",y:"#ffbf51",w:"#fff0a8",d:"#4c5264",s:"#a8aab0",l:"#e6e2db"};
const exhaustCels={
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
function exhaustProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 // Speed is CSS pixels per millisecond: only deliberate fast swipes ignite.
 if(v<1.2)return {fire:0,spacing:Infinity,size:0};
 const fire=Math.max(.35,Math.min(1,(v-1.2)/1.6+.35));
 return {fire,spacing:5-1.5*fire,size:1+fire*1.25};
}
// Smoke is a softer, distance-sampled trail at ordinary rolling speeds.
function smokeProfile(speed){
 const v=Math.max(0,Number.isFinite(speed)?speed:0);
 if(v<.12||exhaustProfile(v).fire)return {active:false,spacing:Infinity,energy:0};
 const energy=Math.min(1,(v-.12)/.9);
 return {active:true,spacing:6-2*energy,energy};
}
function trailSamples(previous,current,spacing,carry,limit=64){
 const dx=current.x-previous.x,dy=current.y-previous.y,d=Math.hypot(dx,dy);
 if(d<.1)return {points:[],carry};
 let offset=spacing-Math.min(carry,spacing);
 if(d-offset>spacing*(limit-1))offset+=Math.floor((d-offset)/spacing-(limit-1))*spacing;
 const points=[];
 for(;offset<=d&&points.length<limit;offset+=spacing){const t=offset/d;points.push({x:previous.x+dx*t,y:previous.y+dy*t,t});}
 return {points,carry:(carry+d)%spacing};
}
function wheelTravelAngle(angle,dx,dy,radius=4.5){
 const sign=Math.abs(dx)>=Math.abs(dy)*.2?Math.sign(dx):Math.sign(dy);
 return (angle+sign*Math.hypot(dx,dy)*180/(Math.PI*radius))%360;
}
// Eight authored cel-like wheel poses. Distance selects the frame, not time,
// so stationary wheels never spin and reversing travel reverses the sequence.
function cartoonWheelPose(angle){
 const frame=Math.floor(((angle%360+360)%360)/45);
 const poses=[
  [0,1,1,0,0],[45,.86,1.17,1,-2],[90,1.24,.80,2,1.5],[135,1.08,.94,3,.75],
  [180,1,1,4,0],[225,.86,1.17,5,-2],[270,1.24,.80,6,1.5],[315,1.08,.94,7,.75]
 ];
 const [rotation,wide,tall,tread,bounce]=poses[frame];
 return {frame,rotation,wide,tall,tread,bounce};
}
// Eight screen-space travel poses. N is away (rear), S is toward (front).
// Wheel faces are perpendicular to the direction of travel in the floor plane.
// Head-on wheels show their tread edge, not a sideways circular hub.
// Filter the motion vector over a few pixels so slow diagonal travel
// doesn't alternate between individual horizontal and vertical samples.
let heading=-Math.PI*.75,target=heading,turnTime=null;
function steer(dx,dy,now){
 const distance=Math.hypot(dx,dy);
 if(!distance)return;
 const decay=Math.exp(-distance/3.5);
 travelX=travelX*decay+dx/distance*(1-decay);
 travelY=travelY*decay+dy/distance*(1-decay);
 if(Math.hypot(travelX,travelY)<.14)return;
 target=Math.atan2(travelY,travelX);
 if(turnTime===null)turnTime=now;
}
function stepTurn(now){
 const dt=Math.max(0,Math.min(50,now-turnTime));
 const delta=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
 const step=animate()?delta*(1-Math.exp(-dt/45)):delta;
 if(Math.abs(delta-step)<.003){
  heading=target;turnTime=null;
 }else{
  heading+=step;turnTime=now;
 }
 applyPlayerFacing(heading);
}
function applyPlayerFacing(angle){
 const dx=Math.cos(angle),dy=Math.sin(angle),side=Math.abs(dx);
 const set=(k,v)=>cursor.style.setProperty('--'+k,String(v));
 cursor.dataset.heading=String(angle*180/Math.PI);
 set('arrow-turn',(angle+Math.PI/2)+'rad');
 const lean=-Math.tanh(3*dx);
 set('cap-pose','translate('+(lean*5-4.5)+'px,'+(-1+Math.min(0,dy))+ 'px) rotate('+(lean*21-23)+'deg)');
 set('look-x',dx*.85+'px');set('look-y',dy*.55+'px');
 set('wheel-perspective',.52+.48*side);
 set('wheel-slant',16*dx*dy+'deg');
 set('hub-visible',side);set('tread-visible',1-side);
 set('left-wheel-scale',1-.16*Math.max(0,dx));
 set('right-wheel-scale',1+.16*Math.min(0,dx));
}
applyPlayerFacing(heading);

function drawExhaustCel(g,cel,x,y,scale,alpha){
 g.globalAlpha=alpha;const left=Math.round(x-cel[0].length*scale/2),top=Math.round(y-cel.length*scale);
 for(let j=0;j<cel.length;j++)for(let i=0;i<cel[j].length;i++){const color=exhaustPalette[cel[j][i]];if(!color)continue;g.fillStyle=color;g.fillRect(left+i*scale,top+j*scale,scale,scale);}
}

function enabled(){return !document.querySelector('dialog[open]')}
function animate(){return !reduce.matches}
function trace(p){g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);g.closePath()}
function drawFrame(now){
 raf=null;
 if(turnTime!==null&&last&&!cursor.hidden){
  stepTurn(performance.now());
  const rect=stage.getBoundingClientRect();
  if(rect.width&&rect.height)Object.assign(last,placePlayer(last.cx-rect.left,last.cy-rect.top,rect));
  if(turnTime!==null)requestFrame();
 }
 drawRailWindow();g.clearRect(0,0,W,H);if(!enabled()||cursor.hidden){canvas.hidden=true;return}canvas.hidden=false;g.save();g.beginPath();for(const [,p] of surfaces)trace(p);g.clip();if(shadow){const width=17*(1+shadow.dist/180);g.save();g.translate(shadow.x,shadow.y);g.scale(1,.40);const grad=g.createRadialGradient(0,0,0,0,0,width);grad.addColorStop(0,'rgba(30,25,35,'+Math.max(.25,.7-shadow.dist/190)*(shadow.edge??1)+')');grad.addColorStop(.65,'rgba(35,29,39,.22)');grad.addColorStop(1,'rgba(35,29,39,0)');g.fillStyle=grad;g.fillRect(-width,-width,width*2,width*2);g.restore()}
particles=particles.filter(p=>now-p.born<p.life);for(const p of particles){const age=Math.max(0,(now-p.born)/p.life),frames=exhaustCels[p.kind],frame=p.kind==='smoke'?Math.min(frames.length-1,Math.floor(age*frames.length)):(Math.floor((now-p.born)/58)+p.seed)%frames.length;drawExhaustCel(g,frames[frame],p.x,p.y-(p.kind==='smoke'?8*age:0),p.kind==='smoke'?(age>.65?2:1):p.scale,p.kind==='smoke'?.4*Math.min(1,age*9)*(1-age):.92*Math.min(1,(1-age)/.32))}
g.restore();g.globalAlpha=1;canvas.dataset.fire=String(particles.filter(p=>p.kind==='flame').length);canvas.dataset.smoke=String(particles.filter(p=>p.kind==='smoke').length);if(particles.length)requestFrame()}
function requestFrame(){if(raf===null)raf=requestAnimationFrame(drawFrame)}
function hide(){turnTime=null;target=heading;seat=null;delete cursor.dataset.seat;cursor.getAnimations().forEach(a=>a.cancel());travelX=travelY=0;delete cursor.dataset.cheer;stage.depth?.(-100,-100);delete cursor.dataset.stairDirection;delete cursor.dataset.stairCorner;delete cursor.dataset.objectOverlap;cursor.hidden=true;stage.classList.remove('player-active');shadow=null;last=null;particles=[];carry=0;lastKind=null;if(raf!==null)cancelAnimationFrame(raf);raf=null;if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=null;g.clearRect(0,0,W,H);canvas.hidden=true;canvas.dataset.fire=canvas.dataset.smoke='0'}
function resetWheel(){for(const k of ['--tire-wide','--tire-tall','--body-wide','--body-tall'])cursor.style.setProperty(k,'1');cursor.style.setProperty('--wheel-suspension','0px');cursor.dataset.dashing='false'}
function emit(from,to,speed,now){const fire=exhaustProfile(speed),smoke=smokeProfile(speed),kind=fire.fire?'flame':smoke.active?'smoke':null;if(!kind||!from||from.id!==to.id||Math.hypot(to.x-from.x,to.y-from.y)>180){carry=0;lastKind=null;return}if(kind!==lastKind)carry=0;lastKind=kind;const result=trailSamples(from,to,kind==='flame'?fire.spacing:smoke.spacing,carry,48);carry=result.carry;for(const p of result.points){if(receiver(p.x,p.y)!==to.id)continue;particles.push({x:p.x,y:p.y,kind,born:now,life:kind==='flame'?430+fire.fire*180:480+smoke.energy*180,scale:kind==='flame'?Math.round(fire.size):1,seed:serial++%12})}if(particles.length>120)particles.splice(0,particles.length-120)}
// Recompute the axle and all depth tests during turns, even after the
// mouse stops. Only real pointer movement emits particles.
function placePlayer(u,v,rect){
const left=u-15-19*Math.cos(heading),top=v-14-19*Math.sin(heading);
const x=(left+14)*W/rect.width,y=(top+32)*H/rect.height;
const id=receiver(x,y),roll=!!id,prior=cursor.dataset.drive;
cursor.hidden=false;stage.classList.add('player-active');cursor.style.left=left+'px';cursor.style.top=top+'px';cursor.dataset.animate=String(animate());cursor.dataset.drive=roll?'roll':'flight';cursor.dataset.flight=roll?'ground':'hover';cursor.dataset.groundSupport=id||'none';
if(prior!==cursor.dataset.drive)cursor.dataset.driveAnim=roll?'land':'launch';
const overlap=blocked(x,y);
shadow=overlap?null:projection(x,y);
cursor.dataset.shadowSurface=shadow?.id||'none';
if(!roll||!animate()){particles=[];carry=0;lastKind=null;resetWheel()}
return {x,y,id};
}
let seat=null;
stage.addEventListener('sit',({detail})=>{
 hide();seat=detail;cursor.hidden=false;stage.classList.add('player-active');
 cursor.dataset.seat='seated';cursor.dataset.drive='rest';cursor.dataset.animate=String(animate());
 heading=target=seat.dir;applyPlayerFacing(heading);resetWheel();
 cursor.style.left='calc('+seat.x/W*100+'% - 15px)';cursor.style.top='calc('+seat.y/H*100+'% - 28px)';
 if(animate())cursor.animate([{translate:'0 -9px'},{translate:'0 2px',offset:.7},{translate:'0 0'}],{duration:310,easing:'ease-out'});
});
function move(e){if(!enabled()||e.pointerType==='touch'){hide();return}const rect=stage.getBoundingClientRect();if(!rect.width||!rect.height)return;const u=e.clientX-rect.left,v=e.clientY-rect.top;
if(u<0||v<0||u>rect.width||v>rect.height){hide();return}
if(seat){const [l,t,r,b]=seat.area,x=u*W/rect.width,y=v*H/rect.height;if(x>=l-5&&x<=r+5&&y>=t-5&&y<=b+5)return;hide()}
const now=performance.now();
if(last&&e.type==='pointermove'){
 steer(e.clientX-last.cx,e.clientY-last.cy,now);
 if(turnTime!==null)stepTurn(now);
}
const {x,y,id}=placePlayer(u,v,rect),roll=!!id;
if(last){const dx=e.clientX-last.cx,dy=e.clientY-last.cy,dt=Math.max(8,now-last.t),speed=Math.hypot(dx,dy)/dt;if(roll&&last.id&&animate()){angle=wheelTravelAngle(angle,dx,dy);const pose=cartoonWheelPose(angle),energy=Math.min(1,.35+speed*.8);cursor.dataset.wheelFrame=String(pose.frame);for(const [k,v] of Object.entries({'--wheel-pose':pose.rotation+'deg','--tread-y':pose.tread+'px','--tire-wide':1+(pose.wide-1)*energy,'--tire-tall':1+(pose.tall-1)*energy,'--wheel-suspension':pose.bounce*energy+'px','--body-wide':1+(pose.wide-1)*energy*.22,'--body-tall':1+(pose.tall-1)*energy*.22}))cursor.style.setProperty(k,String(v));emit(last,{x,y,id},speed,now)}}
last={x,y,id,cx:e.clientX,cy:e.clientY,t:now};if(idleTimer!==null)clearTimeout(idleTimer);idleTimer=setTimeout(()=>{travelX=travelY=0;resetWheel();cursor.style.removeProperty("--look-x");cursor.style.removeProperty("--look-y")},140);requestFrame()}
stage.addEventListener('open-mailbox',hide);stage.addEventListener('pointermove',move);stage.addEventListener('pointerdown',e=>{
 move(e);
 if(cursor.hidden||!animate()||e.button!==0)return;
 cursor.dataset.cheer='true';
});
cursor.addEventListener('animationend',e=>{if(e.animationName==='hatHop')delete cursor.dataset.cheer});stage.addEventListener('pointerleave',hide);window.addEventListener('blur',hide);window.addEventListener('pointercancel',hide);document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});reduce.addEventListener('change',()=>{particles=[];cursor.dataset.animate=String(animate());requestFrame()});cursor.addEventListener('animationend',e=>{if(e.animationName==='cartoonWheelLand'||e.animationName==='cartoonWheelLaunch')delete cursor.dataset.driveAnim});
})();
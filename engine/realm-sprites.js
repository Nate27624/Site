(()=>{
if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const controls=$('layered-monitor-motion').parentElement,objects=[],defaults=stage.realmDefaults={};
const {sin,cos,PI}=Math,tau=2*PI,ink='#301930',gold='#ffe58a',cyan='#a5fbff';
let g;
function toggle(id,label){
 const l=document.createElement('label'),b=document.createElement('input');
 b.type='checkbox';b.checked=true;b.id='layered-'+id+'-toggle';l.append(b,' '+label);controls.before(l);return b;
}
const motion=toggle('realm-motion','Observatory and room animations');
function sprite(id,label,box,draw,host=null){
 const c=document.createElement('canvas'),[x,y,w,h]=box;
 c.width=w*2;c.height=h*2;c.setAttribute('aria-hidden','true');
 c.style.cssText='position:absolute;pointer-events:none';
 const parent=host&&$('layered-'+host);
 let enabled;
 if(parent){
  parent.after(c);
  function follow(){
   for(const k of ['left','top','width','height','transform','transformOrigin','zIndex'])c.style[k]=parent.style[k];
  }
  new MutationObserver(follow).observe(parent,{attributes:true,attributeFilter:['style']});follow();
 }else{
  defaults[id]=box;c.id='layered-'+id;c.className='realm-sprite';stage.append(c);
  $('layout-object').append(new Option(label,id));enabled=toggle(id,label);
 }
 objects.push({id,c,w,h,enabled,parent,draw,at:-100,ctx:c.getContext('2d')});
}
function oval(x,y,w,h,fill,stroke=null,l=1){
 g.beginPath();g.ellipse(x,y,w,h,0,0,tau);
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
}
function path(color,width,...p){
 g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function ramp(x,y,u,v,...colors){
 const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
}
function halo(x,y,r,color,a=1){
 const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
 g.save();g.globalAlpha*=a;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
function star(x,y,r,c){
 g.save();g.translate(x,y);g.fillStyle=c;
 g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38)}g.fill();g.restore();
}
function brass(x,w){return ramp(x,0,x+w,0,'#472138','#ad522a','#ffcf65','#fff4ba','#b7652e','#56253a','#dd8b36')}
function metal(x,y,w,h){
 g.fillStyle=brass(x,w);g.fillRect(x,y,w,h);g.strokeStyle=ink;g.lineWidth=1.2;g.strokeRect(x,y,w,h);
}
function plinth(x,y,r){
 oval(x,y+8,r+7,r*.27,'#28163768');
 for(const [k,dy] of [[1,0],[.91,-5],[.77,-10]]){
  const w=k*r;
  oval(x,y+dy,w,w*.24,brass(x-w,w*2),ink,2);
  oval(x,y+dy-4,w,w*.24,'#4b3147',gold,1);
 }
 oval(x,y-14,r*.55,r*.14,'#19425b',cyan,1.5);
 for(let i=-2;i<=2;i++)oval(x+r*.34*i,y+Math.sqrt(1-(i*.34)**2)*r*.24-3,2,1.3,cyan);
}
sprite('windmill','Rooftop windmill',[41,3,94,113],(t,a)=>{
 oval(47,106,11,3,'#301830aa');metal(43,40,8,64);metal(40,98,14,6);
 g.translate(47,43);g.transform(.93,.12,0,1,0,0);g.rotate(t*.61+tau*(1-Math.exp(-a*1.24)));
 for(let i=0;i<3;i++){
  g.rotate(tau/3);g.beginPath();g.moveTo(-1,-3);g.bezierCurveTo(-9,-16,-6,-37,0,-42);g.quadraticCurveTo(5,-41,3,-6);g.closePath();
  g.fillStyle=ramp(-6,0,4,0,'#943556','#f08792','#fff1c9');g.fill();g.strokeStyle=ink;g.lineWidth=1;g.stroke();
  path('#ffcfaa',.9,0,-7,1,-35);
 }
 oval(0,0,5,5,brass(-5,10),ink);
});
sprite('star-dial','Observatory floor dial',[617,265,231,89],(t,a)=>{
 g.save();g.translate(118,42);g.scale(1,.335);
 oval(0,0,107,107,'#311e4699','#643140',4);
 for(const r of [84,99,104])oval(0,0,r,r,null,'#edaf5e',2);
 for(let i=0;i<48;i++){g.rotate(tau/48);path(i%4?'#cc8951':gold,2,0,86,0,i%4?92:99)}
 g.rotate(t*.08+tau*(1-Math.exp(-a)));
 for(let i=0;i<8;i++){g.rotate(PI/4);star(0,92,4,cyan)}
 g.restore();
});
sprite('orrery','Celestial orrery',[627,0,252,239],(t,a)=>{
 const boost=1-Math.exp(-a*1.35),spin=t*.17+tau*boost;
 metal(124,-3,4,141);
 for(const y of [8,22,65,103,127])oval(126,y,5,5,brass(121,10),ink);
 oval(126,43,13,14,null,ink,6);oval(126,43,13,14,null,'#e39332',3);
 star(126,43,7,gold);
 g.translate(126,156);
 const orbits=[[104,22,-.31,'#b678cb',16],[79,32,.26,'#ffb25b',12],[60,37,-.08,'#78cee1',9]];
 function ring([r,b,tilt,c,size],i,front){
  g.save();g.rotate(tilt);
  g.beginPath();g.ellipse(0,0,r,b,0,front?0:PI,front?PI:tau);
  g.lineWidth=2.8;g.strokeStyle='#763232';g.stroke();g.lineWidth=1.25;g.strokeStyle=gold;g.stroke();
  const angle=spin*(i+1)+[.6,3.5,1.8][i],x=r*cos(angle),y=b*sin(angle);
  if((y>=0)===front){
   const l=g.createRadialGradient(x-size*.4,y-size*.6,0,x,y,size);
   l.addColorStop(0,'#fffcc9');l.addColorStop(.58,c);l.addColorStop(1,'#532858');
   oval(x,y,size,size,l,'#ffd787',1);
   g.save();g.clip();path('#ffebb492',2,x-size,y-1,x+size,y+3);path('#fff2ba88',1,x-size,y+3,x+size,y+7);g.restore();
   if(!i)oval(x,y,23,5,null,'#ffdd95',1.15);
  }
  g.restore();
 }
 orbits.forEach((o,i)=>ring(o,i,false));
 halo(0,0,71,'#ff9829',.7);oval(0,0,23,23,'#ff992c',gold,2);
 for(let j=0;j<3;j++){g.rotate(PI/3);oval(0,0,26,13,null,'#fff5ab',1.3)}
 halo(0,0,22,'#fffed2');oval(0,0,10,10,'#ffffed');
 g.rotate(-PI);
 orbits.forEach((o,i)=>ring(o,i,true));
 for(let j=0;j<15;j++)star(93*cos(j*12.1+t*.11),47*sin(j*3.5+t*.11),1.6+sin(t+j),gold);
});
sprite('star-projector','Star projector',[680,189,146,121],(t,a)=>{
 plinth(73,92,54);halo(73,76,46,'#54edff',.7);
 const b=1+Math.exp(-a)*.4;
 g.save();g.translate(73,77);g.scale(b,b);g.transform(1,.04,0,1,0,0);
 g.fillStyle=ramp(0,-57,0,0,'#00ceff63','#06468694','#48efff22');
 g.fillRect(-46,-57,92,41);g.strokeStyle=cyan;g.lineWidth=1.2;g.strokeRect(-46,-57,92,41);
 for(let i=-1;i<=1;i++){
  const x=i*29,y=-37+4*sin(t+i);
  oval(x,y,9,9,null,cyan);oval(x,y,13,3,null,cyan);oval(x+12*cos(t+i),y+3*sin(t+i),2,2,'white');
  path('#80eeff93',1,x,-16,0,0);
 }
 path('#bcffff9c',1,-46,-56+(t*9)%39,46,-56+(t*9)%39);g.restore();
});
sprite('brass-scope','Brass telescope',[566,177,146,143],(t,a)=>{
 oval(65,124,37,8,'#32162c52');
 for(const [x,y] of [[64,130],[42,120],[89,119]]){
  path(ink,5,65,69,x,y);path('#cd8939',2,65,69,x,y);oval(x,y,3,2,gold,ink);
 }
 metal(61,53,8,24);oval(65,69,7,7,brass(58,14),ink,2);
 g.translate(65,56);g.rotate(-.38+.028*sin(t*.6)-.45*sin(PI*Math.min(1,a/3)));
 g.rotate(-PI/2);
 for(const [w,y,h] of [[7,-42,21],[12,-25,38],[18,2,40],[24,39,7],[11,-45,5],[21,8,4]])metal(-w/2,y,w,h);
 oval(0,46,11,3,cyan,ink);halo(0,47,16,'#85eaff',.6);star(0,48,2+5*Math.exp(-a), 'white');
});
function lamp(x,y,length,t,a=100){
 g.save();g.translate(x,y);g.rotate(.02*sin(t*.64+x)+.19*sin(a*6)*Math.exp(-a));path(ink,2,0,0,0,length);g.translate(0,length);
 halo(0,0,43,'#ff9921',.54+.024*sin(t+x));
 metal(-10,-11,20,23);g.fillStyle=ramp(0,-9,0,10,'#ffa82d','#fffed2','#ffbc3c');g.fillRect(-7,-9,14,18);
 path('#713117',2,0,-10,0,10);path(ink,4,-12,-11,0,-18,12,-11);path(gold,1,-12,-11,0,-18,12,-11);
 oval(0,13,5,3,gold,ink);g.restore();
}
sprite('garden-lamps','Greenhouse lanterns',[1040,114,148,114],(t,a)=>{
 for(const [x,l] of [[35,58],[75,36],[112,61]])lamp(x,2,l,t,a);
});
function leaf(x,y,angle,length,color){
 g.save();g.translate(x,y);g.rotate(angle);
 g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-length*.52,-length*.63,0,-length);g.quadraticCurveTo(length*.52,-length*.62,0,0);
 g.fillStyle=color;g.fill();g.strokeStyle='#30312a';g.lineWidth=.75;g.stroke();
 path('#ffe37285',.85,0,0,0,-length*.78);g.restore();
}
function garden(t,a){
 oval(62,81,57,10,'#33182d77');
 g.fillStyle=ramp(0,58,0,84,'#d2994b','#693029','#4f2631');g.fillRect(10,60,104,23);
 for(let i=0;i<7;i++)path('#472133',1,13+i*16,62,13+i*16,82);
 oval(62,60,53,8,'#492731','#e7a359',2);
 for(let i=0;i<5;i++){
  const x=22+i*20,y=60+4*sin(i*.85),h=30+12*sin(i*4);
  const dx=1.5*sin(t*.77+i)+Math.exp(-a)*6*sin(a*7+i);
  path('#364629',3,x,y,x+dx,y-h);
  for(let j=0;j<7;j++)leaf(x+dx*j/7,y-j*h/7,(j%2?1:-1)*(1.55-j*.16)+dx*.036,17+j%3,['#508344','#80a933','#bdd445'][j%3]);
  for(let k=0;k<3;k++){
   const u=x+dx+7*sin(k*3.7+i),v=y-8-7*k;
   oval(u,v,5,5.5,ramp(u,v-5,u,v+5,'#ffd637','#f45320','#832135'),ink);
   oval(u-1.5,v-2,1.25,1.25,'#fff698');
  }
 }
 for(let j=0;j<7;j++)star(12+j*16,35+19*sin(j*8+t*.55),1.6+sin(t*1.5+j),gold);
}
sprite('tomato-bed','Tomato planter',[995,176,119,91],garden);
sprite('herb-bed','Greenhouse window box',[1100,191,96,84],(t,a)=>{g.scale(.78,.9);garden(t+2,a)});
sprite('lab-core','Lab reactor',[771,522,155,169],(t,a)=>{
 const power=Math.exp(-a*.85);
 halo(78,111,76,'#0acff7',.45+power*.32);
 plinth(78,129,54);
 g.fillStyle=ramp(51,0,105,0,'#73ffffac','#0086ada9','#0b335cbd','#61e7ffbd');
 g.fillRect(51,42,54,70);
 for(const x of [51,105])path(cyan,1.5,x,42,x,112);
 oval(78,42,27,8,'#20527d',cyan,2);
 for(let i=0;i<3;i++){
  const y=40-i*6,w=30-i*6;
  oval(78,y,w,7,brass(78-w,w*2),ink,2);oval(78,y-3,w,6,'#253650',cyan);
 }
 halo(78,80,44,'#1eefff',.9);
 for(let j=0;j<2;j++)for(let i=0;i<74;i++){
  const b=i*.11+t*2+j*PI+power*9;
  oval(78+13*sin(b),43+i,1.6,1.3,j?'#c5ffff':'#34ebff');
 }
 path('#ffffffaa',2,78,44,78,114);
 for(let i=0;i<3;i++)oval(78,110-((t*11+i*22+power*55)%66),23,5,null,'#cbffff96');
 star(78,78,7+8*power,'white');
});
function rack(t,a){
 g.save();g.translate(7,21);g.transform(1,-.29,0,1,0,0);
 for(let j=0;j<3;j++){
  const x=j*20;
  g.fillStyle='#231b36';g.fillRect(x,0,21,74);
  path('#73607a',1.5,x,73,x,0,x+19,0,x+19,73);
  for(let i=0;i<8;i++){
   const y=6+i*8;
   path('#43435b',4,x+4,y,x+15,y);
   path(i%2?cyan:gold,1.6,x+4,y,x+7+3*sin(i+t+j),y);
   if(sin(i*4+j+t*2+9*Math.exp(-a))>.25)oval(x+15,y,1.1,1.1,'#ffaa45');
  }
 }
 g.restore();
}
sprite('server-rack','Server rack',[713,557,80,102],rack);
sprite('study-lamp','Desk lantern',[848,265,84,101],(t,a)=>lamp(42,6,44,t,a));
sprite('desk-lamp','Corner lantern',[1090,284,84,101],(t,a)=>lamp(42,6,44,t,a));
sprite('desk-keys','Keyboard and mouse',[934,370,109,39],(t,a)=>{
 g.transform(1,.06,-.62,.8,18,3);g.fillStyle='#311c2c';g.fillRect(0,0,66,22);
 g.fillStyle='#ad907f';g.fillRect(1,1,64,18);
 for(let i=0;i<14;i++)for(let j=0;j<4;j++){
  g.fillStyle=Math.abs(i-((a*14)%40))<2&&a<1.3?'#74eaff':'#ffeccc';
  g.fillRect(2+i*4.5,2+j*4,3.6,3);
 }
 oval(80,10,6,9,'#edcda8',ink,1.5);path(ink,1,80,2,80,9);
});
sprite('table-light','',[0,0,300,216],(t,a)=>{
 halo(164,58,58,'#49eeff',.24+.42*Math.exp(-a));
 for(let i=0;i<3;i++)oval(164,43,Math.abs(39*cos(t*.55+i*PI/3)),39,null,'#d2ffffbf',1.55);
 for(let i=0;i<2;i++){
  const x=i?239:74;
  for(let k=0;k<19;k++){
   const f=(k/19+t*.36+i*.35)%1;
   oval(x+sin(f*7-t*2)*5,62-f*48,2+4*f,4,'rgba(255,247,237,'+.14*sin(f*PI)+')');
  }
 }
},'coffee-table');
sprite('water','',[0,0,330,230],(t,a)=>{
 g.save();g.clip(new Path2D('M59 62Q128 19 235 52L235 89Q153 113 64 77Z'));
 for(let j=0;j<25;j++){
  const x=80+(j*37)%152+4*sin(t+j),y=48+j*13%48;
  path('rgba(171,255,255,'+(.18+.15*sin(j+t*2))+')',1,x,y,x+6,y-.6);
 }
 for(const [x,y] of [[128,65],[180,79],[155,56]]){
  const f=(t*.42+x*.21)%1;oval(x,y,4+f*20,2+f*7,null,'rgba(195,255,255,'+.54*(1-f)+')');
 }
 if(a<2)oval(161,74,45*a,18*a,null,'rgba(255,255,255,'+(1-a/2)+')',1.4);
 g.restore();
 for(let i=0;i<20;i++){
  const f=(t*(.49+i%4*.035)+i*.618)%1,x=186+i*1.98+sin(t*2+i)*1.2,y=103+f*126;
  path('rgba(211,255,255,'+.7*sin(f*PI)+')',1+i%2,x-6*(1-f)**12,y,x,y+7+f*15);
 }
},'koi-pond');
sprite('petals','',[0,0,260,241],(t,a)=>{
 for(let i=0;i<20;i++){
  if(i>7&&a>3)break;
  const f=i>7?Math.min(1,a/2.6):((t*.11+i*.62)%1);
  g.globalAlpha=sin(f*PI);g.save();g.translate(25+i*31%190+18*sin(i+5*f),54+i%3*13+f*149);g.rotate(t+i);oval(0,0,3,1.5,'#ffd4ec');g.restore();
 }
},'blossom-tree');
sprite('thruster','',[0,0,473,166],(t,a)=>{
 g.translate(274,79);g.rotate(-.23);
 for(let j=0;j<12;j++){
  const f=(t*.65+j*.618)%1;
  g.globalAlpha=sin(f*PI);path(j%2?'#94faff':'#c282ff',1.5,-f*219,6*sin(j),-f*219-18,6*sin(j));
 }
 halo(-12,0,36,'#73f7ff',.6+.35*Math.exp(-a));
},'rocket');
let time=0,last=-1,paused=false;
function frame(ms){
 requestAnimationFrame(frame);
 if(ms-last<40)return;
 const editing=stage.classList.contains('layout-editing');
 const freeze=editing||reduce.matches||!motion.checked;
 const raw=stage.dataset.foundation==='raw'&&!$('layered-house').hidden;
 if(!freeze)time+=Math.min(.12,(ms-last)/1000);
 last=ms;
 for(const o of objects){
  const {id,c,w,h,parent}=o;
  const hidden=!raw||(parent?parent.hidden||freeze:!o.enabled.checked)||
   (['garden-lamps','tomato-bed','herb-bed'].includes(id)&&$('layered-greenhouse').hidden);
  const wasHidden=c.hidden;
  if(hidden!==wasHidden)c.hidden=hidden;
  if(hidden||(paused&&freeze&&!wasHidden))continue;
  g=o.ctx;g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,h);g.save();
  g.lineJoin='round';g.lineCap='round';o.draw(time,time-o.at);g.restore();
 }
 paused=freeze;
}
stage.addEventListener('click',e=>{
 if(stage.classList.contains('layout-editing')||e.target.closest('button,details,input,select')||!motion.checked||reduce.matches)return;
 const matches=objects.filter(o=>{
  if(o.c.hidden)return false;
  const r=o.c.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return false;
  if(o.parent)return true;
  const angle=-parseFloat(o.c.style.transform.match(/-?[\d.]+/)?.[0]||0)*PI/180;
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const u=(x*cos(angle)-y*sin(angle))/o.c.offsetWidth+.5,v=(x*sin(angle)+y*cos(angle))/o.c.offsetHeight+.5;
  return u>=0&&u<=1&&v>=0&&v<=1&&o.ctx.getImageData(Math.floor(u*o.c.width)-6,Math.floor(v*o.c.height)-6,13,13).data.some((a,i)=>i%4===3&&a>20);
 }).sort((a,b)=>Number(b.c.style.zIndex)-Number(a.c.style.zIndex));
 if(matches.length)matches[0].at=time;
});
requestAnimationFrame(frame);
})();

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
sprite('windmill','Rooftop windmill',[52,5,94,113],(t,a)=>{
 oval(47,106,11,3,'#301830aa');metal(43,40,8,64);metal(40,98,14,6);
 g.translate(47,43);g.transform(.93,.12,0,1,0,0);g.rotate(t*.61+tau*(1-Math.exp(-a*1.24)));
 for(let i=0;i<3;i++){
  g.rotate(tau/3);g.beginPath();g.moveTo(-1,-3);g.bezierCurveTo(-9,-16,-6,-37,0,-42);g.quadraticCurveTo(5,-41,3,-6);g.closePath();
  g.fillStyle=ramp(-6,0,4,0,'#943556','#f08792','#fff1c9');g.fill();g.strokeStyle=ink;g.lineWidth=1;g.stroke();
  path('#ffcfaa',.9,0,-7,1,-35);
 }
 oval(0,0,5,5,brass(-5,10),ink);
});
sprite('star-dial','Observatory floor dial',[615,267,212,84],(t,a)=>{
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
sprite('star-projector','Star projector',[675,218,146,121],(t,a)=>{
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
sprite('brass-scope','Brass telescope',[562,199,146,143],(t,a)=>{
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
function garden(t,a,herbs=false){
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
   if(herbs){leaf(u,v,1.8*sin(i+k+t*.08),12,"#9ebf47");if(k===2)star(u,v-3,4,"#fff29d");continue}
   oval(u,v,5,5.5,ramp(u,v-5,u,v+5,'#ffd637','#f45320','#832135'),ink);
   oval(u-1.5,v-2,1.25,1.25,'#fff698');
  }
 }
 for(let j=0;j<7;j++)star(12+j*16,35+19*sin(j*8+t*.55),1.6+sin(t*1.5+j),gold);
}
sprite('tomato-bed','Tomato planter',[995,176,119,91],garden);
sprite('herb-bed','Greenhouse window box',[1100,191,96,84],(t,a)=>{g.scale(.78,.9);garden(t+2,a,true)});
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
sprite('server-rack','Server rack',[713,565,80,102],rack);
sprite('study-lamp','Desk lantern',[848,265,84,101],(t,a)=>lamp(42,6,44,t,a));
sprite('desk-lamp','Corner lantern',[1090,284,84,101],(t,a)=>lamp(42,6,44,t,a));
sprite('desk-keys','Keyboard and mouse',[940,372,71,25],(t,a)=>{
 g.transform(1,.09,-.65,.62,18,3);g.fillStyle='#311c2c';g.fillRect(0,0,66,22);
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

(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),button=$('layout-edit-toggle'),panel=$('layout-editor'),selector=$('layout-object'),lock=$('layout-lock'),message=$('layout-message');
const W=1344,H=756,KEY='personalrealm.raw-furniture.layout.v1',defaults={...stage.realmDefaults,...($('layered-kitchen')?{kitchen:[27,0,523,424]}:{}),"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"workstation":[857,341,284,121],"desk-monitors":[919,332,150,56],"desk-chair":[969,400,49,67],"potted-plant":[1145,362,55,62],"blossom-tree":[42,335,190,176],"koi-pond":[55,520,255,178],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]},ids=Object.keys(defaults),fields=['x','y','w','h'].map(k=>$('layout-'+k));
const clone=o=>JSON.parse(JSON.stringify(o)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const angleField=$('layout-angle'),normalize=a=>Number.isFinite(a)?((Math.round(a)+180)%360+360)%360-180:0;
const zeroAngles=()=>Object.fromEntries(ids.map(id=>[id,0]));
// Back-to-front. The architecture anchors are fixed relative to each other,
// but editable objects can cross them (e.g. behind the house).
const defaultOrder=['dome','rocket','house','greenhouse',...($('layered-kitchen')?['kitchen']:[]),'rug','rails','player-fx','sofa','workstation','coffee-table','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','terrace-fence',...Object.keys(stage.realmDefaults||{}),'stair-rail-left','stair-rail-right'];
const anchors=defaultOrder.filter(id=>!ids.includes(id));
const anchorNames={dome:'Observatory dome',house:'House architecture',greenhouse:'Greenhouse',rails:'Legacy rail overlay', 'player-fx':'Floor shadows / effects'};
function normalizeOrder(input){
 if(!Array.isArray(input))return [...defaultOrder];
 const order=[...new Set(input.filter(id=>defaultOrder.includes(id)))];
 const fixed=order.filter(id=>anchors.includes(id));
 if(fixed.some((id,i)=>i&&anchors.indexOf(id)<anchors.indexOf(fixed[i-1])))return [...defaultOrder];
 for(const id of defaultOrder)if(!order.includes(id)){
  const after=defaultOrder.slice(defaultOrder.indexOf(id)+1).find(n=>order.includes(n));
  order.splice(after?order.indexOf(after):order.length,0,id);
 }
 return order;
}
function moveLayer(order,id,to){
 const result=[...order],from=result.indexOf(id);
 if(from<0||(!ids.includes(id)&&!isPart(id)))return result;
 result.splice(from,1);result.splice(clamp(to,0,result.length),0,id);return result;
}
function resetLayer(order,id,defaultOrder){
 const next=order.filter(n=>n!==id),rank=defaultOrder.indexOf(id);
 const after=next.find(n=>defaultOrder.indexOf(n)>rank);
 next.splice(after?next.indexOf(after):next.length,0,id);return next;
}
let boxes=clone(defaults),rotations=zeroAngles(),layerOrder=[...defaultOrder],history=[],editing=false,drag=null;
// Sprite rectangles live in the kitchen's 900 x 730 coordinates. This keeps
// their offsets intact when the entire room moves, turns or changes size.
const partMap=new Map(),partIds=[],isPart=id=>partMap.has(id);
let partOrder=[],partRoot=null,savedKitchen=null;
const sceneOnly=obj=>Object.fromEntries(ids.map(id=>[id,obj[id]]));
function kitchenPacket(){
 if(!partRoot)return savedKitchen;
 const objects={},angles={};
 for(const id of partIds){
  const name=partMap.get(id).id;
  if(boxes[id].some((v,i)=>v!==defaults[id][i]))objects[name]=boxes[id];
  if(rotations[id])angles[name]=rotations[id];
 }
 return {canvas:[900,730],objects,rotations:angles,layerOrder:partOrder.map(id=>partMap.get(id).id)};
}
function localBox(b){
 if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite))return null;
 const [x,y,w,h]=b.map(Math.round);
 return [clamp(x,-3600,3600),clamp(y,-3000,3000),clamp(w,1,2400),clamp(h,1,2000)];
}
function initParts(rig){
 if(partRoot||!rig?.root)return;
 partRoot=rig.root;
 let group;
 for(const p of rig.parts){
  const id='kitchen/'+p.id;
  partIds.push(id);partMap.set(id,p);
  defaults[id]=[p.x,p.y,p.w,p.h];
  boxes[id]=localBox(savedKitchen?.objects?.[p.id])||[...defaults[id]];
  rotations[id]=normalize(savedKitchen?.rotations?.[p.id]);
  if(!group||group.label!=='Kitchen · '+p.group){
   group=document.createElement('optgroup');group.label='Kitchen · '+p.group;selector.append(group);
  }
  group.append(new Option(p.id.replaceAll('-',' '),id));
  p.alphaMask=p.sprite.getContext('2d').getImageData(0,0,p.w,p.h).data;
 }
 const order=Array.isArray(savedKitchen?.layerOrder)?savedKitchen.layerOrder:[];
 partOrder=[...new Set([...order.map(n=>'kitchen/'+n).filter(isPart),...partIds])];
 for(const prev of history){
  for(const id of partIds){prev.boxes[id]=[...boxes[id]];prev.rotations[id]=rotations[id]}
  prev.partOrder=[...partOrder];
 }
 partRoot.addEventListener('kitchen-visibility',()=>{if(isPart(selector.value))sync()});
 sync();
}
function localPoint([x,y]){
 const [l,t,w,h]=boxes.kitchen,a=-rotations.kitchen*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 x-=l+w/2;y-=t+h/2;
 return [450+(x*c-y*s)*900/w,365+(x*s+y*c)*730/h];
}
function pickPart(pt){
 if(!partRoot||$('layered-kitchen').hidden)return null;
 const [x,y]=localPoint(pt);
 for(let i=partOrder.length-1;i>=0;i--){
  const id=partOrder[i],p=partMap.get(id);if(!p.visible)continue;
  const [l,t,w,h]=boxes[id],dx=x-l-w/2,dy=y-t-h/2,a=-rotations[id]*Math.PI/180;
  const u=Math.floor(((dx*Math.cos(a)-dy*Math.sin(a))/w+.5)*p.w);
  const v=Math.floor(((dx*Math.sin(a)+dy*Math.cos(a))/h+.5)*p.h);
  if(u>=0&&v>=0&&u<p.w&&v<p.h&&p.alphaMask[(v*p.w+u)*4+3]>28)return id;
 }
 return null;
}
function placePart(el,b,a){
 const [x,y,w,h]=b;
 Object.assign(el.style,{position:'absolute',left:x/9+'%',top:y/7.3+'%',width:w/9+'%',height:h/7.3+'%',transformOrigin:'50% 50%',transform:'rotate('+a+'deg)'});
}
function hidden(id){return isPart(id)?$('layered-kitchen').hidden||!partMap.get(id).visible:$('layered-'+id).hidden}
function activeOrder(){return isPart(selector.value)?partOrder:layerOrder}
const snapshot=()=>({partOrder:[...partOrder],boxes:clone(boxes),rotations:clone(rotations),layerOrder:[...layerOrder]});
function clean(a){if(!Array.isArray(a)||a.length!==4||!a.every(Number.isFinite))return null;const w=clamp(Math.round(a[2]),12,W),h=clamp(Math.round(a[3]),12,H);return [clamp(Math.round(a[0]),0,W-w),clamp(Math.round(a[1]),0,H-h),w,h]}
let storageOK=true;
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved?.version===1&&saved.foundation==='raw'&&saved.canvas?.[0]===W&&saved.canvas?.[1]===H){// Retire test placements once, preserving unrelated furniture and a recovery copy.
const backup=KEY+'.before-kitchen-50';
if(!saved.kitchenMotion&&!localStorage.getItem(backup)&&saved.kitchenSprites){
 localStorage.setItem(backup,JSON.stringify(saved));
 saved.kitchenSprites=null;
 if(saved.objects)delete saved.objects.kitchen;
 if(saved.rotations)delete saved.rotations.kitchen;
 if(Array.isArray(saved.layerOrder))saved.layerOrder=resetLayer(saved.layerOrder,'kitchen',defaultOrder);
 localStorage.setItem(KEY,JSON.stringify(saved));
}
savedKitchen=saved.kitchenSprites||null;layerOrder=normalizeOrder(saved.layerOrder);for(const id of ids){const v=clean(saved.objects?.[id]);rotations[id]=normalize(saved.rotations?.[id]);if(v){if(id==='workstation'&&saved.deskAsset!=='desk-v25'){const dh=Math.round(v[2]*406/953);boxes[id]=clean([v[0],v[1]+v[3]-dh,v[2],dh])}else if(id==='blossom-tree'&&saved.treeAsset!=='tree-v30'){if(v.every((n,i)=>n===[55,390,175,147][i]))boxes[id]=[...defaults[id]];else{const nh=Math.round(v[2]*241/260);boxes[id]=clean([v[0],v[1]+v[3]-nh,v[2],nh])}}else boxes[id]=v}}const b=defaults.workstation,q=boxes.workstation,sx=q[2]/b[2],sy=q[3]/b[3];for(const id of ['desk-monitors','desk-chair'])if(!clean(saved.objects?.[id])){const a=defaults[id];boxes[id]=clean([q[0]+(a[0]-b[0])*sx,q[1]+(a[1]-b[1])*sy,a[2]*sx,a[3]*sy])}}}catch(e){storageOK=false}
for(const id of ids){const im=$('layered-'+id);im.dataset.layoutId=id;im.draggable=false}
stage.tabIndex=-1;
const outline=document.createElement('div');outline.id='layout-selection';outline.hidden=true;outline.setAttribute('aria-hidden','true');
const handle=document.createElement('span');handle.id='layout-resize';const rotateHandle=document.createElement('span');rotateHandle.id='layout-rotate';outline.append(handle,rotateHandle);stage.append(outline);
function packet(){return {version:1,kitchenMotion:50,foundation:'raw',canvas:[W,H],deskAsset:'desk-v25',treeAsset:'tree-v30',objects:sceneOnly(boxes),rotations:sceneOnly(rotations),kitchenSprites:kitchenPacket(),layerOrder:[...layerOrder]}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(packet()));storageOK=true}catch(e){storageOK=false}message.textContent=storageOK?'Saved in this browser. Export to share.':'Browser storage unavailable; export to keep your layout.'}
function place(el,b,a){const [x,y,w,h]=b;Object.assign(el.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',transformOrigin:'50% 50%',transform:`rotate(${a}deg)`})}
const layerList=$('layout-layer-list');
function applyLayers(){
 const raw=stage.dataset.foundation==='raw';
 for(const [index,id] of layerOrder.entries()){
  const el=$('layered-'+id);if(el)el.style.zIndex=raw?String((index+1)*10):'';
 }
}
let lastStack="";
function syncLayers(){
 applyLayers();
 const selected=selector.value,order=activeOrder(),key=selected+'|'+order.join(',');
 if(key===lastStack)return;lastStack=key;
 $('layout-layer-controls').querySelector('p').textContent=isPart(selected)?'Front to back within the kitchen. Choose Kitchen and portal to move the whole room.':'Top = front. Move objects across other objects or the fixed architecture layers.';
 layerList.replaceChildren(...[...order].reverse().map(id=>{
  const opt=document.createElement('option');opt.value=id;
  const label=Array.from(selector.options).find(o=>o.value===id)?.text||anchorNames[id]||id;
  opt.textContent=label+(anchors.includes(id)?' (fixed)':'');opt.disabled=anchors.includes(id);return opt;
 }));
 layerList.value=selected;
 const rank=order.indexOf(selected);
 $('layout-layer-status').textContent='Layer '+(order.length-rank)+' of '+order.length+' (front to back)';
 for(const id of ['layout-layer-front','layout-layer-forward'])$(id).disabled=rank===order.length-1;
 for(const id of ['layout-layer-back','layout-layer-backward'])$(id).disabled=rank===0;
}
function sync(){syncLayers();for(const id of ids)place($('layered-'+id),boxes[id],rotations[id]);const part=isPart(selector.value);
 if(partRoot){
  place(partRoot,boxes.kitchen,rotations.kitchen);
  for(const [index,id] of partOrder.entries()){
   const el=partMap.get(id).sprite;
   placePart(el,boxes[id],rotations[id]);el.style.zIndex=index+1;
  }
 }
 const host=part?partRoot:stage;
 if(outline.parentNode!==host)host.append(outline);
 fields.forEach((field,i)=>{
  field.min=part?[-3600,-3000,1,1][i]:i<2?0:12;
  field.max=part?[3600,3000,2400,2000][i]:i%2?H:W;
 });
 const b=boxes[selector.value];fields.forEach((f,i)=>f.value=b[i]);angleField.value=rotations[selector.value];(part?placePart:place)(outline,b,rotations[selector.value]);outline.dataset.label=selector.options[selector.selectedIndex].text+' · '+b[2]+' × '+b[3]+' · '+rotations[selector.value]+'°';outline.hidden=!editing||hidden(selector.value);stage.dispatchEvent(new CustomEvent('layered-layout-change',{detail:{...sceneOnly(boxes),rotations:sceneOnly(rotations),layerOrder:[...layerOrder]}}));$('layout-undo').disabled=!history.length}
function checkpoint(before){if(JSON.stringify(before)===JSON.stringify(snapshot()))return;history.push(before);if(history.length>50)history.shift();sync();save()}
function update(id,b,commit=true){const next=isPart(id)?localBox(b):clean(b);if(!next)return;const before=snapshot();boxes[id]=next;sync();if(commit)checkpoint(before)}
function rotate(id,a,commit=true){const before=snapshot();rotations[id]=normalize(a);sync();if(commit)checkpoint(before)}
function setEditing(on){if(on&&(stage.dataset.foundation!=='raw'||$('layered-house').hidden)){message.textContent='Select raw architecture first.';return}if(drag)finishDrag();editing=on;panel.hidden=!on;button.setAttribute('aria-pressed',String(on));button.textContent=on?'Exit layout editor':'Edit layout';stage.classList.toggle('layout-editing',on);stage.classList.remove('player-active');stage.dispatchEvent(new Event('layered-edit-mode'));sync();if(on){$('layered-tools').open=false;selector.focus();message.textContent=storageOK?'Changes save locally.':'Export to keep changes.'}}
function point(e){const r=stage.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]}
function finishDrag(){if(!drag)return;const before=drag.before,id=drag.pointer;drag=null;delete outline.dataset.rotating;stage.classList.remove('layout-dragging');if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);checkpoint(before)}
function changeLayer(target){
 const before=snapshot();if(isPart(selector.value))partOrder=moveLayer(partOrder,selector.value,target);else layerOrder=moveLayer(layerOrder,selector.value,target);checkpoint(before);
}
layerList.onchange=()=>{if(ids.includes(layerList.value)||isPart(layerList.value)){selector.value=layerList.value;sync()}};
$('layout-layer-front').onclick=()=>changeLayer(activeOrder().length-1);
$('layout-layer-forward').onclick=()=>changeLayer(activeOrder().indexOf(selector.value)+1);
$('layout-layer-backward').onclick=()=>changeLayer(activeOrder().indexOf(selector.value)-1);
$('layout-layer-back').onclick=()=>changeLayer(0);
button.onclick=()=>setEditing(!editing);$('layout-done').onclick=()=>setEditing(false);selector.onchange=()=>{sync();stage.focus({preventScroll:true})};
stage.addEventListener('pointerdown',e=>{
 if(!editing||e.button!==0||drag)return;
 const resizing=e.target===handle,rotating=e.target===rotateHandle,pt=point(e);
 let id=resizing||rotating?selector.value:e.target.dataset?.layoutId;
 if(!resizing&&!rotating&&partRoot){
  const hit=pickPart(pt);
  if(hit&&(id==='kitchen'||!id||layerOrder.indexOf(id)<layerOrder.indexOf('kitchen')||selector.value===hit))id=e.altKey?'kitchen':hit;
 }
 if((!ids.includes(id)&&!isPart(id))||hidden(id))return;
 e.preventDefault();stage.focus({preventScroll:true});selector.value=id;sync();
 drag={id,pointer:e.pointerId,start:isPart(id)?localPoint(pt):pt,box:[...boxes[id]],before:snapshot(),resize:resizing,rotating,angle:rotations[id]};
 if(rotating)outline.dataset.rotating='true';
 stage.setPointerCapture(e.pointerId);stage.classList.add('layout-dragging')
});
stage.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 const part=isPart(drag.id),min=part?1:12,maxW=part?2400:W,maxH=part?2000:H;
 const [x,y]=part?localPoint(point(e)):point(e),dx=x-drag.start[0],dy=y-drag.start[1],b=[...drag.box],r=drag.angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 if(drag.rotating){const cx=b[0]+b[2]/2,cy=b[1]+b[3]/2,start=Math.atan2(drag.start[1]-cy,drag.start[0]-cx),end=Math.atan2(y-cy,x-cx);let a=drag.angle+(end-start)*180/Math.PI;if(e.shiftKey)a=Math.round(a/15)*15;rotate(drag.id,a,false);return}
 if(drag.resize){const u=c*dx+s*dy,v=-s*dx+c*dy,ow=b[2],oh=b[3];if(lock.checked){const factor=clamp(1+(Math.abs(u/ow)>=Math.abs(v/oh)?u/ow:v/oh),Math.max(min/ow,min/oh),Math.min(maxW/ow,maxH/oh));b[2]*=factor;b[3]*=factor}else{b[2]=clamp(ow+u,min,maxW);b[3]=clamp(oh+v,min,maxH)}const dw=(b[2]-ow)/2,dh=(b[3]-oh)/2;b[0]+=c*dw-s*dh-dw;b[1]+=s*dw+c*dh-dh
 }else{b[0]+=dx;b[1]+=dy}update(drag.id,b,false)
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,e=>{if(drag&&e.pointerId===drag.pointer)finishDrag()});
fields.forEach((field,i)=>field.addEventListener('change',()=>{const b=[...boxes[selector.value]],v=field.valueAsNumber;if(!Number.isFinite(v)){sync();return}if(lock.checked&&i>=2){const part=isPart(selector.value),m=part?1:12,ratio=clamp(v/b[i],Math.max(m/b[2],m/b[3]),Math.min((part?2400:W-b[0])/b[2],(part?2000:H-b[1])/b[3]));b[2]*=ratio;b[3]*=ratio}else b[i]=v;update(selector.value,b)}));
angleField.addEventListener('change',()=>{if(Number.isFinite(angleField.valueAsNumber))rotate(selector.value,angleField.valueAsNumber);else sync()});
$('layout-rotate-left').onclick=()=>rotate(selector.value,rotations[selector.value]-15);
$('layout-rotate-right').onclick=()=>rotate(selector.value,rotations[selector.value]+15);
$('layout-rotate-reset').onclick=()=>rotate(selector.value,0);
window.addEventListener('keydown',e=>{if(!editing)return;if(e.key==='Escape'){setEditing(false);e.preventDefault();return}if(e.target instanceof Element&&e.target.closest('input,select,textarea,button'))return;const key=e.key.toLowerCase();if(key==='q'||key==='e'){e.preventDefault();rotate(selector.value,rotations[selector.value]+(key==='q'?-1:1)*(e.shiftKey?15:1));return}const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir)return;e.preventDefault();const b=[...boxes[selector.value]],step=e.shiftKey?10:1;b[0]+=dir[0]*step;b[1]+=dir[1]*step;update(selector.value,b)});
$('layout-undo').onclick=()=>{if(history.length){const prev=history.pop();boxes=prev.boxes;rotations=prev.rotations;layerOrder=prev.layerOrder;partOrder=prev.partOrder;sync();save()}};
$('layout-reset-object').onclick=()=>{const before=snapshot();boxes[selector.value]=[...defaults[selector.value]];rotations[selector.value]=0;if(isPart(selector.value))partOrder=resetLayer(partOrder,selector.value,partIds);else layerOrder=resetLayer(layerOrder,selector.value,defaultOrder);sync();checkpoint(before)};$('layout-reset').onclick=()=>{const before=snapshot();boxes=clone(defaults);rotations=zeroAngles();for(const id of partIds)rotations[id]=0;partOrder=[...partIds];layerOrder=[...defaultOrder];sync();checkpoint(before)};
$('layout-export').onclick=()=>{const blob=new Blob([JSON.stringify(packet(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='personalrealm-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Layout exported. Send the JSON to make it the site default.'};
$('layered-house-select').addEventListener('change',()=>{if(editing)setEditing(false)});
const observer=new MutationObserver(()=>{applyLayers();outline.hidden=!editing||hidden(selector.value);button.disabled=stage.dataset.foundation!=='raw'||$('layered-house').hidden});observer.observe(stage,{attributes:true,attributeFilter:['data-foundation']});for(const id of [...ids,'house'])observer.observe($('layered-'+id),{attributes:true,attributeFilter:['hidden']});button.disabled=stage.dataset.foundation!=='raw'||$('layered-house').hidden;sync();
window.addEventListener('kitchen-ready',()=>initParts(window.kitchenRig),{once:true});
initParts(window.kitchenRig);
})();
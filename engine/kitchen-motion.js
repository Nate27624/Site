// Effects stay in artwork coordinates. The layout editor owns the sprite transforms.
export function animateKitchen({root,byId}){
 const stage=document.getElementById('layered-stage'), part=id=>byId.get(id);
 const tau=2*Math.PI,{sin,cos}=Math, clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>(1-cos(Math.PI*clamp(x)))/2;
 const pans=['small-skillet','black-skillet','copper-skillet','brass-skillet'];
 const starts=new Map(),effects=[],changed=new Set();
 const editing=()=>stage.classList.contains('layout-editing');
 function layer(id,x,y,w,h,draw){
  const c=document.createElement('canvas'),p=part(id);
  c.width=w*2;c.height=h*2;c.dataset.motion=id;
  p.sprite.after(c);
  const g=c.getContext('2d');
  function align(){
   const s=p.sprite.style,sx=parseFloat(s.width)*9/p.w,sy=parseFloat(s.height)*7.3/p.h;
   const dx=(x-192-p.x)*sx,dy=(y-18-p.y)*sy;
   Object.assign(c.style,{position:'absolute',pointerEvents:'none',zIndex:s.zIndex,
    left:parseFloat(s.left)+dx/9+'%',top:parseFloat(s.top)+dy/7.3+'%',
    width:w*sx/9+'%',height:h*sy/7.3+'%',transform:s.transform,
    transformOrigin:(p.w*sx/2-dx)*100/(w*sx)+'% '+(p.h*sy/2-dy)*100/(h*sy)+'%'});
  }
  align();stage.addEventListener('layered-layout-change',align);
  effects.push((t,age)=>{
   c.hidden=editing()||!p.visible;
   if(c.hidden)return;
   g.setTransform(2,0,0,2,-2*x,-2*y);g.clearRect(x,y,w,h);
   g.save();draw(g,t,age);g.restore();
  });
 }
 function glow(g,x,y,r,color,strength){
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
  g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
 }
 function line(g,color,width,...coords){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();
  for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
  g.stroke();
 }
 function dot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
 }
 function fade(id,a){
  const el=part(id).sprite;changed.add(el);el.style.opacity=a;
 }
 layer('clock-face',1042,406,34,46,g=>{
  const now=new Date(),seconds=now.getSeconds()+now.getMilliseconds()/1000;
  const minutes=now.getMinutes()+seconds/60,hours=now.getHours()+minutes/60;
  g.translate(1059,429);g.transform(.68,-.17,0,1,0,0);
  dot(g,0,0,18,'#ffdfa1');
  for(let i=0;i<12;i++){
   line(g,'#703626',i%3?1.3:2.4,0,-17,0,i%3?-15:-13);g.rotate(tau/12);
  }
  g.lineCap='round';
  for(const [id,f,len,w,color] of [['clock-hour-hand',hours/12,9,3.1,'#39192c'],['clock-minute-hand',minutes/60,14,2.2,'#321b34'],[null,seconds/60,16,1.4,'#e02f26']]){
   if(id&&!part(id).visible)continue;
   g.save();g.rotate(f*tau);line(g,color,w,0,3,0,-len);g.restore();
  }
  dot(g,0,0,2.1,'#832833');
 });
 layer('portal-vortex',832,328,176,302,(g,t,age)=>{
  const pulse=Math.exp(-age('portal')*1.7);
  glow(g,918,483,87,'#757bff',.28+pulse*.4);
  glow(g,917,563,65,'#6affff',.22+.09*sin(t*3));
  g.clip(new Path2D('M869 591L869 439C871 361 944 329 966 392Q972 410 968 444L968 566Z'));
  g.translate(913,477);g.transform(1,-.18,0,1.86,0,0);
  const spin=t*.88+4*(1-pulse);
  dot(g,0,0,90,'#21106688');
  glow(g,0,0,47,'#110741',.96);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){
   g.beginPath();
   for(let j=0;j<=84;j++){
    const r=4+j*.76,a=i*tau/5+spin-r*.069+.06*sin(t*3+j*.15);
    g.lineTo(r*cos(a),r*sin(a));
   }
   g.strokeStyle=i%2?'#eb83ff99':'#5dfaff99';
   g.lineWidth=1.15;g.stroke();g.lineWidth=5;g.globalAlpha=.18;g.stroke();g.globalAlpha=1;
  }
  for(let i=0;i<72;i++){
   const f=(i*.618+t*.24+pulse*.3)%1,a=i*17+spin+f*3,r=68*(1-f);
   g.globalAlpha=sin(f*Math.PI);dot(g,r*cos(a),r*sin(a),.4+i%4*.24,'#caffff');
  }
  g.globalAlpha=1;glow(g,0,0,13+42*pulse,'#83faff',.5+pulse*.45);
 });
 for(const [id,x,y,r] of [['stair-lantern',382,324,63],['portal-globe',931,303,85],['wall-lantern',1047,353,72],['range-light',745,359,88],['shelf-lamp',582,401,51],['left-wall-light',498,447,49],['beacon-light',862,32,26]]){
  layer(id,x-r,y-r,r*2,r*2,(g,t)=>{
   const q=t+x,light=.48+.13*sin(q*3)+.08*sin(q*8.1)+.06*sin(q*13.9);
   glow(g,x,y,r,'#ff8a24',light);glow(g,x,y,r*.33,'#fff49e',light+.15);
  });
 }
 layer('soup-surface',589,445,100,104,(g,t,age)=>{
  const boost=Math.exp(-age('soup')*1.6);
  glow(g,638,526,39,'#ffaa16',.35+.14*sin(t*5));
  for(let i=0;i<13;i++){
   const f=(t*(.85+i%3*.14)+i*.381)%1;
   dot(g,614+i*4,528+sin(i*9)*2-f*f*(6+boost*21),sin(f*Math.PI)*2.5,'#fff8b9');
  }
  if(!part('steam').visible)return;
  for(let i=0;i<3;i++)for(let j=0;j<32;j++){
   const f=(j/32+t*.52+i*.32)%1;
   g.globalAlpha=.13*sin(f*Math.PI);
   dot(g,622+i*15+sin(f*8-t*3+i)*7,523-f*66,2+f*5,'#ffeada');
  }
 });
 function stamp(g,id){
  const p=part(id);if(p.visible)g.drawImage(p.sprite,p.x+192,p.y+18);
 }
 const doors=['fridge-left-door','fridge-right-door','fridge-left-display','fridge-right-display','fridge-note'];
 layer('fridge',633,393,188,182,(g,t,age)=>{
  const a=age('fridge'),open=ease(a/.52)*ease((3.6-a)/.65);
  if(!open)return;
  for(const id of doors)fade(id,0);
  g.save();g.translate(690,418);g.transform(1,.15,0,1,0,0);
  g.fillStyle='#275173';g.fillRect(0,0,74,101);
  g.fillStyle='#a4edf7';g.fillRect(4,5,66,92);
  for(let row=0;row<3;row++){
   const y=32+row*31;
   for(let i=0;i<4;i++){
    const x=9+i*15,h=12+(i*7+row*3)%11;
    g.fillStyle=['#ff7755','#73984f','#fff4cf','#e9a138'][(i+row)%4];
    g.fillRect(x,y-h,10,h);g.fillRect(x+2,y-h-3,6,4);
    g.fillStyle='#ffffffbb';g.fillRect(x+1,y-h+4,8,4);
   }
   line(g,'#fff',3,5,y,69,y);
  }
  g.restore();glow(g,727,473,89,'#83eeff',open*.44);
  for(const side of [-1,1]){
   const x=side<0?690:764,angle=open*2.03;
   g.save();g.translate(x,0);g.transform(cos(angle),-side*.48*sin(angle),0,1,0,0);g.translate(-x,0);
   for(const id of side<0?[doors[0],doors[2]]:[doors[1],doors[3],doors[4]])stamp(g,id);
   g.restore();
  }
  for(let i=0;i<9;i++){
   const f=(t*.69+i*.23)%1,x=696+i*8,y=532-75*f;
   g.globalAlpha=open*sin(f*Math.PI);line(g,'white',1.6,x-3,y,x+3,y);line(g,'white',1.6,x,y-4,x,y+4);
  }
 });
 // Project a tilted dish, support ribs and feed horn around the vertical mast.
 layer('satellite-dish',868,9,160,127,(g,t,age)=>{
  const f=age('dish')/1.85;if(f>=1)return;
  const mix=Math.min(1,f*11,(1-f)*11);
  fade('satellite-dish',1-mix);fade('dish-receiver',1-mix);
  g.globalAlpha=mix;
  const a=tau*ease(f)-.58;
  function point(u,v,d){
   const x=.8*u+.6*d;
   return [946+x*cos(a)-v*sin(a),88+.6*u-.8*d+.36*(x*sin(a)+v*cos(a))];
  }
  function feed(){
   const b=point(0,0,0),tip=point(0,0,58);
   line(g,'#35253c',8,...b,...tip);line(g,'#ffe6cd',3,...b,...tip);
   dot(g,...tip,8,'#38273f');dot(g,...tip,5,'#b8faff');
  }
  const front=.8*.36+.6*sin(a)>0;
  line(g,'#382340',17,944,115,946,88);
  if(!front)feed();
  for(let j=0;j<48;j++){
   const arc=k=>point(49*cos(k*tau/48),49*sin(k*tau/48),15);
   const c=point(0,0,0),b=arc(j),e=arc(j+1);
   g.beginPath();g.moveTo(...c);g.lineTo(...b);g.lineTo(...e);g.closePath();
   g.fillStyle='hsl(326 31% '+((front?72:43)+12*sin(j*tau/48+a))+'%)';
   g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=1;g.stroke();
   if(j%6===0)line(g,'#6d506b',1.5,...c,...b);
  }
  for(let j=0;j<48;j++){
   const rim=k=>point(49*cos(k*tau/48),49*sin(k*tau/48),15);
   line(g,'#ffdecf',3,...rim(j),...rim(j+1));
  }
  if(front)feed();
 });
 function action(e){
  if(editing()||root.hidden||e.target.closest('button,input,select,details,a'))return;
  for(const id of [...pans,'satellite-dish','dish-receiver','dish-base','fridge','soup-pot','steam','portal-vortex']){
   const p=part(id),b=p.sprite.getBoundingClientRect();
   if(!p.visible||e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)continue;
   return pans.includes(id)?id:id==='fridge'?id:id==='portal-vortex'?'portal':id.includes('dish')?'dish':'soup';
  }
 }
 stage.addEventListener('click',e=>{
  const id=action(e);if(!id)return;
  const now=performance.now()/1000;
  if(id==='dish'&&now-starts.get(id)<1.85)return;
  starts.set(id,now);
 });
 let last=-1;
 function tick(ms){
  requestAnimationFrame(tick);
  if(ms-last<24)return;last=ms;
  for(const el of changed){el.style.opacity='';el.style.rotate='';el.style.transformOrigin='50% 50%'}
  changed.clear();
  if(root.hidden)return;
  const t=ms/1000,age=id=>t-(starts.get(id)??-Infinity);
  for(const effect of effects)effect(t,age);
  if(editing()){starts.clear();return}
  function swing(id,angle){
   const p=part(id),el=p.sprite;changed.add(el);
   el.style.transformOrigin=p.pivot[0]*100/p.w+'% '+p.pivot[1]*100/p.h+'%';
   el.style.rotate=angle+'rad';
  }
  fade('clock-hour-hand',0);fade('clock-minute-hand',0);
  swing('clock-pendulum',.12*sin(t*Math.PI));
  fade('steam',.48+.22*sin(3*t));
  for(const id of pans){
   const a=age(id);if(a<2.8)swing(id,.43*sin(a*13)*Math.exp(-1.7*a));
  }
 }
 requestAnimationFrame(tick);
}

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
   if(host==='koi-pond'){
    // Keep the lip fixed to pond space, and size the fall to the visible viewport.
    const scale=parent.offsetHeight/230;
    const depth=scale?Math.min(3600,Math.max(h,Math.ceil((innerHeight-stage.getBoundingClientRect().top-parent.offsetTop)/scale)+8)):h;
    c.style.height=parseFloat(parent.style.height)*depth/230+'%';
    c.style.transformOrigin='50% '+115/depth*100+'%';
    if(c.height!==depth*2){c.height=depth*2;c.hidden=true}

   }
  }
  if(host==='koi-pond')window.addEventListener('resize',follow);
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
// All of these sprites use contours in the original, unscaled 1670 x 941 concept.
const atlas=new Image(),paths=new Map();
atlas.src='assets/layered/realm-concept.webp';
// Keep luminous chart marks as alpha, excluding timber seen through the glass.
const chart=document.createElement('canvas');
function extractChart(){
 chart.width=114;chart.height=54;
 const ctx=chart.getContext('2d');
 ctx.drawImage(atlas,906,272,114,54,0,0,114,54);
 const im=ctx.getImageData(0,0,114,54),p=im.data;
 for(let i=0;i<p.length;i+=4){
  p[i+3]=Math.min(225,Math.max(0,(p[i+1]-126)*1.8));
  p[i]=Math.min(197,p[i]);p[i+1]=240;p[i+2]=255;
 }
 ctx.putImageData(im,0,0);
}
let ready=false;
atlas.decode().then(()=>{extractChart();isolateCanopy();ready=true;paused=false;$('layered-greenhouse').style.opacity='0'}).catch(e=>console.error('Realm artwork unavailable',e));
// The canopy crosses open sky. Fade blue only above the glass roofline.
const canopy=document.createElement('canvas');
function isolateCanopy(){
 canopy.width=350;canopy.height=240;
 const ctx=canopy.getContext('2d');
 ctx.drawImage(atlas,1210,110,350,240,0,0,350,240);
 const im=ctx.getImageData(0,0,350,240),p=im.data;
 for(let x=0;x<350;x++){
  const roof=103-73*Math.sqrt(Math.max(0,1-((x-175)/165)**2));
  for(let y=0;y<roof-1;y++){
   const i=(y*350+x)*4;
   p[i+3]*=Math.max(0,Math.min(1,(10+Math.max(p[i],p[i+1])-p[i+2])/20));
  }
 }
 ctx.putImageData(im,0,0);
}
function cut(d){
 if(!paths.has(d))paths.set(d,new Path2D(d));
 g.save();g.clip(paths.get(d));g.drawImage(atlas,0,0);g.restore();
}
function contact(x,y,w,h){
 g.save();g.translate(x,y);g.scale(w,h);
 const shade=g.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,'#23132fcc');shade.addColorStop(.68,'#31142e66');shade.addColorStop(1,'#31142e00');
 g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
}
function pivot(x,y,angle,paint){
 g.save();g.translate(x,y);g.rotate(angle);g.translate(-x,-y);paint();g.restore();
}
function art(id,label,box,source,draw){
 const [x,y,w,h]=source;
 sprite(id,label,box,(t,a)=>{
  if(!ready)return;
  g.scale(box[2]/w,box[3]/h);g.translate(-x,-y);draw(t,a);
 });
}
function gleam(x,y,r,t){
 halo(x,y,r,'#ffb535',.28+.025*sin(t));halo(x,y,r*.37,'#fffacb',.23);
}
art('windmill','Rooftop windmill',[56,1,91,119],[126,-4,110,144],(t,a)=>{
 cut('M178 53L182.5 53 186 119Q181 123 175 120Z');
 pivot(181,51,t*.56-tau*Math.exp(-a),()=>cut('M175.33 45.33Q163.33 38.33 163.33 10.67Q166.67 2.67 178.67 30L179.67 44 185.67 50Q199.33 43.67 221.67 57.67Q222.67 62.67 201.67 60.33L186.33 53 182 55 175.67 55.33Q162.67 72 149.67 81.33Q142 81.33 156.33 63.33L166 55 174 52Z'));
});
// The far rim is obscured in the painting. Reuse its visible violet tile
// texture around the entire ellipse, then inlay the brass markings.
art('star-dial','Observatory floor dial',[650,288,178,80],[0,0,312,112],(t,a)=>{
 g.save();g.translate(156,56);g.scale(1,.318);
 oval(0,0,149,149,'#4b25463b','#552238',2);
 g.save();g.beginPath();g.arc(0,0,148,0,tau);g.arc(0,0,120,0,tau,true);g.clip();
 for(let i=0;i<48;i++){
  g.rotate(tau/48);
  g.drawImage(atlas,865+(i%4)*9,410,10,5,-11,118,22,33);
  g.fillStyle='#40295497';g.fillRect(-11,118,22,33);
  path('#52293d',1.8,0,120,0,149);
  path('#ffce8188',1,1.7,121,1.7,149);
 }
 g.restore();
 for(const r of [120,145])oval(0,0,r,r,null,'#66343b',3);
 oval(0,0,138,138,null,'#dc8738',4);oval(0,0,139,139,null,'#ffdc86',2);
 for(let i=0;i<24;i++){
  g.rotate(PI/12);path('#ffd376',1.7,0,124,0,i%3?130:138);
  if(i%3===0){oval(0,139,3.8,5,gold);halo(0,139,13,'#ffb338',.45+.23*sin(t+i)+.3*Math.exp(-a))}
 }
 g.restore();
});
art('orrery','Celestial orrery',[613,0,252,232],[807,0,296,274],(t,a)=>{
 cut('M949 0H960L957 11 961 16 957 23 958 34Q986 54 959 75L960 82 957 91 959 105 957 151 961 159 959 174 950 174 948 157 953 146 953 111 950 102 953 92 949 79 951 75Q922 53 952 35L953 28 949 18 953 10Z M952 42Q931 56 950 69L952 60Z M958 42L958 60 960 69Q976 57 958 42Z M950 239H960V255L964 261 955 268 947 260 952 254Z');
 const spin=t*.095-tau*Math.exp(-a*1.05);
 const rings=[[121,23,-.34,5.28,1010,141,21],[85,48,.21,3.32,893,186,17],[74,31,-.18,.7,1024,217,12]];
 function arc([r,b,tilt,phase,sx,sy,radius],i,front){
  g.save();g.translate(955,201);g.rotate(tilt);
  g.beginPath();g.ellipse(0,0,r,b,0,front?0:PI,front?PI:tau);
  g.strokeStyle='#d36120aa';g.lineWidth=3.3;g.stroke();
  g.strokeStyle='#ffdf74';g.lineWidth=1.35;g.stroke();
  const angle=phase+spin*(i+1);
  if((sin(angle)>=0)===front){
   g.translate(r*cos(angle),b*sin(angle));g.rotate(-tilt);
   halo(0,0,radius*1.65,'#ffab43',.32);
   g.save();g.beginPath();g.arc(0,0,radius,0,tau);g.clip();g.drawImage(atlas,-sx,-sy);g.restore();
   if(!i){g.rotate(-.32);g.beginPath();g.ellipse(0,0,32,6,0,0,PI);g.strokeStyle=gold;g.stroke()}
  }
  g.restore();
 }
 rings.forEach((o,i)=>arc(o,i,false));
 halo(955,210,78,'#ff9224',.64);
 cut('M948 169L964 169 963 180C1003 193 988 245 955 244C916 244 911 189 947 180Z');
 gleam(955,212,36,t);
 rings.forEach((o,i)=>arc(o,i,true));
 for(let i=0;i<20;i++)star(955+106*cos(i*5.9+t*.09),202+43*sin(i*2.2+t*.09),1.6+sin(t+i),gold);
});
// One transform in the editor, two depth planes during play.
const glass=document.createElement('canvas');
glass.width=304;glass.height=240;glass.setAttribute('aria-hidden','true');
const glassPen=glass.getContext('2d');
art('star-projector','Star projector',[663,232,152,120],[865,253,180,148],(t,a)=>{
 contact(955,369,86,24);
 // Mirror only the obscured right flank, keeping the original front panel.
 g.save();g.translate(1910,0);g.scale(-1,1);
 cut('M955 328.2C920.6 328.4 897 334.6 888.4 345.4L887.4 365.2Q896.8 382.6 955 383.2Z');g.restore();
 cut('M955 328.2L956 334Q1008 341 994 359L991 379Q974 383 955 383.2Q901 383.2 887.4 365.2L888.4 345.4C897 334.6 920.6 328.4 955 328.2Z');
 halo(955,345,48,'#51eeff',.48);
 g.save();g.translate(-4,1.4*sin(t)-5*Math.exp(-a));
 g.fillStyle=ramp(0,298,0,347,'#56edff00','#56edff23','#adffff80');
 g.fill(new Path2D('M925 301L957 346H962L994 301Z'));
 g.restore();
 const base=g;
 g=glassPen;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,304,240);
 g.save();g.setTransform(base.getTransform());g.translate(-4,1.4*sin(t)-5*Math.exp(-a));
 g.fillStyle=ramp(0,270,0,327,'#32bdff4f','#1465c788','#285fb15e');
 g.fillRect(906,272,114,54);
 g.globalCompositeOperation='lighter';
 g.drawImage(chart,906,272);
 path('#7bffff70',.65,906,274+(t*7)%50,1020,274+(t*7)%50);
 for(let i=0;i<3;i++)star(924+i*34+9*cos(t+i),300+10*sin(t+i),1.6,cyan);
 g.restore();g=base;
});
const projector=$('layered-star-projector');
projector.after(glass);
function syncGlass(){
 glass.style.cssText=projector.style.cssText;
 glass.style.pointerEvents='none';
 glass.hidden=projector.hidden;
}
glass.className='chart-glass';
new MutationObserver(syncGlass).observe(projector,{attributes:true,attributeFilter:['style','hidden']});syncGlass();
art('tea-table','Cherry tree tea table',[158,449,148,92],[190,573,186,115],(t,a)=>{
 contact(281,658,86,16);
 // The left foot sits behind a foreground rail in the atlas.
 g.save();g.translate(-149,0);cut('M351.5 627L367 623 367 651.33 360 654.67 351.5 652Z');g.restore();
 cut('M195.33 617L270 588.67 370 613 370 621.33 367 623 367 651.33 360 654.67 351.33 652.33 351.33 628.33 340.67 632.33 340.67 644.67 335.33 647.33 330.33 645 330.33 636.33 287.33 649.33 287.33 677.33 279 681 270.33 678.67 270.33 650.33 207 630 195.33 626Z');
 cut('M255 617L255.67 606.67 260.33 605.33 260.33 601 264.67 599 265.33 592.67 268 592 270.33 599 274.67 601.33 275 607.67 280.67 607 285 601.33 285.33 592.67 291.33 589.67 292.67 581 295.33 590 303 594 307.33 590.67 311 600.67 317 607.33 318.67 617.33 293 624.67 281 625.33Z');
 for(const [x,y] of [[276,607],[293,596],[307,604]]){
  const flicker=.9+.065*sin(t*3+x)+.04*sin(t*5+y);
  halo(x,y,18+6*Math.exp(-a),'#ff9325',.46*flicker);
  oval(x+.5*sin(t*4+x),y,1.4,3*flicker,'#fffddb');
 }
});
function terraceLight(t,a){
 contact(224,699,18,5);
 cut('M220.67 650.67Q219.33 644.67 223.67 644.33Q229 643.67 227.33 650L230.67 657.33 240 663 238.67 668.33 238.67 689.33 241 693.67 237 696.67 237 702.33 222 706.67 207.33 700.33 207 697 205.67 693.67 209.33 689 209.33 666.33 206.33 662.67 218 655.67Z');
 if(a<2.8){
  for(let i=0;i<7;i++){
   const f=(a-i*.14)/1.8;if(f<0||f>1)continue;
   const x=223+(18+12*f)*sin(i*5.4+f*2),y=684-55*f+4*cos(i+f*6);
   const glow=sin(PI*f);
   halo(x,y,7,'#ffb038',.8*glow);star(x,y,1.8*glow,'#fff1ae');
  }
 }
 gleam(223,678,41,t);halo(221,695,38,'#ffb74d',.19+.34*Math.exp(-a));
}
art('pond-lamp','Pond lantern',[45,459,69,84],[183,620,82,100],terraceLight);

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
function books(id,t){
 const shelf=shelves.get(id);
 if(!shelf.down&&t-shelf.start>1.85){
  for(const row of shelf.rows){row.angles.fill(0);row.lifts.fill(0)}
  return;
 }
 for(const row of shelf.rows){
  const {edges,heights,y,slope,delay,enclosed}=row,n=heights.length;
  const base=x=>enclosed?y-(x-left)*slope:386-Math.max(0,x-1159)*.323;
  const left=edges[0],right=edges[n];
  if(enclosed){
   g.save();const bay=new Path2D('M'+left+' '+y+'L'+right+' '+base(right)+'v-24l-'+(right-left)+' '+(y-base(right))+'Z');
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
   const angle=row.angles[i]=row.from[i]*(1-k)+target*k;
   const lift=row.lifts[i]=row.liftFrom[i]*(1-u)+(shelf.down?0:Math.sin(PI*u)*(enclosed?2.6:4.5));
   g.save();
   if(enclosed){
    const shift=14*Math.sin(angle)*(x-left)/(right-left);
    g.translate(-shift,shift*slope);
   }
   // Settle against the inclined shelf instead of floating above it.
   const settle=enclosed?0:Math.max(0,angle-.7)*4;
   g.translate(r,b-lift+settle);g.rotate(angle);g.translate(-r,-b);
   const top=b-h;
   const d=!enclosed&&i===0?'M1139 383L1139 354 1165 356 1165 385 1159 386Z':'M'+x+' '+base(x)+'L'+x+' '+(top+1)+'L'+r+' '+top+'L'+r+' '+b+'Z';
   g.fillStyle='#2c1529';g.fill(new Path2D(d));cut(d);
   if(!shelf.down&&u>0&&u<1){
    g.globalAlpha*=Math.sin(PI*u);
    halo(r-2,top+4,8,'#9bfaff',.66);star(r-2,top+2,2.3,gold);star(x+1,top+12-12*u,1.25,cyan);
   }
   g.restore();
  }
  if(enclosed)g.restore();
 }
}
const caseId='observatory-library';
rowOfBooks(caseId,[682,690,696,702,708,714,719,723,727],[21,21,18,22,21,21,20,19],276,.21,0,true);
rowOfBooks(caseId,[682,690,696,703,709,716,721,727],[18,20,18,21,19,19,18],307,.235,.14,true);
rowOfBooks(caseId,[682,687,692,697,703,710,716,722,727],[19,19,20,19,20,20,18,18],338,.24,.28,true);
rowOfBooks('study-books',[1139,1165,1171,1181,1188,1196,1203,1209,1218],[29,30,31,35,35,32,29,19],384,.235);
art('observatory-library','Observatory bookcase',[534,174,69,143],[667,170,83,190],(t,a)=>{
 contact(705,342,34,7);
 cut('M673.33 242.67L732.33 233.33 732.33 339.33 679.33 353.67 673.33 352Z');
 books(caseId,t);
 pivot(706,237,.012*sin(t*.86)+.035*sin(a*6)*Math.exp(-a),()=>cut('M673.33 243L677.67 231 683 233 682.33 220 688.33 218.67 681.67 212 674 220.33 674.67 208.67 680.67 205 674 195 686.33 185.67 694.33 190.67 702.67 173 708 185 705.67 192Q721 178.67 730.67 190.67L720 197.33Q732 196.33 737 210.67L725.33 204.67 728 214.33 715.67 203.33 719.67 215.67 707.33 205 698 218.67 708.33 219.33 708 234 714 231 712.67 220.67 716.67 219 720.33 231.67 732.33 233.33 732.33 238.33 679.33 251.33Z'));
});
art('brass-scope','Brass telescope',[566,196,125,154],[772,216,148,178],(t,a)=>{
 contact(845,375,37,9);
 for(const [x,y] of [[818,375],[847,382],[871,375]])contact(x,y,6,2);
 // The four struts surround actual openings in the stand.
 cut('M826.8 347.6L843.6 342.4 843.6 346.2 827.2 350.6Z M848.6 342.4L863.8 347.6 863.8 350.4 848.6 346.2Z M827 350.2L845.2 354.4 845.2 357.8 826.8 353.2Z M848.8 354.6L864.6 350.2 864.6 353.2 848.8 357.8Z');
 cut('M836.4 313.2L840 314.4 829.4 349.2 828.2 353 820.6 372.8Q821 377.8 815.2 376L815.2 373.2 823 352.4 823.6 348.6Z M843 315L848.6 315.2 849.4 353 849.6 357.4 850 375.6Q852 382.6 846.4 383Q842.8 382.4 843.6 376.4L843.8 357 842.8 352.2Z M850 314.6L854.4 314 866.6 348 867.6 352.4 874.4 371.4Q875.6 376.8 869.8 376L867.6 374.4 861.6 353.6 860.6 349.8Z');
 cut('M837.6 294.2L849 287Q853.2 289 852.6 296.4L850.2 299.8 851.6 304.8Q856.8 306 854.8 313.2Q847.2 317 835.2 313Q832.2 307 839.8 305.2L840.8 299.8Z');
 pivot(845,293,-.31*sin(PI*Math.min(1,a/3))+.009*sin(t*.53),()=>{
  cut('M799.8 300L809.8 294 812 291 814.4 290.2 816.8 285.2 820.6 281.6 823 281.4 828.8 278 831.6 274.6 842.6 269.2 847.8 265.2 852.6 262.8 856.8 262.2 867 255.4Q869 247.8 875.4 248C886.4 249 895.2 269.2 886.2 275.2L882 278 879.6 276.2 866.2 283 862 283.4 858.6 286 853.4 287.8 839.2 294.6 835.6 294.2 829.8 296.8 824.6 297.2 818.6 300.2 810.4 301 802.4 304.4Z');
  halo(884,259,14,'#ffcf77',.3);star(885,257,1+4*Math.exp(-a),'#fff9dd');
 });
});
// Derive all glasshouse pieces from a single registration. Only the leaves and
// pendants move. Frame posts and the terrace edge stay fixed across seams.
const gardenParts=new Set();
function gardenPart(id,name,rect,draw){
 const [x,y,w,h]=rect;
 const px=u=>Math.round(957+(u-1200)*.824),py=v=>Math.round(82+(v-103)*.824);
 gardenParts.add(id);
 art(id,name,[px(x),py(y),px(x+w)-px(x),py(y+h)-py(y)],rect,draw);
}
const arch='M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z';
const leftBed='M1222 307V267L1230 262 1235 243 1254 251 1253 234 1266 239 1277 228 1290 235 1301 224 1310 231 1324 228 1333 235 1346 232 1355 245 1359 263 1370 266 1370 325Z';
const rightBed='M1370 325V266L1381 257 1385 242 1398 248 1403 238 1411 243 1422 243 1427 253 1441 249 1454 258 1468 251 1478 257 1490 245 1500 254 1516 239 1523 252 1548 247 1548 307 1454 341Z';
const pendants=[[1372,223,'M1369 202H1373V214L1379 218 1379 229 1370 231 1364 227 1364 217 1369 214Z'],[1395,208,'M1392 164H1396V198L1406 204 1406 228 1395 231 1384 228 1384 204 1392 198Z'],[1439,221,'M1439 188H1442V208L1450 213 1450 235 1441 239 1431 235 1431 213 1439 208Z']];
gardenPart('garden-glass','Greenhouse glass and roof',[1215,110,340,238],(t,a)=>{
 g.save();g.clip(new Path2D(arch));
 g.fillStyle=ramp(0,172,0,321,'#454268ba','#71513cbb','#422e3c');g.fill(new Path2D("M1225 211C1250 111 1505 116 1545 211L1545 305 1454 335 1225 295Z"));
 // Knock out the independently movable pendants and beds.
 g.clip(new Path2D('M1200 100H1560V350H1200Z '+[leftBed,rightBed,...pendants.map(p=>p[2])].join(' ')),'evenodd');
 g.drawImage(canopy,1210,110);g.restore();
 const f=Math.min(a/1.2,1);
 if(f<1){g.save();g.clip(new Path2D(arch));g.globalAlpha=.2*sin(f*PI);path('#fff8cd',16,1190+460*f,114,1100+460*f,306);g.restore()}
});
gardenPart('garden-lamps','Greenhouse lanterns',[1346,159,125,100],(t,a)=>{
 for(const [x,y,d] of pendants)pivot(x,185,.009*sin(t*.65+x)+.085*sin(6*a)*Math.exp(-a),()=>{cut(d);gleam(x,y,34,t+x)});
});
function bed(d,x,y,t,a){
 cut(d);
 gleam(x,y,25,t);
 for(let j=0;j<6;j++){
  const p=(t*.078+j*.381)%1;
  g.globalAlpha=.55*sin(p*PI);star(x+51*sin(j*3.8+t*.21),y+17-p*51,1.4+Math.exp(-a)*3,gold);
 }
}
gardenPart('tomato-bed','Tomato planter',[1220,222,151,105],(t,a)=>bed(leftBed,1307,273,t,a));
gardenPart('herb-bed','Greenhouse window box',[1369,235,183,111],(t,a)=>bed(rightBed,1444,274,t+1,a));
gardenPart('garden-vines','Trailing vines and garden rail',[1205,258,383,177],(t,a)=>{
 // Keep the entire top beam and uprights on the foreground layer.
 cut('M1204 283L1212 282 1470 320 1481 318 1563 294 1564 302 1484 330 1484 356 1466 356 1466 332 1214 292 1214 313 1205 313Z M1221 290L1230 292 1230 318 1221 317Z M1251 295L1261 296 1261 325 1251 324Z M1284 300L1296 301 1296 331 1284 330Z M1316 305L1328 306 1328 336 1316 335Z M1353 310L1365 311 1365 342 1353 341Z M1391 316L1403 317 1403 347 1391 346Z M1428 321L1440 322 1440 354 1428 353Z M1505 318L1516 315 1516 343 1505 345Z M1529 310L1540 306 1540 334 1529 336Z M1553 302L1563 299 1563 325 1553 327Z');
 const wave=.012*sin(t*.8)+.037*Math.exp(-a)*sin(5*a);
 pivot(1367,328,wave,()=>cut('M1330 322L1356 313 1376 324 1404 319 1425 334 1421 376 1416 353 1407 377 1401 356 1395 364 1383 341 1374 356 1364 344 1355 371 1348 344 1338 352Z'));
 pivot(1539,306,-wave,()=>cut('M1522 303L1528 287 1542 278 1546 268 1558 274 1564 266 1578 278 1583 302 1574 308 1566 343 1556 316 1545 350 1542 324 1533 331Z'));
});
// The utility bay follows the two planes beneath the upper terrace.
art('lab-lining','Lab • metal wall panels',[708,517,406,170],[708,517,406,170],(t,a)=>{
 function face(d,x,y,step,count,slant){
  g.save();g.clip(new Path2D(d));
  g.fillStyle=ramp(0,519,0,680,'#111724','#224354','#29505b','#322d41');
  g.fillRect(708,517,406,170);
  for(let i=0;i<count;i++){
   const u=x+i*step,v=y+i*slant;
   g.save();g.translate(u,v);g.transform(1,slant/step,0,1,0,0);
   g.fillStyle=ramp(0,0,step,0,'#111726','#364d57','#223946','#1d303c','#131827');
   g.fillRect(0,0,step,125);
   for(let j=0;j<4;j++){
    const h=j*32;
    path('#111826',2,0,h,step,h);path('#73979b88',1,2,h+2,step-2,h+2);
    oval(4,h+6,1.25,1.25,'#91aaa7');oval(step-5,h+6,1,1,'#bea271');
   }
   g.restore();
  }
  halo(845,614,139,'#15e5f2',.39);halo(1017,626,69,'#ffad4f',.16);
  g.restore();
 }
 face('M719 598L779 536 820 526V618L719 660Z',710,562,22,6,-8);
 face('M819 529L1054 589V676L819 618Z',818,525,24,11,6);
 face('M1078 581L1114 562V644L1078 665Z',1076,577,20,3,-10);
});
art('lab-ducts','Lab • overhead conduits',[806,514,101,78],[990,650,125,97],(t,a)=>{
 cut('M1045 671L1063 675V684L1060 686V699L1068 705L1065 711L1040 706L1047 699V687L1044 684Z M1078 678L1088 680V687L1106 691V684L1113 686V700L1108 703L1085 697L1078 690Z M998 709L1008 706L1008 684L1015 681L1015 732L1005 735L1005 717L998 720Z');
 halo(1055,707,22,'#45dcff',.2);
});
art('lab-cubby','Lab • side instruments',[1070,555,65,105],[1330,690,95,147],(t,a)=>{
 cut('M1360 725L1390 739V772L1360 785Z M1339 759L1375 742V781L1345 799L1339 796Z M1380 709L1407 698L1414 700V730L1385 741L1361 735V719Z M1339 809L1361 801L1373 806V824L1353 832L1339 828Z M1377 793L1399 785L1412 791V807L1389 816L1377 811Z');
 halo(1354,778,20,'#44ddff',.16);
});
art('lab-core','Lab reactor',[782,543,132,142],[977,676,155,164],(t,a)=>{
 contact(1053,809,69,18);
 cut('M990.5 798Q990.5 791.5 1001 788L1001.5 780Q1003.5 774.5 1018.5 770.5L1019 766.5Q1011 763.5 1013 757L1015.5 757Q1018 763 1024.5 761.5L1028 753.5 1028 713Q1028.5 706.5 1043.5 702L1043.5 696.5 1049.5 692.5 1049.5 686 1060 686 1060 692 1065 696.5 1065.5 702.5Q1080.5 706 1081 713L1081 754 1084.5 761Q1091.5 761.5 1089.5 751Q1099 758.5 1089.5 765L1090 769.5Q1109 774 1108 782.5L1108 787.5Q1121 792 1119.5 806C1112.5 834 1000 835 990.5 806Z');
 halo(1054,747,65,'#2fe5ff',.38+.4*Math.exp(-a));
 g.globalCompositeOperation='lighter';
 for(let j=0;j<22;j++){
  const f=(j*.618+t*.32+Math.exp(-a))%1;
  g.globalAlpha=sin(f*PI);oval(1054+sin(j*32+f*4)*16,763-f*46,1.15,1.8,cyan);
 }
});
art('server-rack','Server rack',[704,557,92,113],[884,690,106,144],(t,a)=>{
 cut('M894 749.5L919.5 739.5 932 744 932 809 903.5 822.5 893.5 817.5Z M919.5 732L955 719.5 974 725.5 974 794 939.5 810 933.5 807.5 933.5 743.5 919.5 739Z');
 for(let j=0;j<12;j++){
  const x=910+(j%3)*21,y=767+Math.floor(j/3)*12-j%3*10;
  if(sin(j*5+t*1.9+Math.exp(-a)*5)>.2)halo(x,y,4,j%2?'#00efff':'#ffae25',.87);
 }
});
function sconce(t,a){
 pivot(1107,352,.05*sin(a*6)*Math.exp(-a),()=>{
  cut('M1104 348H1110V355L1122 363 1120 390 1107 397 1094 392 1093 364 1104 355Z');
  gleam(1107,377,45,t);
 });
}
art('study-lamp','Desk lantern',[858,273,74,87],[1063,326,88,103],sconce);
art('desk-lamp','Corner lantern',[1096,283,74,87],[1400,379,87,105],(t,a)=>{
 pivot(1444,409,.05*sin(a*6)*Math.exp(-a),()=>{
  cut('M1440.5 411Q1439.5 404 1445 406L1446.5 411 1445 415 1457.5 422 1456 447.5 1443 455.5 1428.5 450 1428 422 1440.5 415Z');
  gleam(1443,435,43,t);
 });
});
art('desk-keys','Keyboard and mouse',[988,359,60,18],[1254,452,86,24],(t,a)=>{
 cut('M1264.5 464.5L1279.5 455 1323.5 465 1312 474Z M1321.5 473Q1326 462.5 1332.5 466.5Q1335.5 471.5 1325.5 475.5Z');
 if(a<1)halo(1268+30*a,462+5*a,5,'#98faff',.65);
});
art('study-books','Study bookshelf',[900,260,115,65],[1127,316,133,79],(t,a)=>{
 const shelf=shelves.get('study-books');
 const reveal=shelf.down?0:Math.min(1,Math.max(0,(t-shelf.start-1.42)/.27));
 if(reveal<1){
  cut('M1132 383L1139 382 1159 385 1226 365 1226 371.5 1159 394.5 1132 389Z');
  books('study-books',t);
 }
 if(reveal>0){g.save();g.globalAlpha=reveal;cut('M1132 383L1139 380.5 1139 354 1148.5 351.5 1149 348.5 1159 346.5 1160.5 343 1174 341 1177 338.5 1196 337 1208.5 340 1208.5 348 1219 349 1219 365.5 1226 365.5 1226 371.5 1159 394.5 1132 389Z');g.restore()}
 if(a<1.7)halo(1198,362,27,'#ffcf72',.5*sin(a*PI/1.7));
});
art('desk-mug','Steaming desk mug',[1048,324,34,53],[1331,413,43,67],(t,a)=>{
 contact(1349,474,12,4);
 cut('M1338 455.5C1338 449.5 1354.5 450.5 1355 455.5L1355 459.5Q1363 459 1359.5 467L1355.5 468.5 1355 475.5Q1347 480.5 1338.5 475Z M1355 461.5L1355.5 466Q1360.5 462.5 1355 461.5Z');
 for(let j=0;j<18;j++){
  const f=(j/18+t*.37)%1;
  g.globalAlpha=.105*sin(f*PI);oval(1346+sin(t*2-f*6)*4,452-f*(27+8*Math.exp(-a)),2+3*f,3,'#fff1df');
 }
});
art('crystal-cabinet','Starlight cabinet',[1123,371,75,115],[1394,457,95,147],(t,a)=>{
 contact(1442,587,37,10);
 cut('M1409 530.5L1426.5 522 1431.5 522 1431.5 511Q1421 507 1429.5 502.5L1432.5 501.5C1416 485 1431.5 471 1443.5 471C1460.5 470.5 1469 490.5 1455.5 501Q1470 505.5 1457.5 511L1458 520 1464.5 522 1464.5 528.5 1472 530 1472 572.5 1459.5 580 1458.5 585.5 1450.5 585 1449.5 579.5 1416 572.5 1416 575.5 1409.5 575Z');
 halo(1443,494,27,'#c395ff',.28+.45*Math.exp(-a));
 for(let i=0;i<6;i++)star(1442+13*sin(t*.47+i),489+10*cos(t*.8+i*3),1.1+.6*sin(t*2+i),cyan);
});
art('lab-displays','Lab instrument screens',[890,556,112,74],[1105,678,167,110],(t,a)=>{
 cut('M1113.5 683L1158.5 691.5 1158.5 727 1113.5 716.5Z M1172.5 711L1218.5 720 1218.5 757 1172.5 745.5Z M1221.5 723L1270.5 735.5 1270.5 771 1221.5 759Z M1109.5 738.5L1124 734 1148.5 740.5 1148.5 771 1140.5 778 1109.5 769.5Z');
 for(const [x,y] of [[1119,690],[1174,711],[1224,724],[1112,740]]){
  const f=(t*.25+x*.03+Math.exp(-a))%1;
  path('#6defff69',1.25,x,y+f*20,x+30,y+5+f*20);halo(x+14,y+12,24,'#57dcff',.18);
 }
});
art('lab-bench','Lab bench and equipment',[899,616,141,93],[1106,757,193,125],(t,a)=>{
 contact(1197,857,74,14);
 cut('M1115.5 818.5L1142 805 1142 801 1149 799 1149.5 793 1152 793 1152.5 799 1156.5 802 1173.5 794.5 1178.5 795 1179.5 788.5 1182.5 788 1183 795.5 1193.5 798.5 1194 792 1210 784 1242 792.5 1242 808 1249.5 809.5 1249.5 816.5 1244 820 1244 832 1251.5 827.5 1261 830.5 1261 852.5 1251 860 1238.5 857 1238 862.5 1233 863.5 1213 872.5 1194.5 868.5 1194.5 878.5 1186.5 883 1178 881 1178 857.5 1160.5 877 1129 869 1119 867 1119 828 1115.5 826.5Z');
 halo(1226,803,12,'#ffb53d',.4+.35*sin(t*1.8));if(a<2)star(1169,778,5*sin(a*PI/2),cyan);
});
art('lab-lamp','Lab lantern',[993,567,62,78],[1254,717,80,101],(t,a)=>{
 pivot(1295,749,.07*sin(6*a)*Math.exp(-a),()=>{
  cut('M1291.5 748.5Q1298 746.5 1295.5 755.5L1304.5 761.5 1303.5 780.5 1293.5 786 1283.5 781 1283 761.5 1291 756Z');
  gleam(1295,775,36,t);
 });
});
art('terrace-fern','Terrace fern',[838,216,54,57],[817,465,78,89],(t,a)=>{
 contact(850,542,23,6);
 cut('M835.5 520.25Q852.5 510.75 871.75 520L870.25 528 868.25 539Q872.25 548 853.75 549Q833.75 547.25 839 538.5L836 526.75Z');
 pivot(850,522,.015*sin(t*.8)+.08*sin(a*7)*Math.exp(-a),()=>cut('M835.5 519L828.75 521.25Q829.75 509.5 843.25 508Q835.25 500.75 821.25 509Q826.75 493.75 847.75 502.75Q841 489 836.25 481.25Q844.75 478.75 851.25 496.25Q857 477.75 863.25 481L856.25 498Q869 483.5 877 491.5Q865.75 494 861.75 504.25Q876.75 495.75 883.5 508L870.25 505Q884.75 514.25 881.5 524.25L869.75 515.5Q867.25 525.25 848.25 523.5Z'));
});

// Endpoints are post footings in stage coordinates. The player uses these
// same segments, including after a layout edit.
$('layered-stair-rail-right').addEventListener('load',()=>{
 for(const o of objects)if(fences[o.id])o.settled=false;
 paused=false;
});
const fences=stage.terraceSpans={
 'pond-balustrade':{box:[446,428,260,220],paths:[[[464,610],[546,578],[624,546],[680,494]]],lanternEnd:false},
 // Leave space for the free-standing lantern. The stair already supplies
 // the first newel, so only run the beam into that post.
 'study-balustrade':{box:[780,414,374,166],paths:[[[795,522],[818,510],[893,529],[966,548]],[[1022,561],[1054,569],[1137,527]]],sharedStart:true}
};
function terraceRail(id,label){
 const {box,paths,sharedStart,lanternEnd}=fences[id];
 art(id,label,box,box,(t,a)=>{
  const railHeight=38;
  const timber=$('layered-stair-rail-right');
  if(!timber.complete||!timber.naturalWidth)return;
  function post(x,y,small){
   contact(x,y-2,small?8:15,small?3:5);
   g.save();g.translate(x,y);
   // Use the actual stair post, cap and shoe, including their shading.
   if(small){
    g.scale(.92,1.43);g.translate(-96,-66);
    g.clip(new Path2D('M92 39L99 38V59L101 61V64L97 66L91 64V61L92 60Z'));
   }else{
    g.translate(-140,-46);
    g.clip(new Path2D('M132 5L140 2 148 5V17L147 19V34L149 35V43L141 46 131 43V36L132 34Z'));
   }
   g.drawImage(timber,0,0);
   g.restore();
  }
  const capList=[],runs=[];
  let distance=0;
  for(const points of paths){
   for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i],dx=u-x,dy=v-y,length=Math.hypot(dx,dy);
    const count=Math.max(1,Math.round(length/31));
    for(let j=1;j<count;j++)post(x+dx*j/count,y+dy*j/count,true);
    g.save();g.translate(x,y-railHeight);g.transform(1,dy/dx,0,1,0,0);
    // Match the stair rail's shadowed face, rounded edge and lit crown.
    const oak=ramp(0,-5,0,5,'#421e23','#b56b46','#eba56c','#9c5638','#6b3227','#361923');
    g.fillStyle=oak;g.fillRect(-.5,-5,dx+1,10);
    path('#381c24',1.3,0,4.8,dx,4.8);
    path('#ffd39796',.85,0,-2.1,dx,-2.1);
    g.restore();
    runs.push({x,y,dx,dy,length,start:distance});distance+=length;
   }
   // The last pond post sits inside the lantern plinth.
   for(const point of points.slice(sharedStart&&points===paths[0]?1:0,lanternEnd?-1:points.length)){
    // The bend before the stair is too short for a second newel.
    if(lanternEnd&&point[0]===622)post(...point,true);
    else capList.push(point);
   }
   distance+=30;
  }
  for(const [x,y] of capList)post(x,y,false);
  if(a<2.5){
   const head=a*185;
   for(const {x,y,dx,dy,length,start} of runs){
    for(let j=0;j<9;j++){
     const f=(head-start-j*4)/length;
     if(f<0||f>1)continue;
     const px=x+dx*f,py=y+dy*f-railHeight-3;
     halo(px,py,11,'#ffb134',.28*(1-j/9));
     if(j===0)star(px,py,3.4,'#fff6bc');
    }
   }
  }
 });
}
terraceRail('pond-balustrade','Left terrace railing');
art('stair-lamp','Stair lantern',[650,391,60,74],[183,620,82,100],terraceLight);
art('botanical-table','Terrace succulent collection',[1017,424,120,84],[1260,555,165,118],(t,a)=>{
 contact(1341,652,76,15);
 cut('M1265 598.5L1282.5 590.5 1284 581.5 1289 578 1296.5 579.5 1301 576 1310.5 572.5 1318.5 567.5 1332.5 572.5 1338.5 563.5 1344.5 566.5 1354.5 577.5 1359.5 567 1365 565.5 1369.5 575 1381 564 1390.5 563.5 1388.5 576 1400 580 1399.5 585.5 1417.5 590.5 1417.5 603.5 1414 606 1414 640 1407.5 643 1401 642.5 1400.5 623 1398 625 1398 645 1378.5 656 1362.5 651 1362.5 660 1353 666 1343.5 663.5 1343.5 648 1281 638.5 1281 645.5 1267 642.5 1267 607.5 1264.5 606.5Z');
 gleam(1352,584,23,t);if(a<2)star(1352,582,4*sin(a*PI/2),gold);
});
terraceRail('study-balustrade','Study terrace railing');
art('balcony-light','Terrace lantern',[960,480,70,85],[183,620,82,100],terraceLight);
function palm(t,a){
 contact(336,587,22,6);
 cut('M317 561.67Q335 549 352.33 561.33L350 571.33 348.33 581.67Q354 590.33 335.67 590.67Q316.33 590 320 581L319 570Z');
 pivot(335,563,.025*sin(t*.63)+.09*sin(a*5)*Math.exp(-a),()=>cut('M318 561.33L325.33 553 316.33 550.33 306 558Q304.33 541.33 326.67 542.67L313 532.67 325 536.33 320 522.67Q330.67 524 333 539.67Q342.67 522.33 357 529.67L345.33 538.67Q358.33 535.33 362.67 545.33L347 542.33 340 548Q354 544.67 360 559.67L344.67 552.67 350.33 560.33Q338 569.67 318 561.33Z'));
}
art('lounge-palm','Lounge palm',[255,403,55,62],[300,510,70,81],palm);
art('lab-palm','Lab palm',[1012,617,51,58],[300,510,70,81],palm);
art('study-palm','Study palm',[818,374,52,64],[300,510,70,81],palm);
// Outer islands float together with their own water and reflected light.
art('balcony-planter','Terrace • violet flowerpot',[874,471,64,61],[1130,565,70,72],(t,a)=>{
 g.translate(.65*sin(t*.8),0);cut('M1137 614L1148 602.5 1154.5 601.5 1145 592 1149 588.5 1159 593.5 1162 585.5 1158 578 1162.5 572.5 1167 574.5 1166.5 585 1171.5 590.5 1176 586.5 1170.5 575.5 1174.5 572 1179.5 574.5 1178.5 583.5 1184 588.5 1190.5 577 1197.5 574.5 1200 579.5 1190 590 1198.5 588.5 1205.5 595 1194 597 1199.5 601 1205.5 608.5 1197 610.5 1201.5 616.5 1201 634 1190.5 633.5 1190 647 1183.5 656.5 1167 656.5 1153 652.5 1152 645 1189.5 652.5 1191 639.5 1147 629.5 1147 620.5 1157.5 622 1153 609.5 1142 615.5Z');
});
art('core-feed','Lab • cyan coolant riser',[764,523,50,85],[940,650,60,112],(t,a)=>{
 cut('M940.5 718L976 705 980 695 980 668 1000 672 1000 718 997 724 987.5 728 940 746Z M1000.5 672.5L1014.5 669.5 1014.5 818 998 818 998 729 1001 723.5Z');
 halo(974,690,15,'#28eeff',.22+.04*sin(t));
});
function drift(t,a,phase){
 g.translate(0,1.5*sin(t*.49+phase)-4*Math.exp(-2*a)*sin(a*5));
}
function cascade(x,y,w,h,t){
 const fade=ramp(x,y,x,y+h,'#90efffa8','#639cff85','#768dff00');
 g.fillStyle=fade;g.fillRect(x,y,w,h);
 for(let i=0;i<14;i++){
  const f=(i*.618+t*(.42+i%3*.08))%1,u=x+1+(w-2)*(i*7%15)/15;
  g.globalAlpha=.63*(1-f);
  path(cyan,i%2?.85:1.3,u,y+h*f,u,y+h*f+4+i%6);
 }
 g.globalAlpha=1;
}
art('west-isle','Sky • forest falls',[0,72,95,170],[0,80,160,286],(t,a)=>{
 drift(t,a,0);cut('M15 147.5L19 143.5 29 144 31.5 139Q19 137 34.5 123.5Q42 122.5 45 134.5L53 135.5 48 129.5Q50.5 121.5 59.5 125Q55.5 111 73.5 102Q84.5 100.5 96 121L87.5 129 80 129.5 80.5 135.5 92 137.5 106.5 129.5 107.5 122.5Q93 120.5 111 109.5L119.5 117.5 113.5 122 113 131Q125.5 117 141 135.5L129.5 142.5 129.5 150.5 151.5 151 146 170 137.5 182 132 179 122 194.5 116 192.5 105 213.5 90.5 199.5 79.5 195 79 158.5 60.5 159.5 60 193.5 51 192.5 40.5 178.5 33 179.5 27.5 168.5 19.5 164.5Z');
 cascade(60,157,19,197,t);
});
art('sky-city','Sky • ringed citadel',[1188,53,150,110],[1470,20,200,154],(t,a)=>{
 drift(t,a,2);cut('M1522 91.5Q1521 86 1560 79.5L1562.5 70.5 1565.5 63.5 1569.5 77.5 1573 70 1577.5 77.5 1580 55 1583 45.5 1587.5 75.5 1592.5 56.5 1596.5 71.5 1598 44 1603.5 26.5 1609.5 44.5 1610.5 71 1614.5 66 1617.5 75 1620 54 1623 46 1626.5 77.5 1633 64.5 1637 80.5 1640 68 1644 79.5Q1692 89.5 1648.5 97.5L1637.5 119.5 1630 116.5 1626 132.5 1619.5 131.5 1607 149.5 1596.5 139.5 1594 128.5 1587.5 134 1574.5 112.5 1568 117.5 1558.5 102.5 1548.5 100.5 1548.5 127.5 1565 133 1558.5 149.5 1552.5 149.5 1545 160.5 1537 149 1530 149.5 1524 133.5 1539 130 1539 97.5Q1522 95 1522 91.5Z M1481.5 102.5L1493 96 1499.5 101 1491 118.5Z M1497.5 114.5L1512.5 113.5 1504.5 129Z M1573 151L1585 150 1579.5 163.5Z');
 cascade(1539,98,9,30,t);star(1603,35,2+sin(t*1.9),cyan);halo(1603,78,18,'#ffbd57',.19);
});
art('east-isle','Sky • eastern cascade',[1263,158,79,119],[1550,160,120,186],(t,a)=>{
 drift(t,a,4);cut('M1569 200L1587.5 195.5 1587.5 191Q1562.5 189.5 1589.5 174L1600.5 186 1593 191 1592 197 1606 193 1609 188.5 1602 186 1609 179.5 1616.5 186Q1618.5 167.5 1630.5 166.5Q1643 164.5 1654.5 187.5L1646 195 1659 200 1652 219.5 1645.5 227.5 1638.5 225.5 1625.5 242.5 1624 209.5 1613 209 1612.5 248.5 1604.5 237.5 1599 235.5 1593 237 1584.5 218 1578.5 220Z');
 cascade(1613,209,11,125,t);
});
art('sakura-isle','Sky • cherry falls',[1215,567,119,154],[1530,740,140,182],(t,a)=>{
 drift(t,a,1);cut('M1552 808L1566.5 801.5 1568.5 792 1561.5 790.5 1567 782.5 1580 790 1578 803 1591 800 1597.5 792 1588.5 785 1592.5 778 1602.5 776.5 1598.5 771 1613.5 763 1623 765.5 1633 780.5 1628.5 791 1618 794.5 1618.5 805 1638 797.5 1645.5 789 1653.5 797 1648.5 805.5 1664.5 809.5 1658.5 828.5 1652 831 1647.5 849 1639.5 844 1623.5 863.5 1623 823.5 1607.5 823 1606.5 865.5 1599.5 869.5 1592.5 858.5 1589 859.5 1582.5 840.5 1579 849.5 1571.5 841.5 1569 829.5 1563 832Z');
 cascade(1607,823,16,92,t);
});
art('sun-banner','Kitchen • embroidered pennant',[1,206,79,142],[0,280,100,180],(t,a)=>{
 g.translate(48,300);g.rotate(.014*sin(t*.88)+.095*Math.exp(-a*2)*sin(6*a));g.translate(-48,-300);cut('M16 345.5L25.5 339.5 46.5 307.5 44.5 300 49.5 293 52 305 49 308 27.5 340 67 332.5 49 308.5 51 307.5 70 331.5 78.5 329.5 81.5 335 71.5 338.5 71 437.5 49.5 421.5 25.5 443.5 25.5 350 18.5 349.5Z');
});
art('apothecary','Observatory • apothecary shelves',[870,179,93,91],[1095,180,116,114],(t,a)=>{
 cut('M1100 194L1117 193.5 1116.5 188 1128.5 183.5 1130 185 1119.5 189 1120 194.5 1200.5 203.5 1203.5 207 1199.5 210.5 1199.5 247.5 1203.5 251 1189 256 1189 269.5 1186.5 269.5 1186.5 256 1127.5 248.5 1127.5 260.5 1124.5 259.5 1125 247.5 1112.5 245 1112.5 256.5 1107 256 1107 243.5 1102.5 241 1102.5 237.5 1106.5 236.5 1106.5 200 1100.5 198.5Z M1112 200.5L1112.5 236.5 1126.5 238.5 1127 202Z M1137.5 203.5L1137.5 239.5 1187.5 245.5 1187.5 209Z M1111 207L1126 209 1125.5 237.5 1111 236Z M1139 223.5L1142 221.5 1142 217.5 1147.5 216.5 1150 221 1152.5 222 1152.5 240.5 1138.5 239.5Z M1155.5 241L1155.5 226 1159 224 1159 220.5 1165 220.5 1165.5 224 1168 226 1168 243Z M1169.5 243.5L1169.5 231 1172.5 229 1173 225.5 1177.5 225.5 1178 229.5 1180.5 230.5 1180.5 244.5Z');
 star(1150,228,Math.max(0,sin(t*1.3))*1.8,cyan);
});
art('vine-crown','Observatory • trailing golden ivy',[891,120,99,129],[1140,100,120,156],(t,a)=>{
 g.translate(1.3*sin(t*.8),0);cut('M1144.5 185L1155.5 180.5 1163.5 174 1157.5 179 1155.5 163 1163 156 1172.5 155 1176 148 1165.5 141.5 1155 145.5 1160 137 1172.5 134.5 1176 128.5 1160.5 126.5 1169 119.5 1177.5 124 1182.5 132.5 1192 128.5 1187 117.5 1200.5 121 1206 114 1208.5 121 1200 130 1215 123.5 1220.5 130 1210 131 1218 138 1210.5 142 1218.5 150.5 1229.5 147.5 1237.5 157.5 1230 157 1231 168 1224 163.5 1227.5 175.5 1219 175.5 1227.5 188 1215 201.5 1218.5 210.5 1212 221 1214.5 236 1208 251 1211 222 1202 212 1204 198 1196.5 193 1192 201.5 1185.5 199.5 1185.5 185.5 1176.5 185 1173.5 200.5 1161.5 200.5 1161 188 1168 185 1173.5 170 1163 178.5 1152.5 187Z');
});
art('gallery-print','Study • butterfly print',[863,328,38,35],[1074,395,54,59],(t,a)=>{
 cut('M1078 410L1119 397.5 1123.5 399 1123.5 437 1082 450.5 1078 449.5Z');
});
art('hanging-pot','Study • hanging garden',[1004,271,39,39],[1230,340,46,47],(t,a)=>{
 g.translate(1.1*sin(t*.69),0);cut('M1236 346L1249 349.5 1269.5 351.5 1268 371 1264 367.5 1260.5 381 1249.5 383 1242 380 1240 375.5 1237.5 380 1236.5 370.5 1240 363Z');
});
art('desk-keyboard-left','Study • second keyboard',[925,362,36,13],[1157,455,57,20],(t,a)=>{
 cut('M1160 470L1194.5 457.5 1210 462.5 1175.5 474.5Z');
});
art('portrait','Study • portrait on easel',[1199,392,51,85],[1507,473,64,106],(t,a)=>{
 cut('M1518.5 490L1550.5 477.5 1559 520.5 1564.5 523 1563.5 527 1558.5 528.5 1559.5 544 1555.5 543 1555 530.5 1534 538 1533 562 1529 562.5 1529.5 538.5 1522 537.5 1521.5 560 1518.5 559.5 1518.5 537 1512.5 535.5 1513 529 1523.5 526Z');
});
art('supply-box','Study • keepsake crates',[1220,408,50,57],[1538,503,67,74],(t,a)=>{
 cut('M1543 541.5L1561 535.5 1561.5 518.5 1569.5 514 1571.5 507.5 1575.5 506 1578.5 514 1585.5 517.5 1585.5 534 1598.5 536.5 1599 561 1571 573 1559.5 569 1559.5 556.5 1543 552Z');
});
art('footstool','Terrace • wooden stool',[1138,460,46,44],[1410,590,54,52],(t,a)=>{
 contact(1437,633,27,8);cut('M1415.5 604L1438.5 594 1459.5 600 1459.5 629 1447 633.5 1447 619 1439.5 623 1439.5 638 1430 640 1429.5 617 1420 614.5 1420 632.5 1415 631Z');
});
art('lounge-books','Lounge • stacked novels',[619,425,52,43],[778,510,67,55],(t,a)=>{
 contact(806,551,28,6);cut('M786.5 524.5L807 519 826.5 524 826 532 829 534 827.5 539 830 541 829.5 549 809 555.5 784.5 549.5 785 542.5 787 541 786 537 787.5 532.5 785.5 529.5Z');
});
art('lab-shelf','Lab • instrument shelf',[890,556,112,74],[1105,678,167,110],(t,a)=>{
 cut('M1141.5 758L1149 756.5 1157.5 759 1157 760.5 1171 764 1173 760 1183.5 762 1185.5 766 1200 770 1200.5 766.5 1215.5 769.5 1216 773.5 1228 776 1230.5 773 1240.5 776 1240.5 779 1249.5 780 1257 785 1240.5 787.5 1143.5 763.5Z M1159 767.5L1162 768.5 1161 780 1159 780Z');
});
art('lab-vials','Lab • sample bottles',[890,556,112,74],[1105,678,167,110],(t,a)=>{
 cut('M1157.5 759L1158 746 1162.5 743 1162.5 737.5 1167.5 736 1170 741 1167.5 745.5 1167 751 1173.5 748.5 1180.5 752 1178 757 1179.5 762 1173 763.5Z M1214 772.5L1214.5 768.5 1217.5 765 1224.5 767 1223 774.5Z M1229.5 773L1231 766.5 1235 764 1242.5 768 1244.5 776.5Z M1249 780.5L1250.5 774.5 1255 775 1256 780.5Z');
 halo(1165,751,8,'#ffb348',.17+.08*sin(t));
});
// Front terrace postbox. All motion is local to the editable sprite.
sprite('mailbox','Front terrace • mailbox',[739,638,86,107],(t,a)=>{
 const outline='#321b2a';
 function paint(d,fill,edge=outline,w=1.35){
  const shape=new Path2D(d);g.fillStyle=fill;g.fill(shape);
  if(edge){g.lineWidth=w;g.strokeStyle=edge;g.stroke(shape)}
 }
 const ease=x=>.5-.5*cos(PI*Math.max(0,Math.min(1,x)));
 const opened=ease(a/.33)-ease((a-1.7)/.53);
 contact(43,96,25,7);
 paint('M28 91L43 86 57 90V95L42 101 28 97Z','#734039');
 paint('M28 91L43 86 57 90 42 96Z','#dc9353');
 paint('M36 59L49 56V92L42 95 36 93Z',ramp(36,0,49,0,'#80422d','#e09855','#99502e','#563037'));
 path('#542836',1,42,63,42,94);path('#ffd489',.9,38,69,38,90);
 for(const y of [67,87]){
  paint('M35 '+y+'l7 2 8 -3v3l-8 3 -7 -2Z','#bf8040',outline,.85);
  oval(39,y+2.5,.75,.75,gold);
 }
 paint('M21 59L46 51 64 55V60L42 68 21 64Z','#77372d');
 paint('M21 59L45 51 64 55 42 63Z','#f1a85d');
 // Rounded enamel roof, raised seams and brass door hardware.
 paint('M23 58V44Q23 36 32 34L50 29Q63 27 63 43V55L42 63Z',ramp(0,29,0,63,'#ffd194','#df5841','#a72f39','#632639'));
 path('#ffad6a',1.5,33,36,51,31,55,31);path('#58202c',1,44,59,61,53);
 paint('M23 59V44C23 30 42 33 42 47V63Z',ramp(23,37,38,63,'#f49854','#a13136','#782332'));
 paint('M25 57V44C25 34 40 36 40 47V60Z','#9b3440','#f2a359',1);
 paint('M27 43L38 45V48L27 46Z','#381e31','#ffbc67',.85);
 paint('M27 50L38 52V58L27 56Z','#ffdf9b',outline,.85);
 path('#9d4837',.85,27,50,32.5,55,38,52);
 pivot(53,49,-1.12*opened,()=>{
  path('#4e2330',4,53,49,53,24);path('#ffcd6d',2,53,49,53,24);
  paint('M53 24L66 20 64 25 67 29 53 33Z','#ed5038');
  path('#ffb668',1,54,25,64,22);
 });
 oval(53,49,3,3,'#d3873d',outline);oval(52.5,48.5,1.5,1.5,gold);
 if(opened>0){
  const lift=ease((a-.15)/.6)-ease((a-1.35)/.55);
  g.save();g.translate(32-11*lift,44-27*lift);g.rotate(.16-.33*lift);
  g.scale(opened,opened);
  paint('M-11 -7H11V7H-11Z','#fff1c2','#693436');
  path('#be7447',1,-10,6,0,-2,10,6);
  paint('M-11 -7L0 2 11 -7Z','#fff8d7','#c2885b',1);
  oval(0,1,2.3,2.3,'#c43938');g.restore();
  for(let i=0;i<4;i++)star(23+17*cos(i*2+t),21+14*sin(i*2+t),2.2*lift,gold);
 }
 const shine=Math.max(0,sin(t*.92))**12;
 star(35,38,2*shine,'#fffac5');
});
sprite('table-light','',[0,0,300,216],(t,a)=>{
 // Draw a small revolving constellation above the table on activation.
 if(a<3.6){
  const f=a/3.6,open=Math.min(1,a/.48,(3.6-a)/.8);
  g.save();g.globalAlpha=open;
  let prev;
  for(let j=0;j<9;j++){
   const phase=j*.79+f*3.2,r=38+open*(42+10*sin(j*7));
   const x=164+r*cos(phase),y=43+(.32*r)*sin(phase)-7*cos(phase);
   if(prev)path('#92e5ffcb',1.7,...prev,x,y);
   halo(x,y,10,'#6beaff',.7);star(x,y,j%3?3.5:5,j%3?cyan:gold);prev=[x,y];
  }
  g.restore();
 }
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
// Keep the pool and the spillway in the pond's local artwork coordinates.
const pool=$('layered-koi-pond'),cleanPool=document.createElement('canvas');
cleanPool.width=330;cleanPool.height=120;
let pondSource;
function preparePool(){
 const c=cleanPool.getContext('2d');c.drawImage(pool,0,0);
 // Interpolate across the painted fish, retaining the pads at either bank.
 const im=c.getImageData(0,0,330,120),data=im.data;
 for(let y=46;y<89;y++){
  const l=102,r=y<64?152:y<85?199:151;
  for(let x=l+1;x<r;x++){
   const i=4*(330*y+x);
   const noise=2*sin(x*12+y*24)+2*sin(y*2+x*.3);
   const edge=Math.min(1,(x-l)/6,(r-x)/6,(y-45)/5,(89-y)/4);
   const tone=(y-46)/43,base=[19+tone*8,59+tone*41,86+tone*33];
   for(let j=0;j<3;j++)data[i+j]+=(base[j]+noise-data[i+j])*edge;
  }
 }
 c.putImageData(im,0,0);pondSource=pool.src;
}
const koiShapes=[
 new Path2D('M112 64L117 67Q121 62 128 60L134 57 141 61 144 57 145 61 140 65 136 67 137 72 132 69 125 71 120 70 118 74 112 76 114 70Z'),
 new Path2D('M162 71L166 74 175 71 174 68 178 69 181 72 192 77 196 74 195 79 196 84 190 80 184 81 181 84 179 81 174 81 172 85 169 80 164 78Z')
];
function swim(t,i){
 const phase=t*(.21+i*.032)+i*2.15,rx=[53,43,36][i],ry=[15,11,10][i];
 const x=151+rx*cos(phase),y=69+ry*sin(phase)+2*sin(2*phase+i);
 const dx=-rx*sin(phase),dy=ry*cos(phase)+4*cos(2*phase+i);
 const k=i%2;
 g.save();g.translate(x,y);g.scale(1,.68);
 g.rotate(Math.atan2(dy/.68,dx)+(k?PI-.17:.26));
 const scale=[.85,.88,.64][i];g.scale(scale,scale*1.16);
 g.translate(k?-178:-128,k?-77:-66);
 // Progressively bend the tail while leaving the face steady.
 const start=k?161:111;
 for(let j=0;j<9;j++){
  const bend=(k?j:8-j)/8;
  g.save();g.translate(0,3*bend*bend*sin(t*4+i+j*.28));
  g.beginPath();g.rect(start+j*4,50,4.35,40);g.clip();g.clip(koiShapes[k]);
  g.drawImage(pool,0,0);g.restore();
 }
 g.restore();
}
sprite('water','',[0,0,330,340],(t,a)=>{
 if(!pool.complete||!pool.naturalWidth)return;
 if(pondSource!==pool.src)preparePool();
 g.drawImage(cleanPool,100,44,103,46,100,44,103,46);
 g.save();g.clip(new Path2D('M81 59Q112 42 152 41L153 59Q178 67 197 55L218 57 207 79 195 87 205 97Q148 105 94 78Z'));
 for(let i=0;i<3;i++)swim(t,i);
 for(let j=0;j<32;j++){
  const x=80+(j*37)%152+4*sin(t+j),y=48+j*13%48;
  path('rgba(171,255,255,'+(.18+.15*sin(j+t*2))+')',1,x,y,x+6,y-.6);
 }
 if(a<2)oval(161,74,45*a,18*a,null,'rgba(255,255,255,'+(1-a/2)+')',1.4);
 g.restore();
 // Reuse staggered strips of the original cascade beyond the short painted edge.
 const bottom=g.canvas.height/2;
 for(let y=217;y<bottom;y+=77){
  g.drawImage(pool,185,177,40,49,185,y,40,78);
 }
 g.fillStyle=ramp(0,85,0,340,'#6adfff00','#53b8f877','#418de5cc','#76beffcd');
 g.fill(new Path2D('M166 85L202 85Q223 98 224 118L225 '+bottom+'H185V119Q184 102 166 85Z'));
 function waterPoint(u,f){
  const turn=Math.min(1,f/.34),drop=Math.max(0,(f-.34)/.66);
  return [166+u*39+19*(2*turn-turn*turn)+sin(7*f+u*18+t*2)*.8,86+31*turn*turn+(bottom-105)*drop*(.46+.54*drop)];
 }
 const duration=Math.sqrt((bottom-105)/235);
 for(let i=0;i<70*duration;i++){
  const u=(i*.618)%1,f=(i*.297+t*(.36+.065*sin(i))/duration)%1;
  g.globalAlpha=Math.min(1,f*6)*(.38+.34*sin(i*8+t*2));
  path(i%4?'#d4faff':'#86daff',.6+i%3*.44,...waterPoint(u,f),...waterPoint(u,f+.018/duration),...waterPoint(u,f+.038/duration));
 }
 g.globalAlpha=1;
 for(let i=0;i<22;i++){
  const f=(t*.62+i*.44)%1;
  oval(176+i*1.69+f*4,99+f*5+sin(i*4),.5+f*1.3,.85,'rgba(236,255,255,'+(.75*sin(PI*f))+')');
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
const staticDecor=new Set(['lab-lining','lab-ducts','lab-cubby','gallery-print','desk-keyboard-left','portrait','supply-box','footstool','lounge-books','lab-shelf']);
function frame(ms){
 requestAnimationFrame(frame);
 if(ms-last<(objects.some(o=>time-o.at<2.6)?16:40))return;
 const editing=stage.classList.contains('layout-editing');
 const freeze=editing||reduce.matches||!motion.checked;
 const raw=stage.dataset.foundation==='raw'&&!$('layered-house').hidden;
 if(!freeze)time+=Math.min(.12,(ms-last)/1000);
 last=ms;
 for(const o of objects){
  const {id,c,w,h,parent}=o;
  const hidden=!raw||(parent?parent.hidden||(freeze&&id!=='water'):!o.enabled.checked)||
   (gardenParts.has(id)&&$('layered-greenhouse').hidden);
  const wasHidden=c.hidden;
  if(hidden!==wasHidden)c.hidden=hidden;
  if(hidden||(paused&&freeze&&!wasHidden))continue;
  // Reuse settled rail pixels. Only the clicked object needs fast frames.
  const age=time-o.at;
  if(ready&&!wasHidden&&!paused&&!freeze){
   if((fences[id]||staticDecor.has(id))&&age>2.5&&o.settled)continue;
   if(age>2.6&&ms-o.painted<39)continue;
  }
  o.settled=ready&&age>2.5;o.painted=ms;
  g=o.ctx;g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,c.height/2);g.save();
  g.lineJoin='round';g.lineCap='round';o.draw(time,time-o.at);g.restore();
 }
 paused=freeze;
}
stage.addEventListener('click',e=>{
 if(stage.classList.contains('layout-editing')||e.target.closest('button,details,input,select'))return;
 const matches=objects.filter(o=>{
  if(o.c.hidden)return false;
  const r=o.c.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return false;
  if(o.parent)return o.id!=='water'||e.clientY<r.top+r.height*460/o.c.height;
  const angle=-parseFloat(o.c.style.transform.match(/-?[\d.]+/)?.[0]||0)*PI/180;
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const u=(x*cos(angle)-y*sin(angle))/o.c.offsetWidth+.5,v=(x*sin(angle)+y*cos(angle))/o.c.offsetHeight+.5;
  if(o.id==='star-projector'&&u>.2&&u<.85&&v>.09&&v<.51)return true;
  if(o.id==='study-books'&&u>.07&&u<.8&&v>.26&&v<.91)return true;
  return u>=0&&u<=1&&v>=0&&v<=1&&o.ctx.getImageData(Math.floor(u*o.c.width)-6,Math.floor(v*o.c.height)-6,13,13).data.some((a,i)=>i%4===3&&a>20);
 }).sort((a,b)=>Number(b.c.style.zIndex)-Number(a.c.style.zIndex));
 if(matches.length){const hit=matches[0];
 if(hit.id==='mailbox')stage.dispatchEvent(new Event('open-mailbox'));
 if(!motion.checked||reduce.matches)return;
 hit.at=time;hit.settled=false;toggleShelf(hit.id,time)}
});
requestAnimationFrame(frame);
})();

(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),button=$('layout-edit-toggle'),panel=$('layout-editor'),selector=$('layout-object'),lock=$('layout-lock'),message=$('layout-message');
const W=1344,H=756,KEY='personalrealm.raw-furniture.layout.v1',defaults={...stage.realmDefaults,...($('layered-kitchen')?{kitchen:[27,0,523,424]}:{}),"sofa":[315,326,361,139],"rug":[312,426,356,121],"coffee-table":[425,405,158,114],"workstation":[861,333,273,111],"desk-monitors":[909,316,175,65],"desk-chair":[959,378,66,88],"potted-plant":[1257,371,67,76],"blossom-tree":[20,320,211,196],"koi-pond":[60,514,270,188],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]},ids=Object.keys(defaults),fields=['x','y','w','h'].map(k=>$('layout-'+k));
const clone=o=>JSON.parse(JSON.stringify(o)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const angleField=$('layout-angle'),normalize=a=>Number.isFinite(a)?((Math.round(a)+180)%360+360)%360-180:0;
const zeroAngles=()=>Object.fromEntries(ids.map(id=>[id,0]));
// Back-to-front. The architecture anchors are fixed relative to each other,
// but editable objects can cross them (e.g. behind the house).
const baseOrder=['dome','rocket','house','greenhouse',...($('layered-kitchen')?['kitchen']:[]),'rug','rails','player-fx','sofa','workstation','coffee-table','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','terrace-fence',...Object.keys(stage.realmDefaults||{}),'stair-rail-left','stair-rail-right'];
const behind={"player-fx":["lab-lining","lab-ducts","lab-cubby"],"study-balustrade":["balcony-planter"],"server-rack":["core-feed"],"dome":["west-isle","east-isle","sky-city","sakura-isle"],"blossom-tree":["sun-banner"],"terrace-fence":["apothecary","vine-crown"],"workstation":["gallery-print","hanging-pot"],"potted-plant":["supply-box","portrait"],"desk-chair":["desk-keyboard-left"],"lab-displays":["lab-shelf","lab-vials"]};
const inserted=new Set(Object.values(behind).flat());
const defaultOrder=baseOrder.filter(id=>!inserted.has(id)).flatMap(id=>[...(behind[id]||[]),id]);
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
savedKitchen=saved.kitchenSprites||null;layerOrder=normalizeOrder(saved.layerOrder);for(const id of ids){const v=clean(saved.objects?.[id]);
const former={'study-books':[895,267,97,65],'desk-mug':[1054,356,34,53],'garden-lamps':[1043,125,137,100],'tomato-bed':[971,177,134,98],'herb-bed':[1084,190,117,96],'orrery':[627,0,252,232],'brass-scope':[562,199,142,150],'potted-plant':[1145,362,55,62],'desk-keys':[937,367,70,21],'lab-core':[780,535,140,148]};
if(former[id]&&v?.every((n,i)=>n===former[id][i])&&!saved.rotations?.[id]&&!saved.realmArt)continue;
const prior64={"brass-scope":[566,199,142,150],"star-projector":[660,232,152,120],"star-dial":[640,293,195,80],"stair-lamp":[639,400,71,87],"observatory-library":[534,168,69,143],"server-rack":[709,563,88,109],"terrace-fern":[622,419,61,63]};
if((saved.realmArt||0)<65&&prior64[id]&&v?.every((n,i)=>n===prior64[id][i])&&!saved.rotations?.[id])continue;
const prior65={"tea-table":[160,452,134,91],"observatory-library":[530,160,69,143],"desk-keys":[963,366,67,21],"lab-displays":[890,551,112,74],"brass-scope":[565,196,128,154]};
if((saved.realmArt||0)<66&&prior65[id]&&v?.every((n,i)=>n===prior65[id][i])&&!saved.rotations?.[id])continue;
const prior66={"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"desk-chair":[969,400,49,67],"desk-monitors":[919,332,150,56],"workstation":[857,341,284,121],"blossom-tree":[42,335,190,176],"koi-pond":[55,520,255,178],"potted-plant":[1210,391,64,72],"desk-keys":[977,370,64,19],"desk-mug":[1066,349,34,53],"study-books":[907,267,97,65],"desk-lamp":[1090,289,78,92],"pond-lamp":[42,457,69,84],"stair-lamp":[658,410,71,87],"terrace-fern":[617,416,61,63],"tea-table":[147,451,148,92]};
if((saved.realmArt||0)<67&&prior66[id]&&v?.every((n,i)=>n===prior66[id][i])&&!saved.rotations?.[id])continue;
const prior67={"sofa":[302,328,350,139],"coffee-table":[413,403,158,114],"desk-mug":[1053,340,34,53],"desk-keys":[989,363,61,18],"lounge-palm":[240,413,61,67],"terrace-fern":[612,399,61,63],"stair-lamp":[655,399,71,87],"botanical-table":[1023,433,129,90],"balcony-light":[963,445,70,85],"study-palm":[829,374,58,70]};
if((saved.realmArt||0)<68&&prior67[id]&&v?.every((n,i)=>n===prior67[id][i])&&!saved.rotations?.[id])continue;
const prior68={"lounge-palm":[230,387,59,65],"terrace-fern":[621,404,54,57],"desk-mug":[1048,328,34,53]};
if((saved.realmArt||0)<69&&prior68[id]&&v?.every((n,i)=>n===prior68[id][i])&&!saved.rotations?.[id])continue;
if((saved.realmArt||0)<77&&id==='potted-plant'&&v?.every((n,i)=>n===[1213,377,71,80][i])&&!saved.rotations?.[id])continue;
const prior79={'terrace-fern':[675,382,54,57],'stair-lamp':[644,418,71,87],'crystal-cabinet':[1123,358,75,115]};
if((saved.realmArt||0)<79&&prior79[id]&&v?.every((n,i)=>n===prior79[id][i])&&!saved.rotations?.[id])continue;
const prior78={"sky-city":[1182,1,161,124],"east-isle":[1251,127,91,141],"sakura-isle":[1219,591,119,154],"vine-crown":[904,98,99,129],"desk-keyboard-left":[930,378,43,15],"gallery-print":[866,332,38,42],"portrait":[1194,371,51,85],"supply-box":[1214,387,50,57],"lounge-books":[632,428,52,43],"footstool":[1138,454,46,44]};
if((saved.realmArt||0)<78&&prior78[id]&&v?.every((n,i)=>n===prior78[id][i])&&!saved.rotations?.[id])continue;
const prior74={"terrace-fern":[641,393,54,57],"botanical-table":[1025,437,129,90],"study-palm":[822,377,58,70],"lounge-palm":[251,410,59,65],"lab-palm":[1003,620,54,61]};
if((saved.realmArt||0)<75&&prior74[id]&&v?.every((n,i)=>n===prior74[id][i])&&!saved.rotations?.[id])continue;
const prior73={'pond-balustrade':[306,428,360,210],'stair-lamp':[662,407,71,87],'balcony-light':[960,481,70,85]};
if((saved.realmArt||0)<74&&prior73[id]&&v?.every((n,i)=>n===prior73[id][i])&&!saved.rotations?.[id]){
 if(id==='stair-lamp')layerOrder=resetLayer(layerOrder,id,defaultOrder);
 continue;
}
// Trim the old pond-side selection area without moving the retained span.
if(id==='pond-balustrade'&&v&&(saved.realmArt||0)<76){
 const angle=normalize(saved.rotations?.[id]);rotations[id]=angle;
 const [x,y,w,h]=v,trim=w*140/400,a=angle*Math.PI/180;
 boxes[id]=clean([x+trim*(1+Math.cos(a))/2,y+trim*Math.sin(a)/2,w-trim,h]);
 continue;
}
const prior71={'study-balustrade':[786,414,315,161],'balcony-light':[960,464,70,85]};
if((saved.realmArt||0)<72&&prior71[id]&&v?.every((n,i)=>n===prior71[id][i])&&!saved.rotations?.[id])continue;
const prior69={"study-books":[900,260,97,65]};
if((saved.realmArt||0)<70&&prior69[id]&&v?.every((n,i)=>n===prior69[id][i])&&!saved.rotations?.[id])continue;
const prior63={'study-books':[895,267,97,65],'desk-mug':[1054,356,34,53],'desk-keys':[960,370,70,21],'brass-scope':[580,191,124,149]};
if(saved.realmArt===63&&prior63[id]&&v?.every((n,i)=>n===prior63[id][i])&&!saved.rotations?.[id])continue;
rotations[id]=normalize(saved.rotations?.[id]);if(v){if(id==='workstation'&&saved.deskAsset!=='desk-v25'){const dh=Math.round(v[2]*406/953);boxes[id]=clean([v[0],v[1]+v[3]-dh,v[2],dh])}else if(id==='blossom-tree'&&saved.treeAsset!=='tree-v30'){if(v.every((n,i)=>n===[55,390,175,147][i]))boxes[id]=[...defaults[id]];else{const nh=Math.round(v[2]*241/260);boxes[id]=clean([v[0],v[1]+v[3]-nh,v[2],nh])}}else boxes[id]=v}}const b=defaults.workstation,q=boxes.workstation,sx=q[2]/b[2],sy=q[3]/b[3];for(const id of ['desk-monitors','desk-chair'])if(!clean(saved.objects?.[id])){const a=defaults[id];boxes[id]=clean([q[0]+(a[0]-b[0])*sx,q[1]+(a[1]-b[1])*sy,a[2]*sx,a[3]*sy])}}}catch(e){storageOK=false}
for(const id of ids){const im=$('layered-'+id);im.dataset.layoutId=id;im.draggable=false}
stage.tabIndex=-1;
const outline=document.createElement('div');outline.id='layout-selection';outline.hidden=true;outline.setAttribute('aria-hidden','true');
const handle=document.createElement('span');handle.id='layout-resize';const rotateHandle=document.createElement('span');rotateHandle.id='layout-rotate';outline.append(handle,rotateHandle);stage.append(outline);
function packet(){return {version:1,realmArt:79,kitchenMotion:50,foundation:'raw',canvas:[W,H],deskAsset:'desk-v25',treeAsset:'tree-v30',objects:sceneOnly(boxes),rotations:sceneOnly(rotations),kitchenSprites:kitchenPacket(),layerOrder:[...layerOrder]}}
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

// Mailbox dialog, shipped with the layered scene.
(()=>{
 const stage=document.getElementById('layered-stage');
 if(!stage||!document.documentElement.classList.contains('layered-home'))return;
 const host=document.createElement('div');document.body.append(host);
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 *{box-sizing:border-box}
 dialog{width:min(790px,95vw);max-width:95vw;max-height:94dvh;padding:0;border:2px solid #ffca82;border-radius:24px;background:#282440;color:#fff1d1;font:15px/1.4 system-ui,sans-serif;box-shadow:0 20px 90px #0e082fa6;overflow:auto;color-scheme:light}
 dialog::backdrop{background:#110e29a8;backdrop-filter:blur(5px)}
 header,footer,nav,.brand,.tools{display:flex;align-items:center;gap:10px}
 header{padding:16px 20px;border-bottom:1px solid #ffffff1a;justify-content:space-between}
 h1,h2,p{margin:0}h1{font: bold 25px Georgia,serif}
 button{border:none;font:inherit;font-weight:650;color:inherit;cursor:pointer;background:#ffffff10;border-radius:12px;padding:10px 14px}
 button:hover{filter:brightness(1.1);background-color:#ffffff23}
 button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #54bbcb;outline-offset:1px}
 #write{background:#ffca85;color:#40263a}#close{font:24px/1 system-ui;padding:7px 12px}
 .layout{display:grid;grid-template-columns:230px minmax(0,1fr);padding:18px;gap:16px}
 aside{min-width:0}nav{gap:3px;margin-bottom:12px}nav button{flex:1;font-size:14px;padding:8px}
 nav [aria-pressed=true]{background:#514669;color:#ffe09e}
 #list{display:grid;gap:8px;max-height:354px;overflow:auto;padding:3px}
 #list button{display:flex;text-align:left;min-width:0;align-items:center;gap:11px;padding:13px 9px;border:1px solid transparent}
 #list [aria-current=true]{border-color:#d7a05f;background:#483650}
 #list span,#list b,#list small{min-width:0;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 small{color:#d9c7d8;font-size:12px;font-weight:500;margin-top:4px}
 #list i{font:25px Georgia;color:#ffcf91}#list p{font-size:14px;color:#d9c7d8;padding:8px}
 article{position:relative;min-height:370px;display:flex;flex-direction:column;background:linear-gradient(120deg,#fff8dc,#f9e6ba);color:#472d38;padding:26px 30px 18px;border-radius:13px;box-shadow:inset 0 0 0 5px #fff3d4,inset 0 0 0 6px #cf975876,0 6px 0 #17142e}
 article h2{font: bold 24px/1.2 Georgia;margin:8px 65px 18px 0}
 .stamp{position:absolute;top:24px;right:22px;transform:rotate(8deg);background:#473460;border:3px dotted #fff1cd;box-shadow:0 0 0 1px #bd9155;padding:4px}
 .eyebrow{font-size:11px;letter-spacing:1.7px;text-transform:uppercase;font-weight:800;color:#995333}
 .lines{font:18px/30px Georgia,serif;background:repeating-linear-gradient(transparent 0 29px,#86694133 29px 30px);white-space:pre-wrap;overflow-wrap:anywhere}
 footer{margin-top:auto;padding-top:20px;justify-content:space-between;font-size:12px;color:#815541}
 footer button{background:#e3c39066;color:#603843}footer button:hover{background:#e3c390}
 input,textarea{border:0;background:transparent;color:inherit;width:100%;padding:0;display:block}
 input{font:18px Georgia;border-bottom:1px solid #c8aa80;padding:6px 0;margin:0 0 12px}
 input[name=title]{font-weight:bold;font-size:22px}
 textarea{resize:vertical;min-height:180px}
 [hidden]{display:none!important}
 @media(max-width:650px){
 .layout{grid-template-columns:1fr;padding:12px;gap:10px}#list{display:flex;max-height:90px}#list button{flex:0 0 175px;padding:7px}nav{margin:0}header{padding:10px}h1{font-size:20px}.brand svg{display:none}article{padding:18px;min-height:310px}.lines{font-size:16px}.tools{gap:5px}#write{font-size:13px}
 }
 @media(prefers-reduced-motion:no-preference){dialog[open]{animation:appear .25s ease-out}@keyframes appear{from{opacity:0;transform:translateY(12px) scale(.97)}}}
 </style>
 <dialog aria-labelledby="title">
 <header><div class="brand"><svg width="34" height="30" viewBox="0 0 34 30" fill="#ffda91" stroke="#543045" stroke-width="1.5"><path d="M2 9L17 1 32 9V27H2Z"/><path fill="#fff4cd" d="M6 4H28V21H6Z"/><path d="M2 9L17 20 32 9V27H2Z"/><circle cx="17" cy="19" r="4" fill="#d85340"/></svg><h1 id="title">Mailbox</h1></div><div class="tools"><button id="write">✎ Write a letter</button><button id="close" aria-label="Close mailbox">×</button></div></header>
 <div class="layout"><aside><nav aria-label="Folders"><button id="inbox">Inbox</button><button id="drafts">Drafts</button></nav><div id="list"></div></aside>
 <article><div id="read"><div class="stamp"><svg width="42" height="46" viewBox="0 0 42 46"><circle cx="21" cy="22" r="11" fill="#f4ae7e"/><path fill="#e58778" d="M10 21Q21 23 31 17Q28 10 18 12Z"/><ellipse cx="21" cy="22" rx="20" ry="4" fill="none" stroke="#fff1ab" stroke-width="2" transform="rotate(-25 21 22)"/><path fill="#fffbc5" d="M7 3l1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM35 33l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></svg></div><div class="eyebrow">From the observatory</div><h2>Welcome aboard</h2><p class="lines">Dear explorer,

The kettle’s on, the koi are awake, and the telescope is yours for the evening.

When you have a minute, try tipping the books on the shelf. A little magic puts them back in order.

Until next time,
The Observatory Keeper</p></div>
 <div id="compose" hidden><div class="eyebrow">Unsent letter</div><input name="to" aria-label="Recipient" placeholder="To…" maxlength="120"><input name="title" aria-label="Subject" placeholder="Subject" maxlength="100"><textarea class="lines" aria-label="Letter" placeholder="Dear…" maxlength="12000"></textarea></div>
 <footer><span id="status" role="status"></span><button id="save" hidden>Save draft</button></footer>
 </article></div></dialog>`;
 const $=s=>root.querySelector(s),dialog=$('dialog'),list=$('#list'),status=$('#status');
 const key='personalrealm.mail.drafts.v1',fields=Array.from(root.querySelectorAll('input,textarea'));
 let drafts=[],active=null,folder='inbox';
 try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(data))drafts=data.filter(d=>d&&typeof d.title==='string')}catch{}
 function renderList(){
  $('#inbox').setAttribute('aria-pressed',String(folder==='inbox'));
  $('#drafts').setAttribute('aria-pressed',String(folder==='drafts'));
  list.replaceChildren();
  const letters=folder==='inbox'?[{title:'Welcome aboard',to:'Observatory Keeper'}]:drafts;
  for(const d of letters){
   const b=document.createElement('button');
   b.innerHTML='<i aria-hidden="true">✉</i><span><b></b><small></small></span>';
   b.querySelector('b').textContent=d.title||'Untitled letter';
   b.querySelector('small').textContent=folder==='inbox'?d.to:'To '+(d.to||'…');
   b.setAttribute('aria-current',String(folder==='inbox'||active===d));
   b.onclick=()=>show(folder==='inbox'?null:d);list.append(b);
  }
  if(!letters.length){const p=document.createElement('p');p.textContent='No saved drafts yet.';list.append(p)}
 }
 function show(d){
  active=d;folder=d?'drafts':'inbox';
  $('#read').hidden=!!d;$('#compose').hidden=$('#save').hidden=!d;
  if(d)fields.forEach((f,i)=>f.value=[d.to,d.title,d.body][i]||'');
  status.textContent=d?'Drafts stay in this browser. Sending is not available yet.':'✦   Observatory Post';
  renderList();
 }
 function save(){
  if(!active)return;
  [active.to,active.title,active.body]=fields.map(f=>f.value);
  const empty=!fields.some(f=>f.value.trim());
  if(empty)drafts=drafts.filter(d=>d!==active);
  else if(!drafts.includes(active))drafts.unshift(active);
  try{localStorage.setItem(key,JSON.stringify(drafts));status.textContent=empty?'Empty draft · Unsent':'Saved in this browser · Unsent'}
  catch{status.textContent='Storage unavailable. This draft is only in memory.'}
  renderList();
 }
 function write(){show({to:'',title:'',body:''});fields[0].focus()}
 $('#compose').addEventListener('input',save);$('#save').onclick=save;
 $('#write').onclick=write;$('#inbox').onclick=()=>show(null);
 $('#drafts').onclick=()=>drafts.length?show(drafts[0]):write();
 $('#close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){
  const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 }});
 stage.addEventListener('open-mailbox',()=>{show(null);dialog.showModal()});
})();
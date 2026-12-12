/* Structural candidates. No image-generation polish in this phase.
   Patches and artwork are loaded as an atomic region; failed assets leave source intact. */
(function(root){
"use strict";
const repairs="parallel-assets/repairs/", assets="../assets/objects/";
const regions=[
 {id:"desk",label:"Workstation desk and chair",patches:[["back",assets+"workstation/clean-backing.png",[1080,375,360,200]]],images:[["desk",assets+"workstation/desk.png",360,200],["chair",assets+"desk-chair/swivel.png",128,168]],replaced:["workstation","workstation-left-cabinet","workstation-right-cabinet","desk-chair"],tier:"upper"},
 {id:"greenhouse",label:"Four interior plant bays",patches:[["bed",repairs+"greenhouse-bed.png",[1220,220,400,115]]],images:[["plant",assets+"authored-v1/potted-plant.svg",33,43]],replaced:[],tier:"upper"},
 {id:"lab",label:"Reactor interior and four screen faces",patches:[["reactor",repairs+"lab-reactor.png",[1025,695,80,75]],["screens",repairs+"lab-screens.png",[1105,680,165,100]]],images:[],replaced:[],tier:"lower"},
 {id:"pond",label:"Two independent koi",patches:[["water",repairs+"pond-fish.png",[300,680,190,65]]],images:[["fish",assets+"structural-v1/koi.svg",44,22]],replaced:[],tier:"water"}
];
const byId=Object.fromEntries(regions.map(r=>[r.id,r]));
const deskProfile=[[1108,540],[1154,552],[1190,534],[1240,520],[1270,520],[1318,534],[1362,556],[1416,556]];
const chairProfile=[[1230,546],[1262,556],[1294,546]];
const beds=[[1264,226,52,59],[1324,221,50,70],[1414,243,48,57],[1471,249,42,59]];
function contact(line,x){if(x<=line[0][0])return line[0][1];for(let i=1;i<line.length;i++){const [a,b]=line[i-1],[c,d]=line[i];if(x<=c)return b+(d-b)*(x-a)/(c-a);}return line[line.length-1][1];}
function loadImage(url,w,h){return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>i.naturalWidth===w&&i.naturalHeight===h?resolve(i):reject(Error("Unexpected dimensions: "+url));i.onerror=()=>reject(Error("Unavailable: "+url));i.src=url;});}
function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
async function load(id){const r=byId[id];if(!r)throw Error("Unknown region: "+id);
 const [patches,images]=await Promise.all([Promise.all(r.patches.map(async([key,url,rect])=>({key,rect,im:await loadImage(url,rect[2],rect[3])}))),Promise.all(r.images.map(async([key,url,w,h])=>[key,await loadImage(url,w,h)]))]);
 return {id,patches,images:Object.fromEntries(images),scratch:Object.fromEntries(patches.map(p=>[p.key,canvas(p.rect[2],p.rect[3])]))};
}
function drawBacking(c,s){for(const p of s.patches)c.drawImage(p.im,p.rect[0],p.rect[1]);}
function masked(c,s,key,paint){const p=s.patches.find(p=>p.key===key),q=s.scratch[key].getContext("2d"),[x,y,w,h]=p.rect;q.clearRect(0,0,w,h);q.globalCompositeOperation="source-over";q.imageSmoothingEnabled=false;paint(q);q.globalCompositeOperation="destination-in";q.drawImage(p.im,0,0);q.globalCompositeOperation="source-over";c.drawImage(q.canvas,x,y);}
function drawDesk(c,s){c.drawImage(s.images.desk,1080,375);}
function drawChair(c,s){c.drawImage(s.images.chair,0,0,32,42,1220,452,80,104);}
function fishPose(i,ms){const a=ms/3600*Math.PI*2+i*Math.PI;return {x:350+90*i+Math.round(13*Math.sin(a)),y:705+15*i+Math.round(4*Math.cos(a)),flip:Math.cos(a)<0};}
function draw(c,s,ms=0){c.save();c.imageSmoothingEnabled=false;
 if(s.id==="desk"){drawDesk(c,s);drawChair(c,s);}
 if(s.id==="greenhouse"){masked(c,s,"bed",q=>{for(const [i,[x,y,w,h]] of beds.entries()){const sway=Math.round(2*Math.sin(ms/1300+i));q.drawImage(s.images.plant,x-1220+sway,y-220,w,h);}});}
 if(s.id==="lab"){
  masked(c,s,"reactor",q=>{const pulse=.65+.22*Math.sin(ms/650);q.fillStyle="rgba(44,183,195,"+pulse+")";q.fillRect(26,7,28,57);q.fillStyle="#8ce9da";for(let i=0;i<4;i++)q.fillRect(30+i*6,13+(i%2)*5,2,38);q.fillStyle="#e5fff0";q.fillRect(36,16,3,32);});
  masked(c,s,"screens",q=>{const rects=[[9,8,35,36],[69,40,35,37],[119,49,39,43],[7,65,24,28]];for(const [i,[x,y,w,h]] of rects.entries()){q.fillStyle="#163c50";q.fillRect(x,y,w,h);for(let j=0;j<5;j++){const t=3+Math.round(6*(.5+.5*Math.sin(ms/800+j+i)));q.fillStyle=j%2?"#69b9ab":"#3e91a6";q.fillRect(x+4+j*5,y+h-8-t,3,t);}q.fillStyle="#9cdbce";q.fillRect(x+4,y+5,w-9,1);}});
 }
 if(s.id==="pond"){for(let i=0;i<2;i++){const f=fishPose(i,ms);c.save();c.translate(f.x,f.y);if(f.flip)c.scale(-1,1);c.drawImage(s.images.fish,-22,-11);c.restore();}}
 c.restore();
}
function redrawForeground(c,s,x,y,left,top,size){if(s.id!=="desk")return;c.save();c.beginPath();c.rect(left,top,size,size);c.clip();if(contact(deskProfile,x)>y)drawDesk(c,s);if(contact(chairProfile,x)>y)drawChair(c,s);c.restore();}
root.StructuralRegions=Object.freeze({regions,load,drawBacking,draw,redrawForeground,contact,deskProfile,chairProfile,fishPose});
})(globalThis);

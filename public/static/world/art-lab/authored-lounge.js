/* Authored lounge: opt-in combined preview. No source furniture pixels in models. */
(function(root){
"use strict";
const replaced=new Set(["sofa","coffee-table","search-globe","table-mug-left","table-mug-right","sofa-side-books"]);
const groups=[
 {id:"sofa",parts:[["sofa",[382,402,448,176]]],profile:[[386,524],[426,560],[460,572],[494,558],[540,512],[600,494],[666,510],[708,526],[778,548],[822,514]]},
 {id:"coffee-table",parts:[["coffee-table",[544,520,196,98]],["search-globe",[602,466,72,90]],["mug",[564,516,36,30]],["mug",[678,516,26,30]]],profile:[[548,582],[560,596],[600,616],[680,614],[718,600],[736,582]]},
 {id:"books",parts:[["book-stack",[782,522,50,34]]],profile:[[782,548],[816,556],[832,544]]}
];
function contact(profile,x){
 if(x<=profile[0][0])return profile[0][1];
 for(let i=1;i<profile.length;i++){const [a,b]=profile[i-1],[c,d]=profile[i];if(x<=c)return b+(d-b)*(x-a)/(c-a);}
 return profile[profile.length-1][1];
}
function foreground(group,x,y){return contact(group.profile,x)>y;}
function image(url,w,h){return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>i.naturalWidth===w&&i.naturalHeight===h?resolve(i):reject(Error("Unexpected size: "+url));i.onerror=()=>reject(Error("Cannot load "+url));i.src=url;});}
const sizes={"sofa":[224,88],"coffee-table":[98,49],"search-globe":[36,45],"mug":[18,15],"book-stack":[25,17]};
const animated={"sofa":"cushions","search-globe":"sphere","book-stack":"upper-book"};
async function prepareModel(id,base){
 const [w,h]=sizes[id],url=base+id+".svg",full=await image(url,w,h);
 if(!animated[id])return {full,w,h};
 const response=await fetch(url);if(!response.ok)throw Error("Model SVG unavailable: "+id);
 const xml=new DOMParser().parseFromString(await response.text(),"image/svg+xml");
 const children=Array.from(xml.documentElement.children);
 if(xml.documentElement.localName!=="svg"||!children.some(n=>n.id===animated[id]))throw Error("Missing named animated group: "+id);
 const parts=await Promise.all(children.map(async(n)=>{
  const clone=xml.documentElement.cloneNode(false);clone.appendChild(n.cloneNode(true));
  const blob=new Blob([new XMLSerializer().serializeToString(clone)],{type:"image/svg+xml"});
  const u=URL.createObjectURL(blob);try{return {id:n.id,im:await image(u,w,h)};}finally{URL.revokeObjectURL(u);}
 }));
 return {full,w,h,parts};
}
async function load(base,patchURL){
 const [back,...entries]=await Promise.all([image(patchURL,580,310),...Object.keys(sizes).map(async id=>[id,await prepareModel(id,base)])]);
 const models=Object.fromEntries(entries);return {back,models};
}
function pose(id,part,ms){
 if(part!==animated[id]||!ms)return 0;
 const duration=id==="sofa"?6800:id==="search-globe"?4600:9200;
 const phase=(ms%duration)/duration;
 return id==="search-globe"?Math.round(2*Math.sin(phase*Math.PI*2)):phase<.22?Math.round(2*Math.sin(Math.PI*phase/.22)):0;
}
function model(c,state,id,rect,ms){
 const m=state.models[id],[x,y,w,h]=rect;
 if(!m.parts||!ms){c.drawImage(m.full,x,y,w,h);return;}
 for(const p of m.parts){const v=pose(id,p.id,ms);c.drawImage(p.im,x+(id==="search-globe"?v:0),y+(id==="search-globe"?0:v),w,h);}
}
function drawGroup(c,state,group,ms){for(const [id,rect] of group.parts)model(c,state,id,rect,ms);}
function draw(c,state,ms){for(const group of groups)drawGroup(c,state,group,ms);}
function redrawForeground(c,state,x,y,left,top,size,ms){
 c.save();c.beginPath();c.rect(left,top,size,size);c.clip();
 for(const group of groups)if(foreground(group,x,y))drawGroup(c,state,group,ms);
 c.restore();
}
root.AuthoredLounge=Object.freeze({load,draw,redrawForeground,contact,foreground,groups,replaced,pose});
})(globalThis);

// Offline only. Drive the original native continuous chair model using its
// exact prepared 279x384 upholstery asset, not a new chair illustration.
import {newDeskModel} from '../src/player/models/desk-chair.js';
import {DESK_ATLAS as a,deskCell} from '../labs/world/desk-atlas.js';
const stage=document.createElement('div');document.body.append(stage);
const chair=new Image();chair.src='desk-chair.png';await chair.decode();
if(chair.naturalWidth!==279||chair.naturalHeight!==384)throw Error('Unexpected chair source');
Object.assign(chair.style,{position:'absolute',left:'0px',top:'0px',width:'80px',height:'92px',zIndex:'230'});stage.append(chair);
const model=newDeskModel(chair,{stage,getRider:()=>null}),front=document.getElementById('desk-chair-foreground');
const sheets={};for(const k of ['rear','front']){const c=document.createElement('canvas');c.width=a.columns*a.width;c.height=a.rows*a.height;sheets[k]=c;}
const normal=document.createElement('canvas'),split=document.createElement('canvas');
for(const c of [normal,split]){c.width=a.sourceWidth;c.height=a.sourceHeight;}
const ng=normal.getContext('2d',{willReadFrequently:true}),sg=split.getContext('2d',{willReadFrequently:true});
function compare(A,B){
 const x=A.data,y=B.data;let sum=0,over10=0,alpha=0,peak=0;
 for(let i=0;i<x.length;i+=4){
  let hi=Math.abs(x[i+3]-y[i+3]);alpha=Math.max(alpha,hi);
  for(let j=0;j<3;j++){let v=Math.abs(x[i+j]*x[i+3]/255-y[i+j]*y[i+3]/255);sum+=v;hi=Math.max(hi,v);}
  peak=Math.max(peak,hi);if(hi>10)over10++;
 }
 return {mean:sum/(a.sourceWidth*a.sourceHeight*3),over10:over10/(a.sourceWidth*a.sourceHeight),alpha,peak};
}
const proof=[],poses=[];let last=null;
for(let i=0;i<a.count;i++){
 const angle=i/a.count*2*Math.PI,[x,y,w,h]=deskCell(angle);
 model.draw(angle,false);ng.clearRect(0,0,w,h);ng.drawImage(model.canvas,0,0,w,h);
 const reference=ng.getImageData(0,0,w,h);
 model.draw(angle,true);sg.clearRect(0,0,w,h);sg.drawImage(model.canvas,0,0,w,h);sg.drawImage(front,0,0,w,h);
 const composite=sg.getImageData(0,0,w,h);
 sheets.rear.getContext('2d').drawImage(model.canvas,x,y,w,h);
 sheets.front.getContext('2d').drawImage(front,x,y,w,h);
 proof.push({i,split:compare(reference,composite),adjacent:last?compare(last,composite):null});
 if(i===0||i===24||i===48||i===72){poses.push({i,reference:normal.toDataURL().split(',')[1],split:split.toDataURL().split(',')[1]});}
 last=composite;
}
model.draw(0,true);sg.clearRect(0,0,a.sourceWidth,a.sourceHeight);sg.drawImage(model.canvas,0,0,a.sourceWidth,a.sourceHeight);sg.drawImage(front,0,0,a.sourceWidth,a.sourceHeight);
proof[0].adjacent=compare(last,sg.getImageData(0,0,a.sourceWidth,a.sourceHeight));
window.deskBake={proof,poses,sheets:Object.fromEntries(Object.entries(sheets).map(([k,c])=>[k,c.toDataURL().split(',')[1]]))};

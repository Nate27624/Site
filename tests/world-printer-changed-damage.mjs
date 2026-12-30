import assert from "node:assert/strict";
import {printerAuthoredDamage,migratedEffectBounds} from "../labs/world/painter-slots.js";
import {registerWorkshopPrinter} from "../src/rooms/workshop/workshop-printer-view.js";
const map={printer:true,painterBands:{},boxes:{printer:[974.984375,577,81,105]},printerDamage:[[981.1541863207547,603.0878378378378,45.735849056603776,39.3445945945946],[987.2673938679245,637.8513513513514,34.27358490566038,13.804054054054054],[1015.5409787735849,656.2972972972973,9.056603773584905,8.837837837837839]]};
const support=printerAuthoredDamage(map);
assert.deepEqual(support.slice(2),map.printerDamage.slice(1));
assert.deepEqual(migratedEffectBounds(map).slice(-3),map.printerDamage);
assert.deepEqual(migratedEffectBounds(map,{changedPrinter:true}).slice(-4),support);
const unit=.5148690476190476,sx=1.9548660084626235,sy=1.9548387096774194,left=8.507999999999981,top=192.8795;
const project=([x,y,w,h])=>[Math.floor((left+x*unit)*sx),Math.floor((top+y*unit)*sy),Math.ceil(w*unit*sx)+2,Math.ceil(h*unit*sy)+2];
const avatar=[943,1021,63,69],near=(a,b)=>a[0]-3<=b[0]+b[2]&&a[0]+a[2]+3>=b[0]&&a[1]-3<=b[1]+b[3]&&a[1]+a[3]+3>=b[1];
assert(near(avatar,project(map.printerDamage[0])));
assert(support.every(r=>!near(avatar,project(r))));
const [wx,wy,ww,wh]=map.boxes.printer;
const sourceSupport=support.map(([x,y,w,h])=>[340+(x-wx)*106/ww,69+(y-wy)*148/wh,340+(x+w-wx)*106/ww,69+(y+h-wy)*148/wh]);
const contained=(box)=>sourceSupport.some(r=>r[0]<=box[0]+1e-8&&r[1]<=box[1]+1e-8&&r[2]>=box[2]-1e-8&&r[3]>=box[3]-1e-8);
const models=[[23,10,34],[26,9,42],[18,15,28],[24,10,37],[25,11,39],[25,13,41]];
let checks=0,frames=0;
const verify=(box,label)=>{
 assert(contained(box),JSON.stringify({box,label,sourceSupport}));
 checks++;
};
// Native absolute SVG coordinates: control-point hull encloses all Q curves
// and segment endpoints (including H/V). Reject unknown geometry commands.
function pathPoints(d){
 const tokens=d.match(/[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)/g);let i=0,x=0,y=0,command=null,p=[];
 while(i<tokens.length){
  if(/^[A-Za-z]$/.test(tokens[i]))command=tokens[i++];
  if(command==="Z"){command=null;continue;}
  if(command==="M"||command==="L"){x=+tokens[i++];y=+tokens[i++];p.push([x,y]);if(command==="M")command="L";}
  else if(command==="Q"){p.push([+tokens[i++],+tokens[i++]]);x=+tokens[i++];y=+tokens[i++];p.push([x,y]);}
  else if(command==="H"){x=+tokens[i++];p.push([x,y]);}
  else if(command==="V"){y=+tokens[i++];p.push([x,y]);}
  else throw Error("Unsupported printer path "+command);
 }
 assert(p.length&&p.flat().every(Number.isFinite),d);return p;
}
let now=10000000;const realNow=Date.now;Date.now=()=>now;
globalThis.Path2D=class {constructor(d){this.d=d;}};
globalThis.window={addEventListener(){}};
globalThis.document={createElement:()=>({hidden:true,style:{}}),body:{append(){}}};
try{
 for(let index=0;index<models.length;index++){
  const [height,width,minutes]=models[index],steps=Math.floor(height*1.4),start=10000000;
  let saved=JSON.stringify({index,start}),matrix=[1,0,0,1,0,0],stack=[],effect;
  const control={dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},removeAttribute(){},addEventListener(){}};
  globalThis.localStorage={getItem:()=>saved,setItem:(k,v)=>{saved=v;}};
  const point=([x,y])=>[matrix[0]*x+matrix[2]*y+matrix[4],matrix[1]*x+matrix[3]*y+matrix[5]];
  const bounds=(points,pad,label)=>{const q=points.map(point),xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);verify([Math.min(...xs)-pad,Math.min(...ys)-pad,Math.max(...xs)+pad,Math.max(...ys)+pad],label);};
  let reflections=0,rails=0,lamps=0,tracks=0;
  const g={lineWidth:1,save(){stack.push(matrix.slice());},restore(){matrix=stack.pop();},translate(x,y){matrix=matrix.slice();matrix[4]+=matrix[0]*x+matrix[2]*y;matrix[5]+=matrix[1]*x+matrix[3]*y;},
   rotate(a){const [m,n,o,p,u,v]=matrix,c=Math.cos(a),s=Math.sin(a);matrix=[m*c+o*s,n*c+p*s,-m*s+o*c,-n*s+p*c,u,v];},
   fill(p){bounds(pathPoints(p.d),3,"model path fill");},stroke(p){bounds(pathPoints(p.d),3+this.lineWidth/2,"model path stroke");},clip(){},beginPath(){},rect(){}};
  const reduce={matches:false};
  registerWorkshopPrinter({labPart(...a){effect=a.at(-1).effect;},getContext:()=>g,lookup:()=>control,motion:{checked:true},reduce,requestRepaint(){},
   path(color,width,...xy){
    if(color==="#a5b9fa20"){assert.deepEqual(xy,[353,111,353,146,404,154]);assert.equal(width,1.2);reflections++;return;}
    if(color==="#242e54"){rails++;assert.equal(width,2.9);}
    if(xy[0]===361&&xy[1]===160.2)tracks++;
    const points=[];for(let i=0;i<xy.length;i+=2)points.push(xy.slice(i,i+2));
    // Existing track/indicator's authored supports already carry larger
    // margins; require their actual stroke support, not a new 3px margin.
    bounds(points,xy[0]===361&&xy[1]===160.2?width/2:3+width/2,"native path "+color);
   },
   oval(x,y,rx,ry,fill,stroke=null,l=1){
    const [cx,cy]=point([x,y]),ex=Math.hypot(matrix[0]*rx,matrix[2]*ry),ey=Math.hypot(matrix[1]*rx,matrix[3]*ry),pad=(x===399&&y===187?0:3)+(stroke?l/2:0);
    if(x===399&&y===187)lamps++;
    verify([cx-ex-pad,cy-ey-pad,cx+ex+pad,cy+ey+pad],"native oval "+fill);
   },
   halo(x,y,r){bounds([[x-r,y-r],[x+r,y+r]],3,"head halo");},ramp(){return "#000";}
  });
  for(let layer=1;layer<=steps;layer++){
   now=start+Math.ceil(minutes*60_000*(layer===steps?1:(layer+.1)/steps));
   for(const ang of [-Math.PI/2,Math.PI/2,0]){
    const t=ang/((2*Math.PI)*.62);
    effect(t,1,()=>{});frames++;
    assert.equal(String(control.dataset.printLayer),String(layer));
    assert.equal(control.dataset.printState,layer===steps?"complete":"printing");
    assert.equal(stack.length,0);assert.deepEqual(matrix,[1,0,0,1,0,0]);
   }
   // Conservative mathematical all-angle rail/glow support even in the
   // final layer, whose actual live painter has already completed.
   const y=Math.max(124,146-layer/steps*height-1.6),lo=379-width*.58,hi=379+width*.58;
   verify([356-1.45-3,y-3.7-(hi-356)*.13-1.45-3,401+1.45+3,y-3.7-(lo-356)*.13+5.85+1.45+3],"all head angles rail");
   verify([lo-5.2-3,y-5.75-3,hi+5.2+3,y+5.2+3],"all head angles glow");
  }
  // Reduced motion and a late wall-clock resume both use the same complete
  // printer; capture mutates neither stored job nor control status.
  reduce.matches=true;now+=60000;effect(999,1,()=>{});frames++;
  const before=JSON.stringify({saved,dataset:control.dataset,attrs:control.attrs});
  now+=10_000_000;effect(0,1,()=>{},{capture:true});frames++;
  assert.equal(JSON.stringify({saved,dataset:control.dataset,attrs:control.attrs}),before);
  assert.equal(reflections,steps*3+2);assert.equal(rails,reflections);assert.equal(tracks,reflections);assert.equal(lamps,reflections);
 }
}finally{Date.now=realNow;}
console.log("Exact immutable workshop painter authored-support coverage:",{frames,checks,compactSupports:support.map(project)});

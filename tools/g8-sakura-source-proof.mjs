import {registerSky} from "/native/src/rooms/exterior/exterior.js";
import {pickRoomVisual} from "/native/src/engine/scene/room-hit-testing.js";
import {paintSakuraFlow,sakuraWorldTile,sakuraDrift} from "/patch/src/rooms/exterior/sakura-isle-motion.js";
import {makeSakuraMap,extendNativeSakuraAssembly} from "/patch/labs/world/native-sakura-isle-room.js";
import {reverseCoffeeTableMap,COFFEE_COMPOSED_RECEIPT} from "/patch/labs/world/native-coffee-table-composed-source.js";
import {makeStarBeamMap} from "/patch/labs/world/native-star-beam-room.js";
import {makeVaultDishMap} from "/patch/labs/world/native-vault-dish-map.js";
import {makeStarProjectorMap} from "/patch/labs/world/native-star-projector-room.js";
const need=(v,m)=>{if(!v)throw Error(m);};
const image=async p=>createImageBitmap(await (await fetch(p)).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
const atlas=await image("/concept.webp"),body=await image("/patch/labs/world/art/optional-sakura-isle/sakura-body-source.png"),water=await image("/patch/labs/world/art/optional-sakura-isle/sakura-water-source.png");
const canvas=document.createElement("canvas");canvas.id="layered-sakura-isle";canvas.width=119;canvas.height=154;canvas.style.cssText="position:absolute;left:1215px;top:567px;width:119px;height:154px;z-index:40";document.body.append(canvas);
const g=canvas.getContext("2d");let current=g,callback=null,motionFactory=null;
function path(color,width,...p){current.beginPath();for(let i=0;i<p.length;i+=2)current.lineTo(p[i],p[i+1]);current.strokeStyle=color;current.lineWidth=width;current.stroke();}
function cut(d){current.save();current.clip(new Path2D(d));current.drawImage(atlas,0,0);current.restore();}
registerSky({registerArt:(id,label,box,src,draw,options)=>{if(id==="sakura-isle"){need(JSON.stringify(box)==="[1215,567,119,154]"&&JSON.stringify(src)==="[1530,740,140,182]","exact original island registration");callback=draw;motionFactory=options.retainedMotion;}},getContext:()=>current,setContext:ctx=>current=ctx,cyan:"#a5fbff",cut,halo:()=>{},path,star:()=>{}});
function original(t,a){current=g;g.resetTransform();g.clearRect(0,0,119,154);g.scale(119/140,154/182);g.translate(-1530,-740);g.lineJoin=g.lineCap="round";callback(t,a);}
original(0,100);const motion=motionFactory({density:1,width:119,height:154}),parts=motion.parts();need(parts?.length===2&&parts[0].id==="body"&&parts[1].id==="cascade","exact native retained source parts");
function compare(one,two){
 const a=one.getContext("2d").getImageData(0,0,one.width,one.height).data,b=two.getContext("2d").getImageData(0,0,two.width,two.height).data;need(a.length===b.length,"source size");let sum=0,max=0,errs=[];
 for(let i=0;i<a.length;i+=4){if(!a[i+3]&&!b[i+3])continue;for(let k=0;k<4;k++){const d=k===3?Math.abs(a[i+k]-b[i+k]):Math.abs(Math.round(a[i+k]*a[i+3]/255)-Math.round(b[i+k]*b[i+3]/255));sum+=d;max=Math.max(max,d);errs.push(d);}}
 errs.sort((a,b)=>a-b);return {max,mean:sum/errs.length,p95:errs[Math.floor(.95*(errs.length-1))],pixels:errs.length/4};
}
const bc=new OffscreenCanvas(242,228),bg=bc.getContext("2d");bg.drawImage(body,0,0);const bproof=compare(parts[0].source,bc);
const flow=new OffscreenCanvas(20,87),fg=flow.getContext("2d",{willReadFrequently:true}),rendered=new OffscreenCanvas(119,154),rg=rendered.getContext("2d"),rows=[];
for(const t of [0,.137,1.3,4.8,13,53])for(const a of [0,.1,.4,1.3,2.6,100]){
 original(t,a);const p=motion.frame(t,a);parts[1].update(p);paintSakuraFlow(fg,water,t);const fproof=compare(parts[1].source,flow);
 need(Math.abs(p.drift-sakuraDrift(t,a))<1e-10,"original source drift");
 let quadError=0;for(const [j,key] of [[0,"sakura-body"],[1,"sakura-flow"]]){
  const q=parts[j].quad(p),[x,y,w,h]=sakuraWorldTile(key,p.drift),expected=[(x-1215)/119,(y-567)/154,(x+w-1215)/119,(y-567)/154,(x-1215)/119,(y+h-567)/154,(x+w-1215)/119,(y+h-567)/154,(x-1215)/119,(y+h-567)/154,(x+w-1215)/119,(y-567)/154];
  // Original returned triangle corner order is verified via bounding edges.
  const aX=q.filter((_,i)=>!(i%2)),aY=q.filter((_,i)=>i%2),bX=expected.filter((_,i)=>!(i%2)),bY=expected.filter((_,i)=>i%2);
  quadError=Math.max(quadError,...[[Math.min(...aX),Math.min(...bX)],[Math.max(...aX),Math.max(...bX)],[Math.min(...aY),Math.min(...bY)],[Math.max(...aY),Math.max(...bY)]].map(([a,b])=>Math.abs(a-b)));
 }
 rg.resetTransform();rg.clearRect(0,0,119,154);for(const [key,im] of [["sakura-body",body],["sakura-flow",flow]]){const [x,y,w,h]=sakuraWorldTile(key,p.drift);rg.drawImage(im,x-1215,y-567,w,h);}
 rows.push({t,a,flow:fproof,quadError,direct:compare(canvas,rendered)});
}
const chosen=await (await fetch("/_ab/patch/test/study-workshop-variant/world.json")).json(),map=makeSakuraMap(makeStarProjectorMap(makeVaultDishMap(makeStarBeamMap(reverseCoffeeTableMap(chosen,COFFEE_COMPOSED_RECEIPT)))));
const fake={fixture:{id:"fake-star-projector",slotKeys:["effect:sky-city","plate:base-consolidated-0"],excludedSlotKeys:[],effects:["sky-city"],routes:["city"]},effects:{"sky-city":{}},routes:{},owners:{},capabilities:[],maxCommands:1};
const asm=extendNativeSakuraAssembly(fake,map,[body,water]),owner=asm.owners["sakura-isle"].create({slotKeys:{"sakura-isle":["effect:sakura-isle"]}});
let hits=0,mismatches=[];
function compareHit(ctx){const s=owner.snapshot(ctx).state;original(s.pose.t,s.pose.age);const obj={id:"sakura-isle",c:canvas,ctx:g,density:1};const pts=[[1279,627],[1215,567],[1334,721]];for(let y=564;y<=724;y+=2)for(let x=1212;x<=1337;x+=2)pts.push([x,y]);for(const point of pts){const a=!!pickRoomVisual([obj],{clientX:point[0],clientY:point[1]},()=>false),b=owner.hit("sakura-isle",{point})==="sakura-isle";hits++;if(a!==b)mismatches.push({point,a,b,pose:s.pose});}}
const c0={revision:1,visible:true,t:0,reduced:false};owner.initialize({clock:c0});compareHit({clock:c0,paintMs:0});const c1={revision:2,visible:true,t:.1,reduced:false};need(owner.activate("sakura-isle","sakura-isle",{point:[1279,627]},{clock:c1}),"native trusted source point");owner.advance({clock:c1});compareHit({clock:c1,paintMs:100});const c2={revision:3,visible:true,t:.45,reduced:false};owner.advance({clock:c2});compareHit({clock:c2,paintMs:450});owner.dispose();
window.__sakuraSource={body:bproof,rows,hits,mismatches,pass:bproof.mean<=1&&bproof.p95<=2&&rows.every(r=>r.flow.mean<=1&&r.flow.p95<=2&&r.quadError<1e-6&&r.direct.mean<=4&&r.direct.p95<=16)&&mismatches.length===0};

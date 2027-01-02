import {registerSky} from "/native/src/rooms/exterior/exterior.js";
import {pickRoomVisual} from "/native/src/engine/scene/room-hit-testing.js";
import {OUTER_IDS,OUTER_SPECS,paintOuterFlow,outerWorldTile,outerDrift} from "/patch/src/rooms/exterior/west-isle-motion.js";
import {makeOuterMap,extendNativeOuterAssembly} from "/patch/labs/world/native-original-west-isle.js";
import {reverseCoffeeTableMap,COFFEE_COMPOSED_RECEIPT} from "/patch/labs/world/native-coffee-table-composed-source.js";
import {makeStarBeamMap} from "/patch/labs/world/native-star-beam-room.js";
import {makeVaultDishMap} from "/patch/labs/world/native-vault-dish-map.js";
import {makeStarProjectorMap} from "/patch/labs/world/native-star-projector-room.js";
import {withCabinetDrawerMap} from "/patch/labs/world/native-cabinet-drawers.js";
import {withIvyMap} from "/patch/labs/world/native-workshop-ivy.js";
import {makeRuntimeGearMap} from "/patch/labs/world/native-original-lab-gear.js";
import {makeStarDialMap} from "/patch/labs/world/native-star-dial-room.js";
import {makeSakuraMap} from "/patch/labs/world/native-sakura-isle-room.js";
const need=(v,m)=>{if(!v)throw Error(m)},image=async p=>createImageBitmap(await (await fetch(p)).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
const atlas=await image("/concept.webp"),sources=await Promise.all(OUTER_IDS.flatMap(id=>["body","water"].map(k=>image("/patch/labs/world/art/optional-west-isle/"+id+"-"+k+"-source.png"))));
const chosen=await (await fetch("/_ab/patch/test/study-workshop-variant/world.json")).json(),rawGear=await (await fetch("/_ab/patch/test/gear-variant/world.json")).json(),m=makeStarBeamMap(reverseCoffeeTableMap(chosen,COFFEE_COMPOSED_RECEIPT)),map=makeOuterMap(makeSakuraMap(makeStarDialMap(makeRuntimeGearMap(withIvyMap(withCabinetDrawerMap(makeStarProjectorMap(makeVaultDishMap(m)))),rawGear))));
const fake={fixture:{id:"fake-sakura-isle",slotKeys:["plate:base-0","effect:sky-city"],excludedSlotKeys:[],effects:["sky-city"],routes:["city"]},effects:{"sky-city":{}},routes:{},owners:{},capabilities:[],maxCommands:1};const asm=extendNativeOuterAssembly(fake,map,sources);
const result={islands:[],pass:false};
function compare(one,two){
 const a=one.getContext("2d").getImageData(0,0,one.width,one.height).data,b=two.getContext("2d").getImageData(0,0,two.width,two.height).data;need(a.length===b.length,"source size");let errs=[];
 for(let i=0;i<a.length;i+=4){if(!a[i+3]&&!b[i+3])continue;for(let k=0;k<4;k++)errs.push(k===3?Math.abs(a[i+k]-b[i+k]):Math.abs(Math.round(a[i+k]*a[i+3]/255)-Math.round(b[i+k]*b[i+3]/255)));}
 errs.sort((a,b)=>a-b);return {max:errs[errs.length-1],mean:errs.reduce((a,b)=>a+b,0)/errs.length,p95:errs[Math.floor(.95*(errs.length-1))],pixels:errs.length/4};
}
for(const [i,id] of OUTER_IDS.entries()){
 const spec=OUTER_SPECS[id],[x,y,w,h]=spec.box,[X,Y,W,H]=spec.art,body=sources[i*2],water=sources[i*2+1];
 const canvas=document.createElement("canvas");canvas.id="layered-"+id;canvas.width=w;canvas.height=h;canvas.style.cssText="position:absolute;left:"+x+"px;top:"+y+"px;width:"+(id==="east-isle"?78.984375:w)+"px;height:"+h+"px;z-index:"+(i+1)*10;document.body.append(canvas);
 const g=canvas.getContext("2d");let current=g,callback=null,motionFactory=null;
 function path(color,width,...p){current.beginPath();for(let i=0;i<p.length;i+=2)current.lineTo(p[i],p[i+1]);current.strokeStyle=color;current.lineWidth=width;current.stroke();}
 function cut(d){current.save();current.clip(new Path2D(d));current.drawImage(atlas,0,0);current.restore();}
 registerSky({registerArt:(tag,label,box,src,draw,options)=>{if(tag===id){need(JSON.stringify(box)===JSON.stringify(spec.box)&&JSON.stringify(src)===JSON.stringify(spec.art),"exact original island registration");callback=draw;motionFactory=options.retainedMotion;}},getContext:()=>current,setContext:ctx=>current=ctx,cyan:"#a5fbff",cut,halo:()=>{},path,star:()=>{}});
 function original(t,a){current=g;g.resetTransform();g.clearRect(0,0,w,h);g.scale(w/W,h/H);g.translate(-X,-Y);g.lineJoin=g.lineCap="round";callback(t,a);}
 original(0,100);const motion=motionFactory({density:1,width:w,height:h}),parts=motion.parts();need(parts?.length===2&&parts[0].id==="body"&&parts[1].id==="cascade","exact native retained source parts");
 const bc=new OffscreenCanvas(body.width,body.height),bg=bc.getContext("2d");bg.drawImage(body,0,0);const bproof=compare(parts[0].source,bc),flow=new OffscreenCanvas(spec.flowGrid[2],spec.flowGrid[3]),fg=flow.getContext("2d",{willReadFrequently:true}),rendered=new OffscreenCanvas(w,h),rg=rendered.getContext("2d"),rows=[];
 for(const t of [0,.137,1.3,4.8,13,53])for(const age of [0,.1,.4,1.3,2.6,100]){
  original(t,age);const p=motion.frame(t,age);parts[1].update(p);paintOuterFlow(fg,spec,water,t);const fproof=compare(parts[1].source,flow);need(Math.abs(p.drift-outerDrift(spec,t,age))<1e-10,"original drift");let quadError=0;
  for(const [j,role] of [[0,"body"],[1,"flow"]]){const q=parts[j].quad(p),[xx,yy,ww,hh]=outerWorldTile(spec,role,p.drift),expected=[(xx-x)/w,(yy-y)/h,(xx+ww-x)/w,(yy-y)/h,(xx-x)/w,(yy+hh-y)/h,(xx+ww-x)/w,(yy+hh-y)/h],ax=q.filter((_,j)=>!(j%2)),ay=q.filter((_,j)=>j%2),bx=expected.filter((_,j)=>!(j%2)),by=expected.filter((_,j)=>j%2);quadError=Math.max(quadError,...[[Math.min(...ax),Math.min(...bx)],[Math.max(...ax),Math.max(...bx)],[Math.min(...ay),Math.min(...by)],[Math.max(...ay),Math.max(...by)]].map(([a,b])=>Math.abs(a-b)));}
  rg.resetTransform();rg.clearRect(0,0,w,h);for(const [role,im] of [["body",body],["flow",flow]]){const [xx,yy,ww,hh]=outerWorldTile(spec,role,p.drift);rg.drawImage(im,xx-x,yy-y,ww,hh);}rows.push({t,age,flow:fproof,quadError,direct:compare(canvas,rendered)});
 }
 const owner=asm.owners[id].create({slotKeys:{[id]:["effect:"+id]}});let hits=0,mismatches=[];
 function compareHit(ctx){const s=owner.snapshot(ctx).state;original(s.pose.t,s.pose.age);const obj={id,c:canvas,ctx:g,density:1};const pts=[];for(let yy=y-3;yy<=y+h+3;yy+=2)for(let xx=x-3;xx<=x+w+3;xx+=2)pts.push([xx,yy]);for(const point of pts){const a=!!pickRoomVisual([obj],{clientX:point[0],clientY:point[1]},()=>false),b=owner.hit(id,{point})===id;hits++;if(a!==b)mismatches.push({point,a,b,pose:s.pose});}}
 const c0={revision:1,visible:true,t:0,reduced:false};owner.initialize({clock:c0});compareHit({clock:c0,paintMs:0});const c1={revision:2,visible:true,t:.1,reduced:false};const pt=id==="west-isle"?[52,140]:[1302.992088607595,206];need(owner.activate(id,id,{point:pt},{clock:c1}),"original trusted source point");owner.advance({clock:c1});compareHit({clock:c1,paintMs:100});const c2={revision:3,visible:true,t:.45,reduced:false};owner.advance({clock:c2});compareHit({clock:c2,paintMs:450});owner.dispose();canvas.remove();
 result.islands.push({id,body:bproof,rows,hits,mismatches,pass:bproof.mean<=1&&bproof.p95<=2&&rows.every(r=>r.flow.mean<=1&&r.flow.p95<=2&&r.quadError<1e-6&&r.direct.mean<=4&&r.direct.p95<=16)&&mismatches.length===0});
}
result.pass=result.islands.every(x=>x.pass);window.__outerSource=result;

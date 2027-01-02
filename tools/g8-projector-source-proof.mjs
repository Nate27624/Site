import {registerObservatoryProjector} from "/native/src/rooms/observatory/observatory-optics.js";
import {paintRadialHalo} from "/native/src/engine/render/radial-light.js";
import {pickRoomVisual} from "/native/src/engine/scene/room-hit-testing.js";
import {paintProjectorBase,paintProjectorGlass,PROJECTOR_MATRIX,PROJECTOR_BASE_CROP,PROJECTOR_GLASS_CROP,projectorBaseAlpha} from "/patch/src/rooms/observatory/projector-motion.js";
import {makeStarProjectorMap,extendNativeStarProjectorAssembly} from "/patch/labs/world/native-star-projector-room.js";
import {reverseCoffeeTableMap,COFFEE_COMPOSED_RECEIPT} from "/patch/labs/world/native-coffee-table-composed-source.js";
import {makeStarBeamMap} from "/patch/labs/world/native-star-beam-room.js";
import {makeVaultDishMap} from "/patch/labs/world/native-vault-dish-map.js";
const need=(v,m)=>{if(!v)throw Error(m);};
const chart=await createImageBitmap(await (await fetch("/patch/labs/world/art/optional-star-projector/projector-chart-source.png")).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
const base=document.createElement("canvas");base.id="layered-star-projector";base.width=152;base.height=120;base.style.cssText="position:absolute;left:663px;top:232px;width:152px;height:120px;z-index:400";document.body.append(base);
const bg=base.getContext("2d");let current=bg,callback=null;
function path(color,width,...p){current.beginPath();for(let i=0;i<p.length;i+=2)current.lineTo(p[i],p[i+1]);current.strokeStyle=color;current.lineWidth=width;current.stroke();}
function ramp(x,y,u,v,...colors){const a=current.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;}
function star(x,y,r,c){current.save();current.translate(x,y);current.fillStyle=c;current.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;current.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}current.fill();current.restore();}
registerObservatoryProjector({registerArt:(id,label,box,src,draw)=>{need(id==="star-projector"&&JSON.stringify(box)==="[663,232,152,120]","exact native source registration");callback=draw;},getContext:()=>current,setContext:g=>current=g,lookup:id=>document.getElementById(id),chart,cyan:"#a5fbff",halo:(...p)=>paintRadialHalo(current,...p),path,ramp,star});
const glass=document.getElementById("layered-star-projector-glass");need(callback&&glass.width===304&&glass.height===240,"actual original native glass");
function original(t,a){current=bg;bg.resetTransform();bg.clearRect(0,0,152,120);bg.setTransform(...PROJECTOR_MATRIX);callback(t,a);}
function compare(source,crop,paint){
 const [l,t,w,h]=crop,c=new OffscreenCanvas(w,h),g=c.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});paint(g);
 const src=source.getContext("2d").getImageData(0,0,source.width,source.height).data,actual=g.getImageData(0,0,w,h).data;
 let outside=0,max=0,sum=0,errs=[],changed=0;
 for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++){
  const i=(y*source.width+x)*4,inside=x>=l&&x<l+w&&y>=t&&y<t+h;if(!inside){outside+=src[i+3]>0;continue;}
  const j=((y-t)*w+x-l)*4;if(!src[i+3]&&!actual[j+3])continue;changed++;
  for(let k=0;k<4;k++){const e=k===3?Math.abs(src[i+k]-actual[j+k]):Math.abs(Math.round(src[i+k]*src[i+3]/255)-Math.round(actual[j+k]*actual[j+3]/255));max=Math.max(max,e);sum+=e;errs.push(e);}
 }
 errs.sort((a,b)=>a-b);return {outside,max,mean:sum/errs.length,p95:errs[Math.floor(.95*(errs.length-1))],changed};
}
const rows=[];
for(const t of [0,.137,1.23,4.58,12.7,51.2])for(const a of [0,.05,.5,1.3,2.6,10,100]){
 original(t,a);const halo=compare(base,PROJECTOR_BASE_CROP,g=>paintProjectorBase(g,projectorBaseAlpha(a))),chartGlass=compare(glass,PROJECTOR_GLASS_CROP,g=>paintProjectorGlass(g,chart,t,a));rows.push({t,a,halo,chartGlass});
}
const chosen=await (await fetch("/_ab/patch/test/study-workshop-variant/world.json")).json(),map=makeStarProjectorMap(makeVaultDishMap(makeStarBeamMap(reverseCoffeeTableMap(chosen,COFFEE_COMPOSED_RECEIPT))));
const fake={fixture:{id:"fake-star-beam-study-vault-dish-cels",slotKeys:["effect:star-beam","plate:house-3"],excludedSlotKeys:[],effects:["star-beam"],routes:["star-beam","scope"]},effects:{"star-beam":{}},routes:{},owners:{},capabilities:[],maxCommands:1};
const asm=extendNativeStarProjectorAssembly(fake,map,chart),owner=asm.owners["star-projector"].create({slotKeys:{"star-projector":["effect:star-projector","effect:star-projector-glass"]}});
const clock0={revision:1,visible:true,t:0,reduced:false};owner.initialize({clock:clock0});let hits=0,mismatches=[];
function compareHit(ctx){
 const s=owner.snapshot(ctx).state;original(s.pose.t,s.pose.age);
 const obj={id:"star-projector",c:base,ctx:bg,density:1};
 const pts=[[739,284],[754,243],[663+152*.2,232+120*.3],[663+152*.85,232+120*.3],[663+152*.5,232+120*.09],[663+152*.5,232+120*.51]];
 for(let y=228;y<=356;y+=2)for(let x=659;x<=819;x+=2)pts.push([x,y]);
 for(const point of pts){const native=!!pickRoomVisual([obj],{clientX:point[0],clientY:point[1]},()=>false),candidate=owner.hit("star-projector",{point})==="star-projector";hits++;if(native!==candidate)mismatches.push({point,native,candidate,age:s.pose.age});}
}
compareHit({clock:clock0,paintMs:0});const clock1={revision:2,visible:true,t:.1,reduced:false};need(owner.activate("star-projector","star-projector",{point:[739,284]},{clock:clock1}),"actual source point");owner.advance({clock:clock1});compareHit({clock:clock1,paintMs:100});owner.dispose();chart.close();
window.__projectorSource={rows,hits,mismatches,pass:rows.every(r=>[r.halo,r.chartGlass].every(x=>x.outside===0&&x.changed>0&&x.mean<=1&&x.p95<=2&&x.max<=8))&&mismatches.length===0};

(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),button=$('layout-edit-toggle'),panel=$('layout-editor'),selector=$('layout-object'),lock=$('layout-lock'),message=$('layout-message');
const W=1344,H=756,KEY='personalrealm.raw-furniture.layout.v1',defaults={...($('layered-kitchen')?{kitchen:[27,0,523,424]}:{}),"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"workstation":[857,341,284,121],"desk-monitors":[919,332,150,56],"desk-chair":[969,400,49,67],"potted-plant":[1145,362,55,62],"blossom-tree":[42,335,190,176],"koi-pond":[55,520,255,178],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]},ids=Object.keys(defaults),fields=['x','y','w','h'].map(k=>$('layout-'+k));
const clone=o=>JSON.parse(JSON.stringify(o)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const angleField=$('layout-angle'),normalize=a=>Number.isFinite(a)?((Math.round(a)+180)%360+360)%360-180:0;
const zeroAngles=()=>Object.fromEntries(ids.map(id=>[id,0]));
// Back-to-front. The architecture anchors are fixed relative to each other,
// but editable objects can cross them (e.g. behind the house).
const defaultOrder=['dome','rocket','house','greenhouse',...($('layered-kitchen')?['kitchen']:[]),'rug','rails','player-fx','sofa','workstation','coffee-table','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','terrace-fence','stair-rail-left','stair-rail-right'];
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
 if(from<0||!ids.includes(id))return result;
 result.splice(from,1);result.splice(clamp(to,0,result.length),0,id);return result;
}
function resetLayer(order,id){
 const next=order.filter(n=>n!==id),rank=defaultOrder.indexOf(id);
 const after=next.find(n=>defaultOrder.indexOf(n)>rank);
 next.splice(after?next.indexOf(after):next.length,0,id);return next;
}
let boxes=clone(defaults),rotations=zeroAngles(),layerOrder=[...defaultOrder],history=[],editing=false,drag=null;
const snapshot=()=>({boxes:clone(boxes),rotations:clone(rotations),layerOrder:[...layerOrder]});
function clean(a){if(!Array.isArray(a)||a.length!==4||!a.every(Number.isFinite))return null;const w=clamp(Math.round(a[2]),12,W),h=clamp(Math.round(a[3]),12,H);return [clamp(Math.round(a[0]),0,W-w),clamp(Math.round(a[1]),0,H-h),w,h]}
let storageOK=true;
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved?.version===1&&saved.foundation==='raw'&&saved.canvas?.[0]===W&&saved.canvas?.[1]===H){layerOrder=normalizeOrder(saved.layerOrder);for(const id of ids){const v=clean(saved.objects?.[id]);rotations[id]=normalize(saved.rotations?.[id]);if(v){if(id==='workstation'&&saved.deskAsset!=='desk-v25'){const dh=Math.round(v[2]*406/953);boxes[id]=clean([v[0],v[1]+v[3]-dh,v[2],dh])}else if(id==='blossom-tree'&&saved.treeAsset!=='tree-v30'){if(v.every((n,i)=>n===[55,390,175,147][i]))boxes[id]=[...defaults[id]];else{const nh=Math.round(v[2]*241/260);boxes[id]=clean([v[0],v[1]+v[3]-nh,v[2],nh])}}else boxes[id]=v}}const b=defaults.workstation,q=boxes.workstation,sx=q[2]/b[2],sy=q[3]/b[3];for(const id of ['desk-monitors','desk-chair'])if(!clean(saved.objects?.[id])){const a=defaults[id];boxes[id]=clean([q[0]+(a[0]-b[0])*sx,q[1]+(a[1]-b[1])*sy,a[2]*sx,a[3]*sy])}}}catch(e){storageOK=false}
for(const id of ids){const im=$('layered-'+id);im.dataset.layoutId=id;im.draggable=false}
stage.tabIndex=-1;
const outline=document.createElement('div');outline.id='layout-selection';outline.hidden=true;outline.setAttribute('aria-hidden','true');
const handle=document.createElement('span');handle.id='layout-resize';const rotateHandle=document.createElement('span');rotateHandle.id='layout-rotate';outline.append(handle,rotateHandle);stage.append(outline);
function packet(){return {version:1,foundation:'raw',canvas:[W,H],deskAsset:'desk-v25',treeAsset:'tree-v30',objects:clone(boxes),rotations:clone(rotations),layerOrder:[...layerOrder]}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(packet()));storageOK=true}catch(e){storageOK=false}message.textContent=storageOK?'Saved in this browser. Export to share.':'Browser storage unavailable; export to keep your layout.'}
function place(el,b,a){const [x,y,w,h]=b;Object.assign(el.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',transformOrigin:'50% 50%',transform:`rotate(${a}deg)`})}
const layerList=$('layout-layer-list');
function applyLayers(){
 const raw=stage.dataset.foundation==='raw';
 for(const [index,id] of layerOrder.entries()){
  const el=$('layered-'+id);if(el)el.style.zIndex=raw?String((index+1)*10):'';
 }
}
function syncLayers(){
 applyLayers();
 const selected=selector.value;
 layerList.replaceChildren(...[...layerOrder].reverse().map(id=>{
  const opt=document.createElement('option');opt.value=id;
  const label=Array.from(selector.options).find(o=>o.value===id)?.text||anchorNames[id]||id;
  opt.textContent=label+(anchors.includes(id)?' (fixed)':'');opt.disabled=anchors.includes(id);return opt;
 }));
 layerList.value=selected;
 const rank=layerOrder.indexOf(selected);
 $('layout-layer-status').textContent='Layer '+(layerOrder.length-rank)+' of '+layerOrder.length+' (front to back)';
 for(const id of ['layout-layer-front','layout-layer-forward'])$(id).disabled=rank===layerOrder.length-1;
 for(const id of ['layout-layer-back','layout-layer-backward'])$(id).disabled=rank===0;
}
function sync(){syncLayers();for(const id of ids)place($('layered-'+id),boxes[id],rotations[id]);const b=boxes[selector.value];fields.forEach((f,i)=>f.value=b[i]);angleField.value=rotations[selector.value];place(outline,b,rotations[selector.value]);outline.dataset.label=selector.options[selector.selectedIndex].text+' · '+b[2]+' × '+b[3]+' · '+rotations[selector.value]+'°';outline.hidden=!editing||$('layered-'+selector.value).hidden;stage.dispatchEvent(new CustomEvent('layered-layout-change',{detail:{...clone(boxes),rotations:clone(rotations),layerOrder:[...layerOrder]}}));$('layout-undo').disabled=!history.length}
function checkpoint(before){if(JSON.stringify(before)===JSON.stringify(snapshot()))return;history.push(before);if(history.length>50)history.shift();sync();save()}
function update(id,b,commit=true){const next=clean(b);if(!next)return;const before=snapshot();boxes[id]=next;sync();if(commit)checkpoint(before)}
function rotate(id,a,commit=true){const before=snapshot();rotations[id]=normalize(a);sync();if(commit)checkpoint(before)}
function setEditing(on){if(on&&(stage.dataset.foundation!=='raw'||$('layered-house').hidden)){message.textContent='Select raw architecture first.';return}if(drag)finishDrag();editing=on;panel.hidden=!on;button.setAttribute('aria-pressed',String(on));button.textContent=on?'Exit layout editor':'Edit layout';stage.classList.toggle('layout-editing',on);stage.classList.remove('player-active');stage.dispatchEvent(new Event('layered-edit-mode'));sync();if(on){$('layered-tools').open=false;selector.focus();message.textContent=storageOK?'Changes save locally.':'Export to keep changes.'}}
function point(e){const r=stage.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]}
function finishDrag(){if(!drag)return;const before=drag.before,id=drag.pointer;drag=null;delete outline.dataset.rotating;stage.classList.remove('layout-dragging');if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);checkpoint(before)}
function changeLayer(target){
 const before=snapshot();layerOrder=moveLayer(layerOrder,selector.value,target);checkpoint(before);
}
layerList.onchange=()=>{if(ids.includes(layerList.value)){selector.value=layerList.value;sync()}};
$('layout-layer-front').onclick=()=>changeLayer(layerOrder.length-1);
$('layout-layer-forward').onclick=()=>changeLayer(layerOrder.indexOf(selector.value)+1);
$('layout-layer-backward').onclick=()=>changeLayer(layerOrder.indexOf(selector.value)-1);
$('layout-layer-back').onclick=()=>changeLayer(0);
button.onclick=()=>setEditing(!editing);$('layout-done').onclick=()=>setEditing(false);selector.onchange=()=>{sync();stage.focus({preventScroll:true})};
stage.addEventListener('pointerdown',e=>{if(!editing||e.button!==0||drag)return;const resizing=e.target===handle,rotating=e.target===rotateHandle,id=resizing||rotating?selector.value:e.target.dataset?.layoutId;if(!ids.includes(id)||$('layered-'+id).hidden)return;e.preventDefault();stage.focus({preventScroll:true});selector.value=id;sync();drag={id,pointer:e.pointerId,start:point(e),box:[...boxes[id]],before:snapshot(),resize:resizing,rotating,angle:rotations[id]};if(rotating)outline.dataset.rotating='true';stage.setPointerCapture(e.pointerId);stage.classList.add('layout-dragging')});
stage.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 const [x,y]=point(e),dx=x-drag.start[0],dy=y-drag.start[1],b=[...drag.box],r=drag.angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 if(drag.rotating){const cx=b[0]+b[2]/2,cy=b[1]+b[3]/2,start=Math.atan2(drag.start[1]-cy,drag.start[0]-cx),end=Math.atan2(y-cy,x-cx);let a=drag.angle+(end-start)*180/Math.PI;if(e.shiftKey)a=Math.round(a/15)*15;rotate(drag.id,a,false);return}
 if(drag.resize){const u=c*dx+s*dy,v=-s*dx+c*dy,ow=b[2],oh=b[3];if(lock.checked){const factor=clamp(1+(Math.abs(u/ow)>=Math.abs(v/oh)?u/ow:v/oh),Math.max(12/ow,12/oh),Math.min(W/ow,H/oh));b[2]*=factor;b[3]*=factor}else{b[2]=clamp(ow+u,12,W);b[3]=clamp(oh+v,12,H)}const dw=(b[2]-ow)/2,dh=(b[3]-oh)/2;b[0]+=c*dw-s*dh-dw;b[1]+=s*dw+c*dh-dh
 }else{b[0]+=dx;b[1]+=dy}update(drag.id,b,false)
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,e=>{if(drag&&e.pointerId===drag.pointer)finishDrag()});
fields.forEach((field,i)=>field.addEventListener('change',()=>{const b=[...boxes[selector.value]],v=field.valueAsNumber;if(!Number.isFinite(v)){sync();return}if(lock.checked&&i>=2){const ratio=clamp(v/b[i],Math.max(12/b[2],12/b[3]),Math.min((W-b[0])/b[2],(H-b[1])/b[3]));b[2]*=ratio;b[3]*=ratio}else b[i]=v;update(selector.value,b)}));
angleField.addEventListener('change',()=>{if(Number.isFinite(angleField.valueAsNumber))rotate(selector.value,angleField.valueAsNumber);else sync()});
$('layout-rotate-left').onclick=()=>rotate(selector.value,rotations[selector.value]-15);
$('layout-rotate-right').onclick=()=>rotate(selector.value,rotations[selector.value]+15);
$('layout-rotate-reset').onclick=()=>rotate(selector.value,0);
window.addEventListener('keydown',e=>{if(!editing)return;if(e.key==='Escape'){setEditing(false);e.preventDefault();return}if(e.target instanceof Element&&e.target.closest('input,select,textarea,button'))return;const key=e.key.toLowerCase();if(key==='q'||key==='e'){e.preventDefault();rotate(selector.value,rotations[selector.value]+(key==='q'?-1:1)*(e.shiftKey?15:1));return}const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir)return;e.preventDefault();const b=[...boxes[selector.value]],step=e.shiftKey?10:1;b[0]+=dir[0]*step;b[1]+=dir[1]*step;update(selector.value,b)});
$('layout-undo').onclick=()=>{if(history.length){const prev=history.pop();boxes=prev.boxes;rotations=prev.rotations;layerOrder=prev.layerOrder;sync();save()}};
$('layout-reset-object').onclick=()=>{const before=snapshot();boxes[selector.value]=[...defaults[selector.value]];rotations[selector.value]=0;layerOrder=resetLayer(layerOrder,selector.value);sync();checkpoint(before)};$('layout-reset').onclick=()=>{const before=snapshot();boxes=clone(defaults);rotations=zeroAngles();layerOrder=[...defaultOrder];sync();checkpoint(before)};
$('layout-export').onclick=()=>{const blob=new Blob([JSON.stringify(packet(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='personalrealm-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Layout exported. Send the JSON to make it the site default.'};
$('layered-house-select').addEventListener('change',()=>{if(editing)setEditing(false)});
const observer=new MutationObserver(()=>{applyLayers();outline.hidden=!editing||$('layered-'+selector.value).hidden;button.disabled=stage.dataset.foundation!=='raw'||$('layered-house').hidden});observer.observe(stage,{attributes:true,attributeFilter:['data-foundation']});for(const id of [...ids,'house'])observer.observe($('layered-'+id),{attributes:true,attributeFilter:['hidden']});button.disabled=stage.dataset.foundation!=='raw'||$('layered-house').hidden;sync();
})();
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {buildNavigation} from './navigation.mjs';
const $=id=>document.getElementById(id);
const scene=new T.Scene();scene.background=new T.Color(0x142139);
const renderer=new T.WebGLRenderer({antialias:false});renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.setAttribute('aria-label','Three-dimensional cutaway house');$('world').append(renderer.domElement);
const camera=new T.OrthographicCamera(-18,18,12,-12,.1,120);
// V1 traced floor edges have slopes about +.34 / -.48: 40° azimuth, 24° elevation.
const referenceView={width:835,height:471,pixelsPerUnit:23,azimuth:40*Math.PI/180,elevation:24*Math.PI/180};
const target=new T.Vector3(-1.5,0,.8);let azimuth=referenceView.azimuth,zoom=1,quality=1;
function syncReference(){const matching=Math.abs(Math.sin((azimuth-referenceView.azimuth)/2))<1e-6&&zoom===1;$('reference').style.opacity=matching?Number($('referenceOpacity').value)/100:0;$('referenceOpacity').disabled=!matching;$('referenceHint').textContent=matching?'Compare with original V1 artwork.':'Reset camera to compare with V1.';}
function view(){const aspect=835/471,w=Math.min(innerWidth,innerHeight*aspect),h=w/aspect,half=471/(2*referenceView.pixelsPerUnit*zoom);Object.assign($('world').style,{inset:'auto',left:(innerWidth-w)/2+'px',top:(innerHeight-h)/2+'px',width:w+'px',height:h+'px'});camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;const e=referenceView.elevation;camera.position.copy(target).add(new T.Vector3(Math.sin(azimuth)*40*Math.cos(e),40*Math.sin(e),Math.cos(azimuth)*40*Math.cos(e)));camera.lookAt(target);camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(quality*devicePixelRatio,2));renderer.setSize(w,h);syncReference();}
const ambient=new T.HemisphereLight(0xd6ebff,0x7a615a,2.0);scene.add(ambient);
const sun=new T.DirectionalLight(0xffdfb2,2.4);sun.position.set(-12,24,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:65});sun.shadow.bias=-.0004;scene.add(sun);
const groups={structure:new T.Group(),walls:new T.Group(),furniture:new T.Group(),labels:new T.Group(),terrain:new T.Group()};Object.values(groups).forEach(g=>scene.add(g));
let ox=0,oy=0,oz=0;function offset(x=0,y=0,z=0){ox=x;oy=y;oz=z;}
const mats={};function mat(color){return mats[color]??=new T.MeshStandardMaterial({color,roughness:.87});}
function box(id,w,h,d,x,y,z,color,parent=groups.structure){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color));m.name=id;m.position.set(x+ox,y+oy,z+oz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function cylinder(id,r1,r2,h,x,y,z,color,parent=groups.furniture,n=12){const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,n),mat(color));m.name=id;m.position.set(x+ox,y+oy,z+oz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const wood='#aa805d',trim='#594c51',stone='#536275',wall='#b4b7b2',cream='#d8c7aa',teal='#4d9296',metal='#667984',glass='#81b8c4',plant='#658e65';
const floors=[],interactives=[],rooms=new Map(),surfaces=[];
function walkable(mesh,y){const b=new T.Box3().setFromObject(mesh);const surface={x0:b.min.x,x1:b.max.x,z0:b.min.z,z1:b.max.z,y};surfaces.push(surface);mesh.userData.walkY=y;return surface;}
function deck(id,w,d,x,z){const m=box(id,w,.32,d,x,-.16,z,wood);walkable(m,0);return m;}
function label(name,x,y,z){const c=document.createElement('canvas');c.width=256;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#17293de6';ctx.fillRect(0,7,256,50);ctx.font='bold 23px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f6e6cf';ctx.fillText(name,128,33);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.NearestFilter;tex.magFilter=T.NearestFilter;const s=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false}));s.position.set(x,y,z);s.scale.set(3.2,.8,1);s.renderOrder=10;groups.labels.add(s);}
function room(id,name,x,z,w,d,y,color,spawn){const floor=box(id+'-floor',w,.22,d,x,y-.11,z,color);floor.userData.room=id;floors.push(floor);const bounds=walkable(floor,y);rooms.set(id,{name,spawn:new T.Vector3(spawn[0],y,spawn[1]),y,bounds});label(name,x,y+.12,z);const opt=document.createElement('option');opt.value=id;opt.textContent=name;$('destination').append(opt);return floor;}
function wallBox(id,w,h,d,x,y,z){return box(id,w,h,d,x,y+h/2,z,wall,groups.walls);}
function item(id,w,h,d,x,y,z,color){return box(id,w,h,d,x,y+h/2,z,color,groups.furniture);}
function tagged(m,action){m.userData.action=action;interactives.push(m);return m;}
// V1 source-map anchors: 835 x 471. Provisional volumes, not pixel-perfect tracing.
room('kitchen','Kitchen',-9,5,7,5,0,'#bcad92',[-8.7,6.85]);
room('closet','Wardrobe',-9,-1,4,5,0,'#b69d8b',[-8.7,-.8]);
room('office','Workstation',8,-1,7,5,0,wood,[7.6,.9]);
room('lounge','Lounge',-1,8.5,7,5,0,wood,[-.5,8.3]);
room('hall','Hall / stairs',1.5,1.5,6,5,0,'#b3a38c',[0,0]);
room('greenhouse','Greenhouse',2,-10.5,7,5,0,'#8a9d86',[2,-10.9]);
room('lab','Basement lab',7.5,10.25,12,5.5,-3.2,'#83969d',[7.5,9.2]);
room('observatory','Observatory',-3.8,-4,6.4,5,0,'#8294a4',[-3.7,-2.9]);
room('terrace','Pond terrace',-7.6,10.4,6.4,5,0,'#839980',[-10.1,8.6]);
deck('hall-observatory-link',2.3,2.9,-.35,-1.05);
deck('hall-greenhouse-link',2.2,8.2,1.35,-4.75);
deck('hall-lounge-link',2.5,3.2,.1,5);
deck('kitchen-hall-link',5.1,1.5,-3.8,3.25);
// Direct wardrobe access from the main hall, without walking behind kitchen appliances.
const wardrobeApproach=deck('hall-wardrobe-link',6.2,2,-4.25,.2);wardrobeApproach.userData.action='wardrobe';
deck('kitchen-lounge-link',2.2,1.5,-5,6.65);
deck('lounge-terrace-link',2.3,1.8,-4.5,8.35);
deck('kitchen-terrace-link',1.8,1.8,-10,7.65);
for(const [id,r] of rooms){const b=r.bounds,w=b.x1-b.x0,d=b.z1-b.z0,x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;box(id+'-fascia',w,.65,d,x,r.y-.54,z,trim,groups.terrain);box(id+'-rock',w*.88,.7,d*.84,x,r.y-1.2,z,stone,groups.terrain);}
wallBox('kitchen-back',7,2.5,.18,-9,0,2.6);
wallBox('kitchen-side',.18,2.5,3.4,-12.4,0,4.3);
wallBox('closet-back',4,2.5,.18,-9,0,-3.4);
wallBox('closet-side',.16,2.2,3.2,-10.9,0,-1.85);
// Open doorway on the east edge; the full-width opening remains walkable.
for(const z of [-.78,1.18])tagged(box('wardrobe-doorjamb',.18,2.2,.14,-7.03,1.1,z,wood,groups.walls),'wardrobe');
tagged(box('wardrobe-lintel',.22,.23,2.1,-7.03,2.18,.2,wood,groups.walls),'wardrobe');
tagged(box('wardrobe-entry-sign',.08,.36,1.1,-6.88,2.27,.2,teal,groups.walls),'wardrobe');
const threshold=box('wardrobe-threshold',.7,.025,1.55,-7.03,.014,.2,teal);tagged(threshold,'wardrobe');
wallBox('office-back',7,2.5,.18,8,0,-3.4);
wallBox('office-side',.16,2.2,3.2,11.4,0,-1.85);
offset(-3.5,0,7.5);
// Kitchen: distinct appliance housings, open aisle and unobstructed entry.
for(let i=0;i<4;i++){const x=-8+i*1.22;item('base-cabinet-'+i,1.16,.82,.84,x,0,-4.35,teal);item('cabinet-door-'+i,.96,.65,.08,x,.09,-3.89,cream);}
item('worktop',4.92,.12,.99,-6.17,.82,-4.35,cream);item('sink',.84,.07,.65,-7,.94,-4.35,metal);
cylinder('faucet',.04,.04,.32,-7,1.10,-4.67,metal);item('cooktop',.9,.07,.7,-5.05,.94,-4.35,trim);
for(const dx of [-.22,.22])for(const dz of [-.18,.18])cylinder('burner',.11,.11,.04,-5.05+dx,1.04,-4.35+dz,'#89949a');
item('fridge',1.15,2.15,.95,-2.8,0,-4.35,metal);item('fridge-door',1.02,1.36,.07,-2.8,.62,-3.84,'#c5d3d2');
item('island-base',2.25,.82,.85,-5.55,0,-2.15,teal);item('island-top',2.5,.12,1.05,-5.55,.82,-2.15,cream);
for(const x of [-6.1,-5]){cylinder('stool-leg',.09,.12,.55,x,.275,-1.32,trim);cylinder('stool-seat',.29,.29,.13,x,.62,-1.32,wood);}
offset(-9,0,1.5);
// Wardrobe: dedicated room, independent cabinet doors and mirror.
tagged(item('wardrobe-carcass',2.7,2.3,.76,0,0,-4.35,wood),'wardrobe');
tagged(item('wardrobe-left-door',1.22,2.09,.11,-.65,.1,-3.91,cream),'wardrobe');
tagged(item('wardrobe-right-door',1.22,2.09,.11,.65,.1,-3.91,cream),'wardrobe');
tagged(item('wardrobe-mirror',.72,1.65,.03,.65,.33,-3.84,glass),'wardrobe');
for(const x of [-.13,.13])tagged(item('door-handle',.065,.25,.08,x,1.04,-3.79,metal),'wardrobe');
item('changing-rug',2,.025,1.3,0,0,-2.5,'#856f9c');
offset(2.5,0,1.5);
// Workstation and lounge.
item('desk-top',4.1,.16,1.1,5.8,.87,-4.15,wood);for(const x of [4,7.6])item('desk-leg',.22,.87,.8,x,0,-4.15,trim);
for(let i=0;i<3;i++){const x=4.5+i*1.25;item('monitor-base',.38,.1,.34,x,1.03,-4.2,metal);item('monitor',1.04,.64,.13,x,1.16,-4.36,trim);item('monitor-screen',.91,.51,.025,x,1.23,-4.28,glass);}
cylinder('chair-base',.39,.39,.11,5.8,.055,-2.7,trim);cylinder('chair-post',.10,.10,.43,5.8,.32,-2.7,metal);item('chair-seat',.72,.14,.65,5.8,.53,-2.7,teal);item('chair-back',.72,.8,.16,5.8,.6,-2.37,teal);
offset(4.5,0,6);
item('sofa-base',3.55,.42,.9,-6.1,0,3.8,'#937ca0');item('sofa-back',3.55,.83,.24,-6.1,.35,4.16,'#937ca0');
for(const x of [-7.75,-4.45])item('sofa-arm',.25,.5,.9,x,.42,3.8,'#937ca0');
item('coffee-table',1.6,.43,.75,-6.1,0,2.1,wood);item('rug',3.8,.025,2.9,-6.1,0,3,'#b78b78');
offset(-3.5,0,-13);
// Greenhouse and terrace plants are independent objects.
function pot(x,z,y=0){cylinder('pot',.34,.24,.48,x,y+.24,z,'#ab775d');const leaf=new T.Mesh(new T.IcosahedronGeometry(.48,1),mat(plant));leaf.position.set(x+ox,y+.74+oy,z+oz);leaf.castShadow=true;groups.furniture.add(leaf);}
for(const x of [3,4.2,5.4,6.6,7.8])pot(x,.55);item('plant-bench',3.5,.5,.8,6.6,0,4.1,wood);for(const x of [5.5,6.6,7.7])pot(x,4.1,.5);
offset(-13.4,0,18.4);
const pond=box('pond-rim',4.1,.22,2.9,6.4,.11,-8.3,stone);box('pond-water',3.8,.06,2.6,6.4,.24,-8.3,'#4b9ba6');pot(3.4,-6.1);
offset();
box('pond-outflow',.8,.065,1.65,-7,.23,12.37,'#4b9ba6');
box('waterfall-sheet',.8,2.7,.10,-7,-1.12,12.98,'#70b5c1',groups.terrain);
offset(2,0,4);
// Observatory: raised glass frame; dome is a wire frame study, not a finished material.
cylinder('observatory-base',2.5,2.5,.12,-5.8,-.05,-8.2,metal,groups.structure,32);
const dome=new T.Mesh(new T.SphereGeometry(2.5,16,8,0,Math.PI*2,0,Math.PI/2),new T.MeshBasicMaterial({color:0x9ac6d2,wireframe:true,transparent:true,opacity:.48}));dome.position.set(-5.8+ox,.02,-8.2+oz);dome.name='observatory-dome';groups.walls.add(dome);
cylinder('telescope-pedestal',.18,.42,1,-5.8,.51,-8.2,metal);const telescope=cylinder('telescope-tube',.27,.36,1.8,-5.8,1.62,-8.2,cream);telescope.rotation.z=-Math.PI/3;
// Stair flight connects upper deck edge to lower laboratory platform.
offset();
const steps=16,run=.24,rise=.2,stairX=3,stairZ=4,stairPoints=[];
for(let i=0;i<steps;i++){const z=stairZ+(i+.5)*run,y=-(i+1)*rise;const tread=box('stair-tread-'+i,2.4,.2,run,stairX,y-.1,z,wood);tread.userData.stair=true;stairPoints.push({x:stairX+.125,y:y+.36,z});}
for(const x of [stairX-1.13,stairX+1.13]){for(let i=0;i<steps;i+=3){const y=-(i+1)*rise;box('rail-post',.08,.85,.08,x,y+.425,stairZ+(i+.5)*run,metal);}const rail=box('stair-handrail',.12,.12,Math.hypot(steps*run,steps*rise),x,-.85,stairZ+steps*run/2,metal);rail.rotation.x=Math.atan2(steps*rise,steps*run);}
offset(7.5,-.8,2.55);
item('lab-workbench',3.9,.88,.9,-3.6,-2.4,9.5,metal);item('lab-monitor',1.2,.7,.2,-3.6,-1.52,9.7,teal);for(const x of [3.3,4.3])item('server-rack',.8,2.2,.85,x,-2.4,9.2,trim);
cylinder('reactor-base',.75,.9,.35,3.6,-2.225,6.6,metal);cylinder('reactor-core',.45,.55,1.2,3.6,-1.45,6.6,teal);
offset();
// Independent test avatar, with true depth testing and persistent cosmetic selection.
const bot=new T.Group();scene.add(bot);const shell=new T.Mesh(new T.BoxGeometry(.47,.47,.42),new T.MeshStandardMaterial({color:0xeadac1,roughness:.7}));shell.position.y=.49;shell.castShadow=true;bot.add(shell);
box('bot-body',.4,.24,.33,0,.17,0,teal,bot);box('bot-visor',.34,.19,.035,0,.51,.226,trim,bot);for(const x of [-.085,.085])box('bot-eye',.055,.07,.018,x,.52,.25,'#a5f3ec',bot);
// Geometry-derived collision bounds. Hide controls affect visuals, not physical boundaries.
const blockers=[...groups.walls.children.filter(m=>m!==dome),...groups.furniture.children].map(m=>{const b=new T.Box3().setFromObject(m);return {x0:b.min.x,x1:b.max.x,z0:b.min.z,z1:b.max.z,y0:b.min.y,y1:b.max.y};});
blockers.push({x0:1.6,x1:4.4,z0:4,z1:7.84,y0:-3.2,y1:-2.3},{x0:-9.05,x1:-4.95,z0:8.65,z1:11.55,y0:0,y1:.4},{x0:-7.4,x1:-6.6,z0:11.55,z1:12.9,y0:0,y1:.4});
const nav=buildNavigation(surfaces,blockers,{stairs:[{start:{x:3.125,y:0,z:3.625},end:{x:3.125,y:-3.2,z:8.375},points:stairPoints}]});
const destinations=new Map([...rooms].map(([id,r])=>[id,nav.nearest(r.spawn,{bounds:r.bounds})]));
let current=destinations.get('hall'),path=[],movingTo=null,goalRoom='hall',lastTime=0;
if(!current)throw Error('Missing hall spawn');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function arrive(){const r=rooms.get(goalRoom);$('room').textContent=r?.name||'Walkway';$('destination').value=goalRoom||'';$('wardrobe').hidden=goalRoom!=='closet';$('goWardrobe').textContent=goalRoom==='closet'?'At wardrobe':'Go to wardrobe';$('status').textContent=goalRoom==='closet'?'Choose a shell color to customize the robot.':'Arrived at '+(r?.name.toLowerCase()||'walkway')+'.';}
function travel(end,id){if(!end){$('status').textContent='No clear destination here.';return;}const start=movingTo||current;const route=nav.route(start,end);if(!route){$('status').textContent='No connected route to this location.';return;}goalRoom=id||'';$('wardrobe').hidden=true;path=route.slice(1);if(reduced.matches){bot.position.set(end.x,end.y,end.z);current=end;movingTo=null;path=[];arrive();return;}if(!movingTo)movingTo=path.shift()||null;$('status').textContent='Traveling to '+(rooms.get(goalRoom)?.name.toLowerCase()||'walkway')+'…';if(!movingTo)arrive();}
function selectRoom(id){if(rooms.has(id))travel(destinations.get(id),id);}
function advance(dt){if(!movingTo)return;let budget=dt*2.6;while(movingTo&&budget>0){const targetPoint=new T.Vector3(movingTo.x,movingTo.y,movingTo.z),delta=targetPoint.clone().sub(bot.position),d=delta.length();if(d>.001&&Math.hypot(delta.x,delta.z)>.001)bot.rotation.y=Math.atan2(delta.x,delta.z);if(d<=budget){bot.position.copy(targetPoint);budget-=d;current=movingTo;movingTo=path.shift()||null;if(!movingTo)arrive();}else{bot.position.addScaledVector(delta,budget/d);budget=0;}}}
bot.position.set(current.x,current.y,current.z);arrive();
const routeChecks=[...destinations].map(([id,n])=>({id,reachable:!!nav.route(current,n)}));console.info('V2 navigation',nav.nodes.size,routeChecks);if(routeChecks.some(r=>!r.reachable))console.warn('Disconnected room',routeChecks.filter(r=>!r.reachable));

function setOutfit(color){shell.material.color.set(color);try{localStorage.setItem('realm-v2-shell',color)}catch{}}
try{const c=localStorage.getItem('realm-v2-shell');if([...$('outfit').options].some(o=>o.value===c)){$('outfit').value=c;setOutfit(c)}}catch{}
$('outfit').onchange=e=>setOutfit(e.target.value);$('destination').onchange=e=>selectRoom(e.target.value);$('goWardrobe').onclick=()=>selectRoom('closet');
const ray=new T.Raycaster(),pointer=new T.Vector2();
renderer.domElement.addEventListener('click',e=>{const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pointer,camera);const candidates=[...floors,...groups.structure.children.filter(m=>!floors.includes(m)),...(groups.furniture.visible?groups.furniture.children:[]),...(groups.walls.visible?groups.walls.children.filter(m=>m!==dome):[])];const hit=ray.intersectObjects(candidates,true)[0];if(!hit)return;if(hit.object.userData.action==='wardrobe'){selectRoom('closet');return}const id=hit.object.userData.room;const y=hit.object.userData.walkY;if(y!==undefined){const bounds=id?rooms.get(id).bounds:null;travel(nav.nearest({x:hit.point.x,y,z:hit.point.z},{max:1.25,bounds}),id);}else if(hit.object.userData.stair){selectRoom(current.y< -1?'hall':'lab');}});
for(const key of ['furniture','walls','labels'])$(key).onchange=e=>groups[key].visible=e.target.checked;
$('quality').onchange=e=>{quality=Number(e.target.value);view()};$('rotate').onclick=()=>{azimuth+=Math.PI/2;view()};$('reset').onclick=()=>{azimuth=referenceView.azimuth;zoom=1;view()};$('zoomIn').onclick=()=>{zoom=Math.min(2.2,zoom*1.2);view()};$('zoomOut').onclick=()=>{zoom=Math.max(.55,zoom/1.2);view()};$('referenceOpacity').oninput=syncReference;addEventListener('resize',view);
view();function frame(now){requestAnimationFrame(frame);const dt=lastTime?Math.min(.05,(now-lastTime)/1000):0;lastTime=now;if(!document.hidden){advance(dt);renderer.render(scene,camera);}}requestAnimationFrame(frame);

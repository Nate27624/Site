import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const $=id=>document.getElementById(id);
const scene=new T.Scene();scene.background=new T.Color(0x142139);
const renderer=new T.WebGLRenderer({antialias:false});renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.setAttribute('aria-label','Three-dimensional cutaway house');$('world').append(renderer.domElement);
const camera=new T.OrthographicCamera(-18,18,12,-12,.1,120);
const target=new T.Vector3(0,-.2,2);let azimuth=Math.PI/4,zoom=1,quality=1;
function view(){const w=innerWidth,h=innerHeight,aspect=w/h,half=Math.max(13,20/aspect)/zoom;camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.position.copy(target).add(new T.Vector3(Math.sin(azimuth)*30,24,Math.cos(azimuth)*30));camera.lookAt(target);camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(quality*devicePixelRatio,2));renderer.setSize(w,h);}
const ambient=new T.HemisphereLight(0xd6ebff,0x7a615a,2.0);scene.add(ambient);
const sun=new T.DirectionalLight(0xffdfb2,2.4);sun.position.set(-12,24,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:65});sun.shadow.bias=-.0004;scene.add(sun);
const groups={structure:new T.Group(),walls:new T.Group(),furniture:new T.Group(),labels:new T.Group(),terrain:new T.Group()};Object.values(groups).forEach(g=>scene.add(g));
const mats={};function mat(color){return mats[color]??=new T.MeshStandardMaterial({color,roughness:.87});}
function box(id,w,h,d,x,y,z,color,parent=groups.structure){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color));m.name=id;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function cylinder(id,r1,r2,h,x,y,z,color,parent=groups.furniture,n=12){const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,n),mat(color));m.name=id;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const wood='#aa805d',trim='#594c51',stone='#536275',wall='#b4b7b2',cream='#d8c7aa',teal='#4d9296',metal='#667984',glass='#81b8c4',plant='#658e65';
const floors=[],interactives=[],rooms=new Map();
function label(name,x,y,z){const c=document.createElement('canvas');c.width=256;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#17293de6';ctx.fillRect(0,7,256,50);ctx.font='bold 23px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f6e6cf';ctx.fillText(name,128,33);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.NearestFilter;tex.magFilter=T.NearestFilter;const s=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false}));s.position.set(x,y,z);s.scale.set(3.2,.8,1);s.renderOrder=10;groups.labels.add(s);}
function room(id,name,x,z,w,d,y,color,spawn){const floor=box(id+'-floor',w,.22,d,x,y-.11,z,color);floor.userData.room=id;floors.push(floor);rooms.set(id,{name,spawn:new T.Vector3(spawn[0],y,spawn[1]),y});label(name,x,y+.12,z);const opt=document.createElement('option');opt.value=id;opt.textContent=name;$('destination').append(opt);return floor;}
function wallBox(id,w,h,d,x,y,z){return box(id,w,h,d,x,y+h/2,z,wall,groups.walls);}
function item(id,w,h,d,x,y,z,color){return box(id,w,h,d,x,y+h/2,z,color,groups.furniture);}
function tagged(m,action){m.userData.action=action;interactives.push(m);return m;}
// The island and tier platforms are genuine volumes, not backdrop cutouts.
box('island-foundation',19,1.5,12,0,-3.4,1,stone,groups.terrain);
box('floating-rock',16,1.3,9.5,0,-4.65,1,'#3e5067',groups.terrain);
box('upper-floor-support',18,.5,10,0,-.49,0,trim);
for(const x of [-8,8])for(const z of [-4,4])box('support-column',.45,2.2,.45,x,-1.45,z,stone);
room('kitchen','Kitchen',-5.5,-2.5,7,5,0,'#bcad92',[-5.2,-.65]);
room('closet','Wardrobe',0,-2.5,4,5,0,'#b69d8b',[0,-.7]);
room('office','Workstation',5.5,-2.5,7,5,0,wood,[5.1,-.6]);
room('lounge','Lounge',-5.5,2.5,7,5,0,wood,[-5,2.3]);
room('hall','Hall / stairs',0,2.5,4,5,0,'#b3a38c',[0,2]);
room('greenhouse','Greenhouse',5.5,2.5,7,5,0,'#8a9d86',[5.5,2.1]);
room('lab','Basement lab',0,7.7,12,5.4,-2.4,'#83969d',[0,8.9]);
room('observatory','Observatory',-5.8,-8,6.4,5,0,'#8294a4',[-5.7,-6.9]);
room('terrace','Pond terrace',5.8,-8,6.4,5,0,'#839980',[4.2,-6.8]);
box('rear-bridge',5.1,.22,2.6,0,-.11,-6.2,wood);box('rear-left-link',1.4,.22,1, -5.8,-.11,-5,wood);box('rear-right-link',1.4,.22,1,5.8,-.11,-5,wood);
// Exterior circulation avoids routing through the kitchen counters or wardrobe.
for(const side of [-1,1]){box('side-walkway',1.6,.32,10.8,side*9.8,-.16,-.4,wood);box('rear-walkway',2.6,.32,1.6,side*9.3,-.16,-5.8,wood);box('side-support',1.1,2.0,1.1,side*9.5,-1.25,-2,stone);box('rear-deck-support',2.4,2.1,2.4,side*5.8,-1.3,-8,stone);}
wallBox('back-west',7,2.5,.18,-5.5,0,-4.9);wallBox('back-center',4,2.5,.18,0,0,-4.9);wallBox('back-east',7,2.5,.18,5.5,0,-4.9);wallBox('west-back',.18,2.5,5,-8.9,0,-2.5);wallBox('west-front',.18,1.1,2.6,-8.9,0,3.7);
wallBox('kitchen-closet-divider',.16,2.2,3.2,-2,0,-3.35);wallBox('closet-office-divider',.16,2.2,3.2,2,0,-3.35);
// Kitchen: distinct appliance housings, open aisle and unobstructed entry.
for(let i=0;i<4;i++){const x=-8+i*1.22;item('base-cabinet-'+i,1.16,.82,.84,x,0,-4.35,teal);item('cabinet-door-'+i,.96,.65,.08,x,.09,-3.89,cream);}
item('worktop',4.92,.12,.99,-6.17,.82,-4.35,cream);item('sink',.84,.07,.65,-7,.94,-4.35,metal);
cylinder('faucet',.04,.04,.32,-7,1.10,-4.67,metal);item('cooktop',.9,.07,.7,-5.05,.94,-4.35,trim);
for(const dx of [-.22,.22])for(const dz of [-.18,.18])cylinder('burner',.11,.11,.04,-5.05+dx,1.04,-4.35+dz,'#89949a');
item('fridge',1.15,2.15,.95,-2.8,0,-4.35,metal);item('fridge-door',1.02,1.36,.07,-2.8,.62,-3.84,'#c5d3d2');
item('island-base',2.25,.82,.85,-5.55,0,-2.15,teal);item('island-top',2.5,.12,1.05,-5.55,.82,-2.15,cream);
for(const x of [-6.1,-5]){cylinder('stool-leg',.09,.12,.55,x,.275,-1.32,trim);cylinder('stool-seat',.29,.29,.13,x,.62,-1.32,wood);}
// Wardrobe: dedicated room, independent cabinet doors and mirror.
tagged(item('wardrobe-carcass',2.7,2.3,.76,0,0,-4.35,wood),'wardrobe');
tagged(item('wardrobe-left-door',1.22,2.09,.11,-.65,.1,-3.91,cream),'wardrobe');
tagged(item('wardrobe-right-door',1.22,2.09,.11,.65,.1,-3.91,cream),'wardrobe');
tagged(item('wardrobe-mirror',.72,1.65,.03,.65,.33,-3.84,glass),'wardrobe');
for(const x of [-.13,.13])tagged(item('door-handle',.065,.25,.08,x,1.04,-3.79,metal),'wardrobe');
item('changing-rug',2,.025,1.3,0,0,-2.5,'#856f9c');
// Workstation and lounge.
item('desk-top',4.1,.16,1.1,5.8,.87,-4.15,wood);for(const x of [4,7.6])item('desk-leg',.22,.87,.8,x,0,-4.15,trim);
for(let i=0;i<3;i++){const x=4.5+i*1.25;item('monitor-base',.38,.1,.34,x,1.03,-4.2,metal);item('monitor',1.04,.64,.13,x,1.16,-4.36,trim);item('monitor-screen',.91,.51,.025,x,1.23,-4.28,glass);}
cylinder('chair-base',.39,.39,.11,5.8,.055,-2.7,trim);cylinder('chair-post',.10,.10,.43,5.8,.32,-2.7,metal);item('chair-seat',.72,.14,.65,5.8,.53,-2.7,teal);item('chair-back',.72,.8,.16,5.8,.6,-2.37,teal);
item('sofa-base',3.55,.42,.9,-6.1,0,3.8,'#937ca0');item('sofa-back',3.55,.83,.24,-6.1,.35,4.16,'#937ca0');
for(const x of [-7.75,-4.45])item('sofa-arm',.25,.5,.9,x,.42,3.8,'#937ca0');
item('coffee-table',1.6,.43,.75,-6.1,0,2.1,wood);item('rug',3.8,.025,2.9,-6.1,0,3,'#b78b78');
// Greenhouse and terrace plants are independent objects.
function pot(x,z,y=0){cylinder('pot',.34,.24,.48,x,y+.24,z,'#ab775d');const leaf=new T.Mesh(new T.IcosahedronGeometry(.48,1),mat(plant));leaf.position.set(x,y+.74,z);leaf.castShadow=true;groups.furniture.add(leaf);}
for(const x of [3,4.2,5.4,6.6,7.8])pot(x,4.1);item('plant-bench',3.5,.5,.8,6.6,0,.55,wood);for(const x of [5.5,6.6,7.7])pot(x,.55,.5);
const pond=box('pond-rim',4.1,.22,2.9,6.4,.11,-8.3,stone);box('pond-water',3.8,.06,2.6,6.4,.24,-8.3,'#4b9ba6');for(const x of [3.4,8.4])pot(x,-9.3);
// Observatory: raised glass frame; dome is a wire frame study, not a finished material.
cylinder('observatory-base',2.5,2.5,.24,-5.8,.12,-8.2,metal,groups.structure,32);
const dome=new T.Mesh(new T.SphereGeometry(2.5,16,8,0,Math.PI*2,0,Math.PI/2),new T.MeshBasicMaterial({color:0x9ac6d2,wireframe:true,transparent:true,opacity:.48}));dome.position.set(-5.8,.24,-8.2);dome.name='observatory-dome';groups.walls.add(dome);
cylinder('telescope-pedestal',.18,.42,1,-5.8,.74,-8.2,metal);const telescope=cylinder('telescope-tube',.27,.36,1.8,-5.8,1.62,-8.2,cream);telescope.rotation.z=-Math.PI/3;
// Stair flight connects upper deck edge to lower laboratory platform.
const steps=12,run=.24,rise=.2;for(let i=0;i<steps;i++){const z=5+(i+.5)*run,y=-(i+1)*rise;box('stair-tread-'+i,2.4,.18,run,0,y-.09,z,wood);}
for(const x of [-1.13,1.13]){for(let i=0;i<steps;i+=3){const y=-(i+1)*rise;box('rail-post',.08,.85,.08,x,y+.425,5+(i+.5)*run,metal);}const rail=box('stair-handrail',.12,.12,Math.hypot(steps*run,steps*rise),x,-.45,5+steps*run/2,metal);rail.rotation.x=Math.atan2(steps*rise,steps*run);}
item('lab-workbench',3.9,.88,.9,-3.6,-2.4,9.5,metal);item('lab-monitor',1.2,.7,.2,-3.6,-1.52,9.7,teal);for(const x of [3.3,4.3])item('server-rack',.8,2.2,.85,x,-2.4,9.2,trim);
cylinder('reactor-base',.75,.9,.35,3.6,-2.225,6.6,metal);cylinder('reactor-core',.45,.55,1.2,3.6,-1.45,6.6,teal);
// Independent test avatar, with true depth testing and persistent cosmetic selection.
const bot=new T.Group();scene.add(bot);const shell=new T.Mesh(new T.BoxGeometry(.47,.47,.42),new T.MeshStandardMaterial({color:0xeadac1,roughness:.7}));shell.position.y=.49;shell.castShadow=true;bot.add(shell);
box('bot-body',.4,.24,.33,0,.17,0,teal,bot);box('bot-visor',.34,.19,.035,0,.51,.226,trim,bot);for(const x of [-.085,.085])box('bot-eye',.055,.07,.018,x,.52,.25,'#a5f3ec',bot);
let selected='hall';function selectRoom(id,point){const r=rooms.get(id);if(!r)return;selected=id;bot.position.copy(point||r.spawn);bot.position.y=r.y;$('room').textContent=r.name;$('destination').value=id;$('wardrobe').hidden=id!=='closet';$('status').textContent=id==='closet'?'Choose a shell color to customize the robot.':'Robot placed on '+r.name.toLowerCase()+'.';}
function setOutfit(color){shell.material.color.set(color);try{localStorage.setItem('realm-v2-shell',color)}catch{}}
try{const c=localStorage.getItem('realm-v2-shell');if([...$('outfit').options].some(o=>o.value===c)){$('outfit').value=c;setOutfit(c)}}catch{}
$('outfit').onchange=e=>setOutfit(e.target.value);$('destination').onchange=e=>selectRoom(e.target.value);
const ray=new T.Raycaster(),pointer=new T.Vector2();
renderer.domElement.addEventListener('click',e=>{const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pointer,camera);const candidates=[...floors,...groups.structure.children.filter(m=>!floors.includes(m)),...(groups.furniture.visible?groups.furniture.children:[]),...(groups.walls.visible?groups.walls.children:[])];const hit=ray.intersectObjects(candidates,true)[0];if(!hit)return;if(hit.object.userData.action==='wardrobe'){selectRoom('closet');return}const id=hit.object.userData.room;if(id)selectRoom(id,hit.point);});
for(const key of ['furniture','walls','labels'])$(key).onchange=e=>groups[key].visible=e.target.checked;
$('quality').onchange=e=>{quality=Number(e.target.value);view()};$('rotate').onclick=()=>{azimuth+=Math.PI/2;view()};$('reset').onclick=()=>{azimuth=Math.PI/4;zoom=1;view()};$('zoomIn').onclick=()=>{zoom=Math.min(2.2,zoom*1.2);view()};$('zoomOut').onclick=()=>{zoom=Math.max(.55,zoom/1.2);view()};addEventListener('resize',view);
selectRoom('hall');view();function frame(){requestAnimationFrame(frame);if(!document.hidden)renderer.render(scene,camera)}frame();

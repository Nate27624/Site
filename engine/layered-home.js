(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),sky=$('layered-sky'),house=$('layered-house'),rails=$('layered-rails'),dome=$('layered-dome'),greenhouse=$('layered-greenhouse'),status=$('layered-status'),select=$('layered-house-select');
const version='?v=42',urls={raw:'assets/layered/raw.webp'+version,house:'assets/layered/house.webp'+version,previous:'assets/layered/previous.webp'+version};let ticket=0,loadedHouse=null,domeReady=false,greenhouseReady=false,houseError=false,skyError=false,cutoutReady=false;
const furniture=[{"id":"rug","width":490,"height":159},{"id":"sofa","width":520,"height":203},{"id":"coffee-table","width":300,"height":216},{"id":"workstation","width":953,"height":406},{"id":"desk-monitors","width":771,"height":287},{"id":"desk-chair","width":279,"height":384},{"id":"potted-plant","width":89,"height":100},{"id":"blossom-tree","width":260,"height":241},{"id":"koi-pond","width":330,"height":230},{"id":"stair-rail-left","width":190,"height":236},{"id":"stair-rail-right","width":150,"height":211},{"id":"terrace-fence","width":648,"height":269},{"id":"rocket","width":473,"height":166}].map(f=>({...f,im:$('layered-'+f.id),toggle:$('layered-'+f.id+'-toggle'),ready:false}));
async function decode(src){const candidate=new Image();candidate.src=src;await candidate.decode();if(candidate.naturalWidth!==1344||candidate.naturalHeight!==756)throw Error('Unexpected scene dimensions');return src}
async function load(im,src){im.src=await decode(src)}
function visibility(){const selected=select.value,raw=loadedHouse==='raw';stage.classList.toggle('raw-foundation',raw);sky.hidden=!$('layered-sky-toggle').checked;house.hidden=selected==='none'||!loadedHouse||loadedHouse!==selected;rails.hidden=!$('layered-rails-toggle').checked||house.hidden||raw&&furniture.some(f=>f.id.startsWith('stair-rail-')&&f.ready&&f.toggle.checked);rails.style.opacity=Number($('layered-opacity').value)/100;const active=domeReady&&!house.hidden&&(raw||loadedHouse==='house'&&cutoutReady)&&$('layered-dome-toggle').checked;house.classList.toggle('dome-cutout',active&&!raw);dome.hidden=!active;greenhouse.hidden=!(greenhouseReady&&raw&&!house.hidden&&$('layered-greenhouse-toggle').checked);for(const f of furniture)f.im.hidden=!(f.ready&&raw&&!house.hidden&&f.toggle.checked)}
function report(){if(houseError||skyError)return;status.textContent=select.value==='none'?'Architecture hidden':loadedHouse==='raw'?'Raw architecture · '+(greenhouseReady?'observatory and greenhouse':'observatory · greenhouse loading')+' · '+furniture.filter(f=>f.ready).length+'/'+furniture.length+' scene object layers · v43':'Earlier architecture · preview'}
async function selectHouse(){const selected=select.value,t=++ticket;visibility();if(selected==='none'){report();return}try{const src=await decode(urls[selected]);if(t!==ticket)return;house.src=src;loadedHouse=selected;stage.dataset.foundation=selected;houseError=false;visibility();report()}catch(e){if(t===ticket){houseError=true;status.textContent='Could not load selected house: '+e.message;visibility()}}}
for(const id of ['layered-sky-toggle','layered-rails-toggle','layered-opacity','layered-dome-toggle','layered-greenhouse-toggle'])$(id).addEventListener('input',visibility);select.addEventListener('change',selectHouse);for(const f of furniture){f.toggle.checked=true;f.toggle.addEventListener('input',visibility)}
// Explicit default on every new navigation: do not inherit a browser-restored older shell.
select.value='raw';$('layered-dome-toggle').checked=true;$('layered-greenhouse-toggle').checked=true;$('layered-rails-toggle').checked=false;selectHouse();
load(sky,sky.dataset.src+version).then(visibility).catch(e=>{skyError=true;status.textContent='Sky load failed: '+e.message});
load(rails,rails.dataset.src+version).then(visibility).catch(()=>{$('layered-rails-toggle').disabled=true});
load(dome,dome.dataset.src+version).then(()=>{domeReady=true;visibility();report()}).catch(()=>{$('layered-dome-toggle').checked=false;$('layered-dome-toggle').disabled=true;visibility();report()});
load(greenhouse,greenhouse.dataset.src+version).then(()=>{greenhouseReady=true;visibility();report()}).catch(()=>{$('layered-greenhouse-toggle').checked=false;$('layered-greenhouse-toggle').disabled=true;visibility();status.textContent='Greenhouse asset unavailable'});
for(const f of furniture){const candidate=new Image();candidate.src=f.im.dataset.src+version;candidate.decode().then(()=>{if(candidate.naturalWidth!==f.width||candidate.naturalHeight!==f.height)throw Error('Unexpected sprite dimensions');f.im.src=f.im.dataset.src+version;f.ready=true;visibility();report()}).catch(()=>{f.toggle.checked=false;f.toggle.disabled=true;visibility();report()})}
decode('assets/layered/observatory-cutout.svg'+version).then(()=>{cutoutReady=true;visibility()}).catch(()=>{cutoutReady=false;visibility()});
// Blossom clusters pivot at their own branch joints. Keep the original
// image element so editor bounds, occlusion and shadow sampling stay aligned.
const tree=$('layered-blossom-tree'),treeMotion=$('layered-tree-sway-toggle'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const swayFrameCount=144,swayFrameMs=1000/20;
let treeFrames=[],treeTimer=null,treeStep=0,treeStart=0;
function showTreeFrame(index){
 const url=treeFrames[index];if(!url)return;
 if(tree.getAttribute('src')!==url)tree.src=url;
 tree.dataset.swayFrame=String(index);
}
function stopTreeSway(){if(treeTimer!==null)cancelAnimationFrame(treeTimer);treeTimer=null;tree.dataset.swayPlaying='false'}
function syncTreeSway(){
 if(!treeFrames.length||tree.hidden||document.hidden||stage.classList.contains('layout-editing')){stopTreeSway();return}
 if(!treeMotion.checked||reducedMotion.matches){stopTreeSway();treeStep=0;tree.src=tree.dataset.src+version;tree.dataset.swayFrame="0";return}
 if(treeTimer!==null)return;
 showTreeFrame(treeStep);tree.dataset.swayPlaying='true';
 treeStart=performance.now()-treeStep*swayFrameMs;
 function tick(now){
  const step=Math.floor(Math.max(0,now-treeStart)/swayFrameMs)%swayFrameCount;
  if(step!==treeStep){treeStep=step;showTreeFrame(step)}
  treeTimer=requestAnimationFrame(tick);
 }
 treeTimer=requestAnimationFrame(tick);
}
function treeCanvas(){
 const c=document.createElement('canvas');c.width=260;c.height=241;
 return c.getContext('2d');
}
// Elliptical blossom groups, branch attachment and maximum angle in radians.
const blossomGroups=[
 [17,116,48,30,71,122,.043],
 [57,144,20,19,71,129,.063],
 [54,71,37,32,89,99,.044],
 [87,45,32,29,109,84,.041],
 [117,19,34,33,132,66,.038],
 [166,12,44,34,153,63,.035],
 [203,23,32,29,179,59,.041],
 [239,61,36,25,203,87,.042],
 [245,96,32,24,207,101,.048],
 [195,120,31,19,169,116,.044],
 [163,86,24,22,143,104,.038],
 [87,94,22,17,102,114,.035]
];
function separateBlossoms(original,base){
 base.drawImage(original,0,0);
 return blossomGroups.map(([x,y,rx,ry,px,py,angle],i)=>{
  const layer=treeCanvas();
  layer.drawImage(original,0,0);
  // Leave a narrow overlap at the seam so a turning twig never opens a gap.
  function mask(ctx,op,inner,outer){
   ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
   const fade=ctx.createRadialGradient(0,0,inner,0,0,outer);
   fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');
   ctx.globalCompositeOperation=op;ctx.fillStyle=fade;ctx.fillRect(-20,-20,40,40);
   ctx.restore();
  }
  mask(layer,'destination-in',.78,1.04);
  mask(base,'destination-out',.58,.77);
  return {sprite:layer.canvas,px,py,angle,delay:x/280+i%3*.14,phase:i*2.4};
 });
}
function drawBreeze(g,base,groups,t){
 g.clearRect(0,0,260,241);g.drawImage(base.canvas,0,0);
 for(const {sprite,px,py,angle,delay,phase} of groups){
  const u=t-delay;
  const gust=.66+.34*Math.sin(u);
  const bend=gust*(.66*Math.sin(2*u)+.23*Math.sin(3*u+phase)+.11*Math.sin(5*u+phase));
  g.save();g.translate(px,py);g.rotate(angle*bend);g.drawImage(sprite,-px,-py);g.restore();
 }
}
async function prepareTreeSway(){
 const urls=[];
 try{
  const original=new Image();original.src=tree.dataset.src+version;await original.decode();
  const base=treeCanvas(),g=treeCanvas(),groups=separateBlossoms(original,base);
  for(let i=0;i<swayFrameCount;i++){
   drawBreeze(g,base,groups,i*2*Math.PI/swayFrameCount);
   const blob=await new Promise(resolve=>g.canvas.toBlob(resolve,'image/png'));
   if(!blob)throw Error('Frame conversion failed');
   urls.push(URL.createObjectURL(blob));
  }
  await Promise.all(urls.map(async url=>{const im=new Image();im.src=url;await im.decode()}));
  treeFrames=urls;tree.dataset.swayFrameCount=String(swayFrameCount);tree.dataset.swayReady='true';syncTreeSway();
 }catch(e){for(const url of urls)URL.revokeObjectURL(url);tree.dataset.swayReady='false';treeMotion.checked=false;treeMotion.disabled=true;stopTreeSway()}
}
new MutationObserver(syncTreeSway).observe(tree,{attributes:true,attributeFilter:['hidden']});
treeMotion.addEventListener('input',syncTreeSway);reducedMotion.addEventListener('change',syncTreeSway);
document.addEventListener('visibilitychange',syncTreeSway);stage.addEventListener('layered-edit-mode',syncTreeSway);
prepareTreeSway();
const pause=$('pause');if(pause&&pause.getAttribute('aria-pressed')==='false')pause.click();
})();
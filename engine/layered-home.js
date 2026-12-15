(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),sky=$('layered-sky'),house=$('layered-house'),rails=$('layered-rails'),dome=$('layered-dome'),greenhouse=$('layered-greenhouse'),status=$('layered-status'),select=$('layered-house-select');
const version='?v=41',urls={raw:'assets/layered/raw.webp'+version,house:'assets/layered/house.webp'+version,previous:'assets/layered/previous.webp'+version};let ticket=0,loadedHouse=null,domeReady=false,greenhouseReady=false,houseError=false,skyError=false,cutoutReady=false;
const furniture=[{"id":"rug","width":490,"height":159},{"id":"sofa","width":520,"height":203},{"id":"coffee-table","width":300,"height":216},{"id":"workstation","width":953,"height":406},{"id":"desk-monitors","width":771,"height":287},{"id":"desk-chair","width":279,"height":384},{"id":"potted-plant","width":89,"height":100},{"id":"blossom-tree","width":260,"height":241},{"id":"koi-pond","width":330,"height":230},{"id":"stair-rail-left","width":190,"height":236},{"id":"stair-rail-right","width":150,"height":211},{"id":"terrace-fence","width":648,"height":269},{"id":"rocket","width":473,"height":166}].map(f=>({...f,im:$('layered-'+f.id),toggle:$('layered-'+f.id+'-toggle'),ready:false}));
async function decode(src){const candidate=new Image();candidate.src=src;await candidate.decode();if(candidate.naturalWidth!==1344||candidate.naturalHeight!==756)throw Error('Unexpected scene dimensions');return src}
async function load(im,src){im.src=await decode(src)}
function visibility(){const selected=select.value,raw=loadedHouse==='raw';stage.classList.toggle('raw-foundation',raw);sky.hidden=!$('layered-sky-toggle').checked;house.hidden=selected==='none'||!loadedHouse||loadedHouse!==selected;rails.hidden=!$('layered-rails-toggle').checked||house.hidden||raw&&furniture.some(f=>f.id.startsWith('stair-rail-')&&f.ready&&f.toggle.checked);rails.style.opacity=Number($('layered-opacity').value)/100;const active=domeReady&&!house.hidden&&(raw||loadedHouse==='house'&&cutoutReady)&&$('layered-dome-toggle').checked;house.classList.toggle('dome-cutout',active&&!raw);dome.hidden=!active;greenhouse.hidden=!(greenhouseReady&&raw&&!house.hidden&&$('layered-greenhouse-toggle').checked);for(const f of furniture)f.im.hidden=!(f.ready&&raw&&!house.hidden&&f.toggle.checked)}
function report(){if(houseError||skyError)return;status.textContent=select.value==='none'?'Architecture hidden':loadedHouse==='raw'?'Raw architecture · '+(greenhouseReady?'observatory and greenhouse':'observatory · greenhouse loading')+' · '+furniture.filter(f=>f.ready).length+'/'+furniture.length+' scene object layers · v41':'Earlier architecture · preview'}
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
// 43 motion-interpolated frames derived from the eight supplied poses, sharing the fixed
// trunk/root anchor and the original editor rectangle. Decode once, then
// reuse frame URLs so the existing alpha-shadow receiver follows the art.
const tree=$('layered-blossom-tree'),treeMotion=$('layered-tree-sway-toggle'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const swayFrameCount=43,swayFrameMs=60;
const swaySequence=[...Array.from({length:swayFrameCount},(_,i)=>i),...Array.from({length:swayFrameCount-2},(_,i)=>swayFrameCount-2-i)];
let treeFrames=[],treeTimer=null,treeStep=0,treeStart=0;
function showTreeFrame(index){
 const url=treeFrames[index];if(!url)return;
 if(tree.getAttribute('src')!==url)tree.src=url;
 tree.dataset.swayFrame=String(index);
}
function stopTreeSway(){if(treeTimer!==null)cancelAnimationFrame(treeTimer);treeTimer=null;tree.dataset.swayPlaying='false'}
function syncTreeSway(){
 if(!treeFrames.length||tree.hidden||document.hidden||stage.classList.contains('layout-editing')){stopTreeSway();return}
 if(!treeMotion.checked||reducedMotion.matches){stopTreeSway();treeStep=0;showTreeFrame(0);return}
 if(treeTimer!==null)return;
 showTreeFrame(swaySequence[treeStep]);tree.dataset.swayPlaying='true';
 treeStart=performance.now()-treeStep*swayFrameMs;
 function tick(now){
  const step=Math.floor(Math.max(0,now-treeStart)/swayFrameMs)%swaySequence.length;
  if(step!==treeStep){treeStep=step;showTreeFrame(swaySequence[step])}
  treeTimer=requestAnimationFrame(tick);
 }
 treeTimer=requestAnimationFrame(tick);
}
async function prepareTreeSway(){
 const urls=[];
 try{
  const sheet=new Image();sheet.src='assets/layered/blossom-sway-smooth-v41.webp'+version;await sheet.decode();
  if(sheet.naturalWidth!==1904||sheet.naturalHeight!==1792)throw Error('Unexpected sway sheet dimensions');
  const c=document.createElement('canvas');c.width=260;c.height=241;const g=c.getContext('2d');
  if(!g)throw Error('Canvas unavailable');
  let base=null;
  for(let i=0;i<swayFrameCount;i++){
   g.clearRect(0,0,260,241);g.drawImage(sheet,(i%7)*272,Math.floor(i/7)*256,260,241,0,0,260,241);
   // Lock decoded RGB as well as alpha, avoiding tiny codec differences.
   if(i===0)base=g.getImageData(0,195,260,46);else g.putImageData(base,0,195);
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('Frame conversion failed');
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
(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),sky=$('layered-sky'),house=$('layered-house'),rails=$('layered-rails'),dome=$('layered-dome'),status=$('layered-status'),select=$('layered-house-select');
const version='?v=15',urls={raw:'assets/layered/raw.webp'+version,house:'assets/layered/house.webp'+version,previous:'assets/layered/previous.webp'+version};let ticket=0,loadedHouse=null,domeReady=false,houseError=false,skyError=false,cutoutReady=false;
async function decode(src){const candidate=new Image();candidate.src=src;await candidate.decode();if(candidate.naturalWidth!==1344||candidate.naturalHeight!==756)throw Error('Unexpected scene dimensions');return src}
async function load(im,src){im.src=await decode(src)}
function visibility(){const selected=select.value,raw=loadedHouse==='raw';stage.classList.toggle('raw-foundation',raw);sky.hidden=!$('layered-sky-toggle').checked;house.hidden=selected==='none'||!loadedHouse||loadedHouse!==selected;rails.hidden=!$('layered-rails-toggle').checked||house.hidden;rails.style.opacity=Number($('layered-opacity').value)/100;const active=domeReady&&!house.hidden&&(raw||loadedHouse==='house'&&cutoutReady)&&$('layered-dome-toggle').checked;house.classList.toggle('dome-cutout',active&&!raw);dome.hidden=!active}
function report(){if(houseError||skyError)return;status.textContent=select.value==='none'?'Architecture hidden':loadedHouse==='raw'?'Raw architecture · aligned observatory · v15':'Earlier architecture · preview'}
async function selectHouse(){const selected=select.value,t=++ticket;visibility();if(selected==='none'){report();return}try{const src=await decode(urls[selected]);if(t!==ticket)return;house.src=src;loadedHouse=selected;stage.dataset.foundation=selected;houseError=false;visibility();report()}catch(e){if(t===ticket){houseError=true;status.textContent='Could not load selected house: '+e.message;visibility()}}}
for(const id of ['layered-sky-toggle','layered-rails-toggle','layered-opacity','layered-dome-toggle'])$(id).addEventListener('input',visibility);select.addEventListener('change',selectHouse);
// Explicit default on every new navigation: do not inherit a browser-restored older shell.
select.value='raw';$('layered-dome-toggle').checked=true;$('layered-rails-toggle').checked=false;selectHouse();
load(sky,sky.dataset.src+version).then(visibility).catch(e=>{skyError=true;status.textContent='Sky load failed: '+e.message});
load(rails,rails.dataset.src+version).then(visibility).catch(()=>{$('layered-rails-toggle').disabled=true});
load(dome,dome.dataset.src+version).then(()=>{domeReady=true;visibility();report()}).catch(()=>{$('layered-dome-toggle').checked=false;$('layered-dome-toggle').disabled=true;visibility();report()});
decode('assets/layered/observatory-cutout.svg'+version).then(()=>{cutoutReady=true;visibility()}).catch(()=>{cutoutReady=false;visibility()});
const pause=$('pause');if(pause&&pause.getAttribute('aria-pressed')==='false')pause.click();
})();
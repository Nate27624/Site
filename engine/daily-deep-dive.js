(()=>{
const stage=document.getElementById('layered-stage');
if(!stage)return;
const host=document.createElement('div');host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:2147483647';document.body.append(host);host.id='daily-deep-dive';host.style.position='fixed';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
:host{font:14px Georgia,serif}button,a{font:inherit;cursor:pointer;color:#e9ffff}button{pointer-events:auto}.trigger{position:absolute;left:3%;top:72%;width:29%;height:27%;border:0;background:transparent;border-radius:50%;outline-offset:4px}.trigger:hover,.trigger:focus-visible{box-shadow:0 0 18px #a9faff99,inset 0 0 14px #8be9ff55}.panel{position:absolute;left:8%;bottom:12%;width:min(280px,75%);padding:16px;border:1px solid #8edee0;border-radius:22px 22px 28px 28px;background:linear-gradient(145deg,#183e50f5,#102b46f5);box-shadow:0 8px 30px #081b35aa,inset 0 1px #b4ffff88;pointer-events:auto;color:#e9ffff}.panel[hidden]{display:none}h2{font-size:19px;margin:0 0 12px;font-weight:normal;color:#c8ffff}nav{display:grid;grid-template-columns:1fr 1fr;gap:8px}a{flex:1;text-align:center;text-decoration:none;padding:12px 5px;border-radius:50% 50% 42% 42%;border:1px solid #76c6d5;background:radial-gradient(ellipse at 30% 20%,#477e91,#16445f);box-shadow:inset 0 2px 5px #b5faff55}a:hover,a:focus-visible{background:#397c91;transform:translateY(-2px)}.close{float:right;border:0;background:none;font-size:18px}.splash{position:absolute;left:17%;top:85%;width:0;height:0;pointer-events:none}.splash i{position:absolute;width:8px;height:8px;border-radius:50%;background:#b9ffff;box-shadow:0 0 6px #6eeaff;animation:splash .65s ease-out both}.ring{position:absolute;border:2px solid #b9ffff;border-radius:50%;width:60px;height:20px;left:-30px;top:-10px;animation:ring .65s ease-out both}@keyframes splash{from{transform:translate(0,0);opacity:1}to{transform:translate(var(--x),var(--y));opacity:0}}@keyframes ring{from{transform:scale(.2);opacity:1}to{transform:scale(2);opacity:0}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style><button class="trigger" aria-label="Enter Daily Deep Dive" title="Dive in"></button><section class="panel" hidden aria-label="Daily Deep Dive"><button class="close" aria-label="Return to house">×</button><h2>Daily Deep Dive</h2><nav><a href="https://krillion.io/" target="_blank" rel="noopener noreferrer">Krillion</a><a href="https://worldle.teuteuf.fr/" target="_blank" rel="noopener noreferrer">Worldle</a><a href="https://globle-game.com/" target="_blank" rel="noopener noreferrer">Globle</a><a href="https://marioheardle.com/" target="_blank" rel="noopener noreferrer">Mario Heardle</a></nav></section><div class="splash"></div>`;
const trigger=root.querySelector('.trigger'),panel=root.querySelector('.panel'),splash=root.querySelector('.splash');let timer,animation;
function close(){clearTimeout(timer);panel.hidden=true;trigger.setAttribute('aria-expanded','false');animation?.cancel();splash.replaceChildren()}
trigger.setAttribute('aria-expanded','false');
function align(){const b=stage.getBoundingClientRect();Object.assign(host.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',right:'auto',bottom:'auto'});}
align();new ResizeObserver(align).observe(stage);window.addEventListener('resize',align);window.addEventListener('scroll',align,true);
function openDive(e){e.stopPropagation();if(!panel.hidden){close();return}clearTimeout(timer);panel.hidden=false;trigger.setAttribute('aria-expanded','true');const player=document.getElementById('layered-player');const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(player&&!player.hidden&&!reduced&&player.animate){try{animation=player.animate([{translate:'0 0',scale:'1'},{translate:'0 -35px',scale:'.85',offset:.38},{translate:'0 12px',scale:'.2',opacity:0}],{duration:440,easing:'ease-in-out'});}catch(err){console.warn('Dive animation unavailable',err);}}
timer=setTimeout(()=>{if(!reduced){for(let i=0;i<12;i++){const p=document.createElement('i');p.style.setProperty('--x',((i-5.5)*9)+'px');p.style.setProperty('--y',(-18-25*Math.sin(i*Math.PI/11))+'px');splash.append(p)}const ring=document.createElement('b');ring.className='ring';splash.append(ring);setTimeout(()=>splash.replaceChildren(),700)}panel.hidden=false;trigger.setAttribute('aria-expanded','true')},reduced?0:440);
}
trigger.addEventListener('click',openDive);
// Capture the actual waterfall bounds, including the portion extending below the stage.
document.addEventListener('pointerup',e=>{
 if(e.composedPath().includes(host))return;
 const water=document.getElementById('layered-spillway'),pond=document.getElementById('layered-koi-pond');
 const hit=el=>{if(!el||el.hidden)return false;const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom};
 const b=stage.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
 if(hit(water)||hit(pond)||(x>=0&&x<=.34&&y>=.68&&y<=1.35))openDive(e);
},true);
panel.querySelector('.close').onclick=close;panel.addEventListener('click',e=>e.stopPropagation());document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});document.addEventListener('pointerdown',e=>{if(!e.composedPath().includes(host))close()},true);
})();
(()=>{
'use strict';
if(!document.documentElement.classList.contains('layered-home'))return;
const stage=document.getElementById('layered-stage');
if(!stage||document.getElementById('daily-deep-dive'))return;

const games=[
 ['krill','Krillion','Find the rare answer','https://krillion.io/',
  '<path d="M5 15c0-4 5-8 10-7 4 1 5 5 2 7-2 2-6 3-8 1m8-2 4 2-2 4h-5m-2-9-3 4m-2-7L4 5m6 3V4"/><circle cx="8" cy="11" r=".8" fill="currentColor"/>'],
 ['map','Worldle','Guess the silhouette','https://worldle.teuteuf.fr/',
  '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zm6-2v14m6-12v14"/><path d="m5 10 2 1m5-1 1 3m4 0 2-3"/>'],
 ['globe','Globle','Follow the warmer guesses','https://globle-game.com/',
  '<circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="3.7" ry="8"/><path d="M4 12h16M6 8h12M6 16h12"/>'],
 ['note','Mario Heardle','Name that Mario tune','https://ninjigalaxy.github.io/mario-heardle/',
  '<path d="M9 17V6l11-2v11m-11-5 11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>']
];
const host=document.createElement('div');
host.id='daily-deep-dive';
host.style.cssText='position:absolute;inset:0;z-index:2147483647;pointer-events:none';
stage.append(host);
const shadow=host.attachShadow({mode:'open'});
const ripples='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3c-2 3-4 5-4 7a4 4 0 0 0 8 0c0-2-2-4-4-7ZM6 14c-2 1-3 2-3 3 0 2 4 3 9 3s9-1 9-3c0-1-1-2-3-3m-11 2c1 1 3 1 5 1s4 0 5-1"/></svg>';
shadow.innerHTML=`<style>
 :host{--cream:#fff2cd;--aqua:#b4eee7;color:var(--cream);font:500 14px/1.4 system-ui,sans-serif}
 *,*::after,*::before{box-sizing:border-box}
 [hidden]{display:none!important}
 button,a{font:inherit;cursor:pointer}
 button:focus-visible,a:focus-visible{outline:2px solid #ddfff1;outline-offset:3px}
 .trigger{pointer-events:auto;position:absolute;left:9.5%;top:89.3%;width:12.1%;height:21.4%;
  min-height:44px;min-width:44px;transform:translate(-50%,-50%);border:0;border-radius:45%;
  color:var(--cream);background:transparent;display:grid;place-items:center;padding:0;touch-action:manipulation}
 .tail{position:absolute;left:3.45%;top:100%;width:12.1%;height:max(0px,calc(50dvh - 50%));pointer-events:auto;cursor:pointer;touch-action:manipulation}
 .trigger span{display:inline-flex;align-items:center;gap:5px;border:1px solid #70afa5;border-radius:7px;background:#17333bef;
  box-shadow:0 2px 0 #091e2c,0 4px 13px #142133a0,inset 0 1px #bad9bc28;padding:3px 8px;font-size:clamp(9px,1.18vw,13px);
  font-weight:700;white-space:nowrap;transition:background-color .18s,transform .18s,color .18s}
 .trigger svg{width:1.22em;height:1.22em;color:#a9f6e8}
 .trigger:hover span,.trigger:focus-visible span,.trigger[aria-expanded="true"] span{background:#255358;color:#fffcee;transform:translateY(-2px)}
 .splash{position:absolute;z-index:1;pointer-events:none;width:0;height:0}
 .crest{position:absolute;left:-52px;top:-41px;width:104px;height:54px;overflow:visible;transform-origin:50% 81%;
  filter:drop-shadow(0 0 7px #5bdede80);animation:crest .54s ease-out both}
 .ring,.drop{position:absolute;display:block;pointer-events:none}
 .ring{width:66px;height:20px;left:-33px;top:-10px;border:2px solid #c5fff2;border-radius:50%;animation:ripple .64s .05s ease-out both}
 .ring.echo{scale:.66;animation-delay:.13s;border-color:#6addd6}
 .drop{width:var(--size);height:calc(var(--size)*1.4);border-radius:65% 30% 65% 45%;background:linear-gradient(#effff5,#66d5d7);
  animation:drop .58s ease-out both}
 @keyframes crest{0%{opacity:0;transform:translateY(9px) scale(.1,.25)}25%{opacity:1}65%{opacity:.72}100%{opacity:0;transform:translateY(-8px) scale(1.3,.82)}}
 @keyframes ripple{0%{opacity:.92;transform:scale(.2)}100%{opacity:0;transform:scale(2.2,1.9)}}
 @keyframes drop{0%{opacity:1;transform:translate(0,0) scale(.6)}48%{opacity:.94;transform:translate(var(--x),var(--lift)) scale(1)}100%{opacity:0;transform:translate(var(--drift),5px) scale(.35)}}
 dialog{pointer-events:auto;position:fixed;inset:auto auto var(--bottom,1.25rem) var(--left,1.25rem);margin:0;
  width:min(454px,calc(100vw - 28px));max-width:none;max-height:calc(100dvh - 32px);overflow:auto;color:var(--cream);
  padding:21px;border:1px solid #78a99a;border-radius:17px;
  background:radial-gradient(ellipse at 10% 0%,#2c666657,transparent 56%),linear-gradient(160deg,#1b4348,#142937 64%,#1f303a);
  box-shadow:0 20px 52px #070d25ba,inset 0 0 0 3px #21383b,inset 0 0 0 4px #9bc0b237}
 dialog[open]{animation:resurface .32s cubic-bezier(.17,.7,.25,1) both}
 dialog::backdrop{background:#09162472}
 @keyframes resurface{from{transform:translateY(13px) scale(.97);opacity:0}to{transform:translateY(0) scale(1);opacity:1}}
 header{position:relative;display:flex;align-items:center;gap:10px;padding:0 44px 11px 0;border-bottom:1px solid #9ebcaa43}
 header>span{display:grid;place-items:center;width:36px;height:36px;flex:none;border:1px solid #85b6aa;border-radius:10px;background:#284d51;color:#c2efe4}
 header svg{width:24px;height:24px}
 h2{margin:0;font:600 clamp(24px,4.2vw,31px)/1 Georgia,serif;letter-spacing:.2px;color:#fff1cb}
 header p{color:#c5ddd6;font-size:12px;margin:5px 0 0}
 .close{position:absolute;right:-5px;top:-5px;display:grid;place-items:center;width:44px;height:44px;background:#203940;
  border:1px solid #85aaa085;border-radius:9px;color:#e7eed7;font-size:25px;line-height:1}
 .close:hover{background:#325653}
 nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:11px}
 .game{display:flex;align-items:center;gap:8px;min-height:60px;padding:7px;text-decoration:none;color:#fff2cd;
  border:1px solid #7aa59f70;border-radius:9px;background:linear-gradient(145deg,#295056,#203941);
  box-shadow:inset 0 1px #dae6d425;transition:transform .15s,background-color .15s,border-color .15s}
 .game:hover,.game:focus-visible{border-color:#b1d6c4;background:#315b5e;transform:translateY(-1px)}
 .glyph{width:30px;height:30px;display:grid;place-items:center;flex:none;border:1px solid #bed6c261;border-radius:7px;color:#b8ece1;background:#18383f}
 .glyph svg{width:20px;height:20px;stroke-width:1.45;stroke-linejoin:round;stroke-linecap:round}
 .krill .glyph{color:#ffd39e}.globe .glyph{color:#dbe5af}.note .glyph{color:#fdbda5}
 strong,small{display:block}strong{font-size:13px;line-height:1.12}small{font-size:10px;color:#c1cfc9;line-height:1.17;margin-top:4px}
 @media(max-width:600px){dialog{inset:auto 0 max(14px,env(safe-area-inset-bottom)) 0;margin-inline:auto;padding:15px}}
 @media(max-width:355px){nav{gap:5px}.glyph{width:25px;height:25px}.game{gap:5px;padding:5px}}
 @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
 </style>
 <button class="trigger" type="button" aria-label="Open Daily Dive at the waterfall" aria-expanded="false" aria-haspopup="dialog" aria-controls="dive-menu"><span>${ripples} Daily Dive</span></button>
 <div class="tail" aria-hidden="true"></div><div class="splash" aria-hidden="true"></div>
 <dialog id="dive-menu" aria-labelledby="dive-title">
  <header><span>${ripples}</span><div><h2 id="dive-title">Daily Dive</h2><p>Four daily games by the falls</p></div><button type="button" class="close" aria-label="Close Daily Dive" autofocus>×</button></header>
  <nav aria-label="Daily games">${games.map(([kind,name,desc,url,icon])=>`<a class="game ${kind}" href="${url}" target="_blank" rel="noopener noreferrer"><span class="glyph"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor">${icon}</svg></span><span><strong>${name}</strong><small>${desc}</small></span></a>`).join('')}</nav>
 </dialog>`;

const trigger=shadow.querySelector('.trigger'),menu=shadow.querySelector('dialog'),splash=shadow.querySelector('.splash');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let opening=0,splashEnd=0;
function position(){
 const b=trigger.getBoundingClientRect(),stageBounds=stage.getBoundingClientRect();
 const mx=b.left+b.width/2,my=b.top+b.height/2;
 menu.style.setProperty('--left',Math.max(14,Math.min(innerWidth-468,mx-67))+'px');
 menu.style.setProperty('--bottom',Math.max(14,Math.min(innerHeight-286,innerHeight-my+26))+'px');
 splash.style.left=(mx-stageBounds.left)+'px';splash.style.top=(my-stageBounds.top)+'px';
}
function burst(){
 splash.innerHTML='<svg class="crest" viewBox="0 0 104 54" aria-hidden="true"><path d="M3 43Q17 42 17 34 9 26 13 19 23 20 31 34 39 37 43 29 44 23 40 12 39 4 45 2 54 6 55 22 56 35 64 30 69 25 73 13 80 9 83 16 85 23 77 32 76 38 89 35 96 32 102 39 95 45 77 46 66 52 54 51 33 46 19 48Z" fill="#73d9d9" stroke="#d4fff0" stroke-width="2"/><path d="M12 41Q26 39 34 43 43 47 54 43 60 40 71 42 83 43 93 39" fill="none" stroke="#e7fff0" stroke-width="2" stroke-linecap="round"/></svg><i class="ring"></i><i class="ring echo"></i>';
 for(let i=0;i<13;i++){
  const drop=document.createElement('i'),offset=i-6;
  drop.className='drop';
  drop.style.setProperty('--size',(3+i%4)+'px');
  drop.style.setProperty('--x',offset*9+'px');
  drop.style.setProperty('--drift',offset*15+'px');
  drop.style.setProperty('--lift',(-15-34*Math.sin(Math.PI*i/12)-i%3*6)+'px');
  splash.append(drop);
 }
 clearTimeout(splashEnd);splashEnd=setTimeout(()=>splash.replaceChildren(),700);
}
function open(){
 if(menu.open||opening)return;
 position();trigger.setAttribute('aria-expanded','true');
 if(reduce.matches)menu.showModal();
 else{
  burst();
  opening=setTimeout(()=>{opening=0;position();menu.showModal()},210);
 }
}
trigger.addEventListener('click',event=>{event.stopPropagation();open()});
shadow.querySelector('.tail').addEventListener('click',event=>{
 event.stopPropagation();open();
 const r=stage.getBoundingClientRect();
 splash.style.left=(event.clientX-r.left)+'px';splash.style.top=(event.clientY-r.top)+'px';
});
menu.querySelector('button').addEventListener('click',()=>menu.close());
menu.addEventListener('click',event=>{
 event.stopPropagation();
 if(event.target!==menu)return;
 const r=menu.getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)menu.close();
});
menu.addEventListener('close',()=>{
 trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});
 clearTimeout(splashEnd);splash.replaceChildren();
});
trigger.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&opening){
  clearTimeout(opening);opening=0;clearTimeout(splashEnd);splash.replaceChildren();trigger.setAttribute('aria-expanded','false');
 }
});
window.addEventListener('resize',()=>{if(menu.open||opening)position()},{passive:true});
})();

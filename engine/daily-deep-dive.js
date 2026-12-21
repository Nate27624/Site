(()=>{
'use strict';
if(!document.documentElement.classList.contains('layered-home'))return;
const stage=document.getElementById('layered-stage');
if(!stage||document.getElementById('daily-deep-dive'))return;

const games=[
 ['krill','Krillion','https://krillion.io/','krillion.png'],
 ['map','Worldle','https://worldle.teuteuf.fr/','worldle.png'],
 ['globe','Globle','https://globle-game.com/','globle.svg'],
 ['note','Mario Heardle','https://ninjigalaxy.github.io/mario-heardle/','mario-heardle.svg']
];
const host=document.createElement('div');
host.id='daily-deep-dive';
host.style.cssText='position:absolute;inset:0;z-index:2147483647;pointer-events:none';
stage.append(host);
const shadow=host.attachShadow({mode:'open'});
const ripples='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3c-2 3-4 5-4 7a4 4 0 0 0 8 0c0-2-2-4-4-7ZM6 14c-2 1-3 2-3 3 0 2 4 3 9 3s9-1 9-3c0-1-1-2-3-3m-11 2c1 1 3 1 5 1s4 0 5-1"/></svg>';
// Build the frame out of one uneven crown, sweeping sheets and falling droplets.
const surface=`<svg class="water-sheet" viewBox="0 0 460 310" preserveAspectRatio="none" aria-hidden="true" focusable="false">
 <defs>
  <linearGradient id="splash-pool" x1=".1" x2=".65" y1="0" y2="1">
   <stop stop-color="#64c8d4" stop-opacity=".93"/><stop offset=".22" stop-color="#29839c" stop-opacity=".96"/>
   <stop offset=".51" stop-color="#1b526e" stop-opacity=".985"/><stop offset=".84" stop-color="#11364f" stop-opacity=".985"/>
   <stop offset="1" stop-color="#29798c" stop-opacity=".96"/>
  </linearGradient>
  <linearGradient id="splash-rim" x1="0" x2="1" y1=".05" y2=".92">
   <stop stop-color="#7bdee2"/><stop offset=".24" stop-color="#e6fff7"/>
   <stop offset=".51" stop-color="#80d8e5"/><stop offset=".73" stop-color="#bffcef"/><stop offset="1" stop-color="#61aebe"/>
  </linearGradient>
  <linearGradient id="splash-drops" x1=".03" x2=".7" y1="0" y2="1">
   <stop stop-color="#ddfff6"/><stop offset=".38" stop-color="#91e4eb"/><stop offset="1" stop-color="#4098b8"/>
  </linearGradient>
  <path id="splash-outline" d="
   M7 180C15 153 22 119 16 99C12 81 3 74 3 64C4 54 12 57 19 66C33 83 38 79 34 63
   C30 47 16 25 25 12C34 0 45 24 57 35C75 52 92 57 88 36C86 22 93 9 103 11C116 12 112 38 126 49
   C141 62 155 53 166 45C177 37 181 19 193 20C207 22 199 43 214 53C228 63 251 63 274 55
   C299 46 314 33 328 20C342 9 362 2 369 12C376 23 355 30 358 45C360 59 378 51 393 32
   C402 18 417 11 423 20C430 32 410 49 415 64C422 80 437 59 447 64C459 70 447 83 442 98
   C435 118 451 137 451 165C452 183 442 210 452 229C459 243 468 250 456 257C448 263 438 250 431 258
   C422 270 408 282 390 283C369 283 358 278 350 286C345 292 353 298 342 302C330 306 325 295 312 297
   C288 299 273 307 253 302C222 291 212 299 195 301C166 305 158 290 136 291C108 285 85 302 66 287
   C48 271 40 281 30 285C18 290 14 283 22 272C27 264 32 261 26 249C18 233 3 226 4 209
   C6 195 2 195 7 180Z"/>
  <clipPath id="splash-cut"><use href="#splash-outline"/></clipPath>
 </defs>
 <use href="#splash-outline" fill="url(#splash-pool)" stroke="#153b54" stroke-width="4" vector-effect="non-scaling-stroke"/>
 <use href="#splash-outline" fill="none" stroke="url(#splash-rim)" stroke-width="1.55" vector-effect="non-scaling-stroke"/>
 <g clip-path="url(#splash-cut)" fill="none" stroke-linecap="round">
  <path d="M20 24C26 36 31 60 48 73C75 94 93 67 89 46M97 21C103 39 98 52 118 64C141 76 175 58 187 32M321 30C303 49 280 62 258 66M359 16C341 30 332 57 357 64C379 70 397 45 411 24M442 75C427 87 427 99 437 126" stroke="#dcfff5" stroke-width="2.4" opacity=".83"/>
  <path d="M-8 106C22 113 46 86 58 85C83 86 97 79 113 73C146 80 162 69 189 59S226 76 262 76 329 61 351 68 403 70 437 95 465 103 470 97" stroke="#b4faff" stroke-width="3.6" opacity=".34"/>
  <path d="M18 144C22 125 31 117 44 114M25 190C20 212 31 250 64 264M418 143C428 171 419 182 427 193M418 253C400 274 386 267 369 269" stroke="#b4f5ec" stroke-width="2" opacity=".47"/>
  <path d="M-8 238C31 261 51 259 81 271S124 282 157 276S222 277 255 286S300 282 320 282S373 263 397 267S432 260 466 230" stroke="#70cee1" stroke-width="6.2" opacity=".33"/>
  <path d="M19 256C42 266 71 273 100 280S147 279 165 282S193 291 224 286S260 294 300 291S354 276 383 279S421 264 440 251" stroke="#c7fff5" stroke-width="1.6" opacity=".56"/>
 </g>
 <g class="splash-spray" fill="url(#splash-drops)" stroke="#c9fff3" stroke-width="1.08">
  <path d="M62 22C51 16 41 2 48-4C55-9 64 3 66 15C68 20 67 23 62 22Z"/>
  <path d="M76 11C68 8 65-3 70-5C75-7 81 2 80 8C80 11 78 12 76 11Z" opacity=".75"/>
  <path d="M8 45C2 43-3 34 1 31C6 29 13 38 12 42C12 45 10 46 8 45Z"/>
  <path d="M295 25C291 21 300 9 311 6C321 3 323 9 315 14C307 18 300 28 295 25Z"/>
  <path d="M397 7C394 3 402-5 411-7C417-8 418-4 413 0C407 4 400 11 397 7Z" opacity=".84"/>
  <path d="M442 46C441 41 450 31 458 32C463 32 464 37 459 39C452 42 444 52 442 46Z"/>
  <path d="M454 274C456 267 465 262 468 268C471 273 460 280 455 279C453 279 453 277 454 274Z" opacity=".85"/>
  <path d="M77 306C70 306 67 311 70 314C74 318 81 312 83 309C84 307 81 306 77 306Z" opacity=".7"/>
  <circle cx="119" cy="23" r="2.7" opacity=".76"/><circle cx="430" cy="8" r="3" opacity=".78"/>
  <circle cx="7" cy="266" r="2.4" opacity=".8"/><circle cx="440" cy="295" r="2.2" opacity=".74"/>
 </g>
</svg>`;
shadow.innerHTML=`<style>
 :host,*{-webkit-user-select:none;user-select:none}
 :host{--cream:#fff2cd;--aqua:#b4eee7;color:var(--cream);font:500 14px/1.4 system-ui,sans-serif}
 *,*::after,*::before{box-sizing:border-box}
 [hidden]{display:none!important}
 button,a{font:inherit;cursor:pointer}
 button:focus-visible,a:focus-visible{outline:2px solid #ddfff1;outline-offset:3px}
 .trigger{pointer-events:auto;position:absolute;left:9.5%;top:89.3%;width:12.1%;height:21.4%;
  min-height:44px;min-width:44px;transform:translate(-50%,-50%);border:0;border-radius:45%;
  color:var(--cream);background:transparent;display:grid;place-items:center;padding:0;touch-action:manipulation}
 .tail{position:absolute;left:3.45%;top:100%;width:12.1%;height:max(0px,calc(50dvh - 50%));pointer-events:auto;cursor:pointer;touch-action:manipulation}
 .trigger span{position:relative;display:grid;justify-items:center;gap:0;color:#e4fff9;
  opacity:.62;transition:opacity .2s,transform .2s;text-shadow:0 1px 3px #143c77,0 0 5px #143c77;
  letter-spacing:.065em;font-size:clamp(9px,1.05vw,12px);font-weight:650;line-height:1.06;white-space:nowrap}
 .trigger:focus-visible{outline:none}
 .trigger:focus-visible span{text-decoration:underline;text-underline-offset:3px}
 .trigger svg{width:1.5em;height:1.5em;color:#d2fff6}
 .trigger:hover span,.trigger:focus-visible span,.trigger[aria-expanded="true"] span{opacity:1;transform:translateY(-2px)}
 dialog{pointer-events:auto;position:fixed;inset:auto auto var(--bottom,1.25rem) var(--left,1.25rem);margin:0;
  isolation:isolate;width:min(478px,calc(100vw - 18px));max-width:none;max-height:none;
  overflow:visible;color:#eafff9;padding:0;border:none;background:transparent}
 .scene-spray{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0}
 .scene-drop,.scene-ripple{position:absolute;display:block;opacity:0;left:var(--x);top:var(--y)}
 .scene-drop{width:var(--size);height:calc(var(--size) * 1.55);margin:calc(var(--size) * -.75) 0 0 calc(var(--size) * -.5);
  border-radius:74% 34% 70% 49% / 83% 51% 55% 31%;
  background:radial-gradient(ellipse at 36% 24%,#f7ffff 0%,#cafff1 14%,#82dcf4a6 34%,#3ca8d26e 67%,#166a988f 100%);
  box-shadow:inset 0 0 0 1px #d0ffff66,0 1px 3px #123f68ac;
 }
 dialog.splash-live .scene-drop{animation:scene-bead var(--flight) var(--delay) linear both}
 .scene-ripple{width:var(--ring);height:var(--ring);margin:calc(var(--ring) * -.5) 0 0 calc(var(--ring) * -.5);
  border-radius:50%;border:1.5px solid #bbfaffb8;box-shadow:0 0 3px #4ba9d480,inset 0 0 2px #e0fff388;
 }
 dialog.splash-live .scene-ripple{animation:scene-ring .84s var(--delay) ease-out both}
 @keyframes scene-bead{
  0%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--tilt)) scale(.28,1.35)}
  8%{opacity:.88}
  20%{transform:translate(var(--arc-x1),var(--arc-y1)) rotate(var(--tilt)) scale(.53,1.28)}
  40%{opacity:.94;transform:translate(var(--arc-x2),var(--arc-y2)) rotate(var(--tilt)) scale(.76,1.15)}
  55%{transform:translate(var(--arc-x3),var(--arc-y3)) rotate(var(--tilt)) scale(.94,.99)}
  72%{opacity:.86;transform:translate(0,0) rotate(var(--tilt)) scale(1.04,.81)}
  85%{opacity:.55;transform:translate(0,6px) rotate(var(--tilt)) scale(.83,.97)}
  100%{opacity:0;transform:translate(0,17px) rotate(var(--tilt)) scale(.66,1.09)}
 }
 @keyframes scene-ring{
  0%{opacity:0;transform:scale(.13,.075)}
  16%{opacity:.73}
  72%{opacity:.31}
  100%{opacity:0;transform:scale(1,.52)}
 }
 .dive-panel{position:relative;z-index:1;padding:43px 31px 29px}
 .water-sheet{position:absolute;inset:-13px -1px -4px;width:calc(100% + 2px);height:calc(100% + 17px);z-index:-1;pointer-events:none;overflow:visible;filter:drop-shadow(0 12px 13px #0c1e33a6)}
 dialog.splash-live:not(.settled) .dive-panel{
  transform-origin:var(--source-x) var(--source-y);animation:resurface 650ms cubic-bezier(.26,.54,.34,1) both}
 dialog.splash-live:not(.settled) :is(header,nav){animation:read-splash 650ms ease-out both}
 dialog::backdrop{background:radial-gradient(ellipse at 18% 85%,#123b4d26,#07152252 72%)}
 dialog.splash-live:not(.settled)::backdrop{animation:shade-splash 650ms ease-out both}
 dialog.settled :is(.dive-panel,.scene-spray),dialog.settled::backdrop{
  opacity:1;transition:opacity 220ms ease-out
 }
 dialog.settled .dive-panel{translate:0 0;transition:opacity 220ms ease-out,translate 220ms ease-out}
 dialog.settled.receding :is(.dive-panel,.scene-spray),dialog.settled.receding::backdrop{opacity:0}
 dialog.settled.receding .dive-panel{translate:0 7px}
 @keyframes resurface{
  from{transform:scale(.065,.085)}
  to{transform:scale(1)}
 }
 @keyframes read-splash{0%,23%{opacity:0}75%,100%{opacity:1}}
 @keyframes shade-splash{from{opacity:0}to{opacity:1}}
 header{position:relative;display:flex;align-items:center;min-height:46px;padding:0 0 7px 47px;
  background:radial-gradient(ellipse at 42% 98%,#a2eff257 0%,transparent 65%) bottom left/100% 1px no-repeat}
 .glyph{display:grid;place-items:center;flex:none;
  background:radial-gradient(ellipse at 32% 22%,#b2ffef64,#57c0d05c 35%,#4c9db84a 59%,#1d5f7d92 81%,#9de8ee70 99%);
  border:1px solid #b5fff381;border-radius:57% 43% 52% 48% / 50% 58% 42% 50%;
  box-shadow:inset 1px 1px #e0fef669,inset -1px -2px #4facc962}
 .glyph img{display:block;width:78%;height:78%;object-fit:contain;border-radius:20%}
 h2:focus{outline:none}
 h2{margin:0;font:650 clamp(25px,4.35vw,35px)/1 "DynaPuff","Trebuchet MS",sans-serif;
  letter-spacing:-.018em;color:#d9fffa;filter:drop-shadow(0 2px 0 #194861)}
 @supports (background-clip:text){
  h2{background:linear-gradient(179deg,#f7fff5 22%,#ddfff3 45%,#9ce6eb 90%);background-clip:text;color:transparent}
 }
 @media(forced-colors:active){h2{background:none;color:CanvasText;filter:none}}
 nav{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:9px}
 .game{position:relative;display:flex;align-items:center;gap:9px;min-height:57px;padding:7px 11px;text-decoration:none;color:#f4fff7;
  border:1px solid #8fd8daac;border-radius:23px 17px 23px 18px/27px 26px 24px 26px;
  background:radial-gradient(ellipse at 30% 0%,#78d3e363,transparent 63%),radial-gradient(ellipse at 85% 105%,#6ec4cc6c,transparent 53%),
   linear-gradient(140deg,#22637e,#1f4c67 52%,#265a73);
  box-shadow:inset 1px 1px #d5f8f760,inset -1px -3px #83e6ed22,0 3px 7px #132e4459;
  transition:transform .18s,border-color .18s,filter .18s}
 .game strong{font:530 clamp(12px,1.55vw,14px)/1.17 "DynaPuff","Trebuchet MS",sans-serif;
  letter-spacing:.012em;color:#ecfffa;text-shadow:0 1px 1px #173751}
 .game:nth-child(even){border-radius:18px 24px 17px 22px/24px 29px 25px 26px}
 .game::after{content:'';position:absolute;pointer-events:none;left:12%;top:5px;width:19%;height:3px;border-radius:90% 20% 80% 0%;
  border-top:1px solid #e4fff3a3;rotate:-3deg}
 .game:hover,.game:focus-visible,.game.is-pointed{border-color:#c6fff0;transform:translateY(-2px);filter:brightness(1.12)}
 dialog:not([data-guide-input=mouse]),dialog:not([data-guide-input=mouse])::backdrop{cursor:default!important}
 dialog[data-guide-input=mouse],dialog[data-guide-input=mouse] *{cursor:none!important}
 dialog[data-guide-input=mouse]::backdrop{cursor:none}
 .dive-guide{position:absolute;z-index:2;left:0;top:0;width:52px;height:47px;pointer-events:none}
 .menu-bot{position:absolute;display:block;width:52px;height:47px;overflow:visible;shape-rendering:geometricPrecision}
 .menu-bot .cartoon-arm{fill:none;stroke:#17141c;stroke-width:2.25}
 .menu-bot .cartoon-glove,.menu-bot .glove-cuff{fill:#fffefa;stroke:#17141c;stroke-width:.88}
 .menu-bot .glove-seam{fill:none;stroke:#574c5a;stroke-width:.6}
 .menu-bot .arm-aim,.menu-bot .arm-point{display:none}
 .dive-guide[data-side=left] .arm-left .arm-aim,.dive-guide[data-side=right] .arm-right .arm-aim{display:inline}
 .dive-guide[data-side=left] .arm-left .arm-rest,.dive-guide[data-side=right] .arm-right .arm-rest{display:none}
 .dive-guide[data-side=left] .arm-left .arm-point,.dive-guide[data-side=right] .arm-right .arm-point{display:inline}
 .menu-bot .arm-invite{display:none}
 .dive-guide[data-idle][data-side=left] .arm-left .arm-point,
 .dive-guide[data-idle][data-side=right] .arm-right .arm-point{display:none}
 .dive-guide[data-idle][data-side=left] .arm-left .arm-invite,
 .dive-guide[data-idle][data-side=right] .arm-right .arm-invite{
  display:inline}
 .arm-invite .hand-b{opacity:0}
 .dive-guide[data-idle] .arm-invite .hand-a{animation:invite-hand-a .34s steps(1,end) both}
 .dive-guide[data-idle] .arm-invite .hand-b{animation:invite-hand-b .34s steps(1,end) both}
 @keyframes invite-hand-a{0%{opacity:0}62%,100%{opacity:1}}
 @keyframes invite-hand-b{0%{opacity:1}62%,100%{opacity:0}}
 .glyph{width:31px;height:32px}
 strong{display:block;text-shadow:0 1px #173a55;font-size:14px;line-height:1.12}
 @media(max-width:600px){dialog{inset:auto 0 max(12px,env(safe-area-inset-bottom)) 0;margin-inline:auto}.dive-panel{padding:39px 22px 25px}.water-sheet{inset:-10px -1px -4px;height:calc(100% + 14px)}}
 @media(max-width:450px){.game{padding-inline:9px;gap:7px}.glyph{width:28px;height:29px}}
 @media(max-width:355px){.dive-panel{padding-inline:17px}nav{gap:5px}.glyph{width:24px;height:25px}.game{gap:5px;padding:5px 7px}.game strong{font-size:11px}}
 @media(max-height:335px){
  .dive-panel{padding-block:28px 19px}
  header{min-height:43px;padding-bottom:4px}
  nav{row-gap:6px;margin-top:6px}
  .game{min-height:49px;padding-block:5px}
 }
 @media(max-height:540px) and (max-width:600px){
  dialog{bottom:max(8px,env(safe-area-inset-bottom))}
 }
 @media(max-height:220px){
  .dive-panel{padding-block:21px 16px}
  header{min-height:33px;padding-left:38px}
  h2{font-size:22px}
  .game{min-height:42px}
  .glyph{width:25px;height:25px}
 }

 @media(max-height:190px){
  .dive-panel{padding-block:16px 11px}
  header{min-height:26px;padding-bottom:3px}
  h2{font-size:19px}
  nav{margin-top:4px;gap:4px 9px}
  .game{min-height:34px;padding-block:3px}
  .glyph{width:23px;height:23px}
  .game strong{font-size:12px}
 }

 @media(prefers-reduced-motion:reduce){*,*::before,*::after,dialog::backdrop{animation:none!important;transition:none!important}}
 </style>
 <button class="trigger" type="button" aria-label="Open Daily Dive at the waterfall" aria-expanded="false" aria-haspopup="dialog" aria-controls="dive-menu"><span>${ripples} Daily Dive</span></button>
 <div class="tail" aria-hidden="true"></div>
 <dialog id="dive-menu" aria-labelledby="dive-title"><div class="scene-spray" aria-hidden="true"></div><div class="dive-panel">
  ${surface}
  <header><h2 id="dive-title" tabindex="-1" autofocus>Daily Dive</h2></header>
  <nav aria-label="Daily games">${games.map(([kind,name,url,icon])=>`<a class="game ${kind}" href="${url}" target="_blank" rel="noopener noreferrer"><span class="glyph"><img src="assets/game-icons/${icon}" alt="" width="24" height="24"></span><strong>${name}</strong></a>`).join('')}</nav>
 </div></dialog>`;

const trigger=shadow.querySelector('.trigger'),menu=shadow.querySelector('dialog');
// Bring the real player sprite above the modal backdrop, not a second cursor.
const choices=Array.from(menu.querySelectorAll('.game'));
const tray=menu.querySelector('nav'),pane=menu.querySelector('.dive-panel'),sceneSpray=menu.querySelector('.scene-spray');
const guide=document.createElement('span');
guide.className='dive-guide';guide.hidden=true;guide.setAttribute('aria-hidden','true');
let facing=stage.playerMenuFacing,guideMountObserver=null;
let avatar,arrow,head,armRig,frontReach,armGroups,gaze,aimArms,artX=0,artY=0,headX=0,headY=0,viewHeading=-Math.PI/2;
const shoulders={left:9.5,right:20.5},shoulderY=20;
function ensureGuide(){
 facing=stage.playerMenuFacing;
 if(avatar)return true;
 // The main pointer travels between the stage and body. It can also
 // finish loading after this menu, so never cache a failed lookup.
 const playerSVG=document.querySelector('#layered-player .pointer-pal');
 if(!playerSVG)return false;
 guideMountObserver?.disconnect();guideMountObserver=null;
 const svgNS='http://www.w3.org/2000/svg';
 avatar=playerSVG.cloneNode(true);
 avatar.classList.add('menu-bot');avatar.removeAttribute('style');
 avatar.setAttribute('viewBox','-11 -7 52 47');
 arrow=avatar.querySelector('.pointer-arrow');arrow.removeAttribute('style');
 // Register the cap to the same face plane as the eyes, not to the turn angle.
 head=document.createElementNS(svgNS,'g');head.setAttribute('class','menu-head');
 const face=avatar.querySelector('.pointer-gaze').parentElement;
 face.querySelector('.pointer-hat').parentElement.remove();
 gaze=face.querySelector('.pointer-gaze');
 // Mount the shoulders inside the lower body so the moving limbs pass behind
 // the white arrow silhouette, never on top of the eyes or mouth.
 armRig=document.createElementNS(svgNS,'g');armRig.setAttribute('class','menu-arms');
 const arm=`<g class="arm-rest">
  <path class="cartoon-arm" d="M0 0Q3.2 2.2 4.3 7.3"/>
  <path class="cartoon-glove" d="M2.8 7.2Q2.2 7.9 2.1 8.7L1.5 9.6Q1.1 10.3 2 10.7L3 10.4Q2.9 11.8 3.8 12.1Q4.7 12.4 4.9 11.5Q5.6 12.4 6.2 11.4Q7.2 11.6 7.5 10.8Q8.2 10.4 7.8 9.6Q7.4 8.1 5.6 7.4Z"/>
  <path class="glove-cuff" d="M2.7 7.5 2.9 6.2Q4.5 6 5.7 6.9L5.5 8.1Q4 7.5 2.7 7.5Z"/>
  <path class="glove-seam" d="M3.8 8.8l.1 1M5.1 8.8l.3.9"/>
 </g><g class="arm-aim">
  <path class="cartoon-arm" d="M0 0Q4.1 3.1 7.2 1.6Q8.6 1 10.3 .1"/>
  <g class="arm-point">
   <path class="cartoon-glove" d="M9.5-1.2Q10.4-2.6 12.3-2.4Q13.4-2.3 14.1-1.3L17.6-1.2Q19-1.2 19-.2Q19 .7 17.7 .8L14.6 .9Q15.2 1.6 14.3 2.1Q14.2 3.1 13.2 3Q12.4 3.6 11.5 2.8Q10 2.5 9.5 1.6Z"/>
   <path class="glove-seam" d="M11.1-.7l1.1 1M12.5-.9l.9.9M13.1 1.4l1.1.1"/>
  </g>
  <g class="arm-invite">
   <g class="hand-a">
    <path class="cartoon-glove" d="M9.7.6Q10.3-1.4 11.7-1.5L13.2-.7 15-2.3Q16-2.9 16.4-2.1Q16.6-1.5 15.9-.9L17.2-1.5Q18.2-1.9 18.5-1.1Q18.7-.4 17.6 .1L16.7 .7Q17.6 .6 17.8 1.2Q17.9 1.8 17 2.2L15.1 2.7Q12.4 4.1 10.6 2.4Z"/>
    <path class="glove-seam" d="M12.1 .1q1 .2 1.8 1.2M13.1-.2l1.4.9"/>
   </g>
   <g class="hand-b" transform="rotate(-9 10 1)">
    <path class="cartoon-glove" d="M9.7.6Q10.3-1.4 11.7-1.5L13.2-.7 15-2.3Q16-2.9 16.4-2.1Q16.6-1.5 15.9-.9L17.2-1.5Q18.2-1.9 18.5-1.1Q18.7-.4 17.6 .1L16.7 .7Q17.6 .6 17.8 1.2Q17.9 1.8 17 2.2L15.1 2.7Q12.4 4.1 10.6 2.4Z"/>
    <path class="glove-seam" d="M12.1 .1q1 .2 1.8 1.2M13.1-.2l1.4.9"/>
   </g>
  </g>
  <path class="glove-cuff" d="M9.1-1.2Q9.8-1.7 10.7-1.3L10.9 2Q10 2.3 9.2 1.8Z"/>
 </g>`;
 armRig.innerHTML=`<g class="arm-left" transform="translate(${shoulders.left} ${shoulderY}) scale(-1 1)">${arm}</g>
 <g class="arm-right" transform="translate(${shoulders.right} ${shoulderY})">${arm}</g>`;
 head.append(face);
 head.insertAdjacentHTML('beforeend',`<g class="menu-hat" transform="rotate(-9 15 8.5)" stroke-width="1.25">
  <path d="M9.4 8.2 10.6 2.7Q14.7 .5 19.2 2.6L20.4 8.2Z" fill="#d78949"/>
  <path d="M11.7 3.4 15.5 2.6" stroke="#ffdc8e" stroke-width=".8"/>
  <path d="M10.5 6.6Q15 6 19.4 6.5" fill="none" stroke="#533348" stroke-width="1.6"/>
  <path d="M6.8 8Q14.8 6.9 23 8L22.4 9.6Q15 10.2 7.5 9.6Z" fill="#ffce78"/>
 </g>`);
 aimArms={left:armRig.querySelector('.arm-left .arm-aim'),right:armRig.querySelector('.arm-right .arm-aim')};
 // The far reach may cross the white body, but not the eyes. Reuse the
 // same limb in front of the arrow rather than drawing a second pose.
 avatar.insertAdjacentHTML('afterbegin','<defs><clipPath id="dive-reach-cut"><path clip-rule="evenodd" d="M-48-45H82V72H-48Z M6 8H24V19H6Z"/></clipPath></defs>');
 armGroups={left:armRig.querySelector('.arm-left'),right:armRig.querySelector('.arm-right')};
 frontReach=document.createElementNS(svgNS,'g');
 frontReach.setAttribute('class','front-reach');
 frontReach.setAttribute('clip-path','url(#dive-reach-cut)');
 avatar.insertBefore(armRig,arrow);avatar.append(frontReach,head);guide.append(avatar);menu.append(guide);
 return true;
}
function waitForGuide(){
 if(guideMountObserver||ensureGuide())return;
 guideMountObserver=new MutationObserver(()=>{
  if(menu.open&&ensureGuide())queueGuide();
 });
 guideMountObserver.observe(document.body,{childList:true,subtree:true});
}
let pointed=null,guideInput='',guideFrame=0,lastPointer=null,idleTimer=0,idleOrigin=null,headingOrigin=null;
let enteredMenu=false,lastMenuMouse=null,hoverPoint=null,priorSceneMouse=null;
// A clear exit still interrupts the opening splash. After it settles,
// give the pointer a chance to return before the water recedes.
const splashSlop=38,edgeSlop=8,exitGrace=240,exitFade=220;
function contains(box,x,y,pad=0){
 return x>=box.left-pad&&x<=box.right+pad&&y>=box.top-pad&&y<=box.bottom+pad;
}
function inApproach(x,y,box,pad){
 // Bridge only the gap directly above the waterfall, not the whole area
 // below the menu. Moving sideways into the house is an exit.
 const button=trigger.getBoundingClientRect();
 return contains(button,x,y,pad)||(x>=Math.max(button.left,box.left)-pad
  &&x<=Math.min(button.right,box.right)+pad&&y>=box.bottom&&y<=button.top);
}
const idleDelay=820;
function cancelIdle(){
 clearTimeout(idleTimer);idleTimer=0;idleOrigin=null;guide.removeAttribute('data-idle');
}
function trackIdle(choice,x,y,pressed){
 if(guideInput!=='mouse'||!choice||pressed){cancelIdle();return}
 // Tiny sensor jitter should not keep postponing an invitation.
 if(idleOrigin?.choice===choice&&Math.hypot(x-idleOrigin.x,y-idleOrigin.y)<2)return;
 cancelIdle();idleOrigin={choice,x,y};
 idleTimer=setTimeout(()=>{
  idleTimer=0;
  if(!menu.open||guideInput!=='mouse'||pointed!==choice||guide.hidden||document.hidden)return;
  facing?.rest();guide.dataset.idle='';queueGuide();
 },idleDelay);
}
function highlight(choice){
 if(pointed===choice)return;
 pointed?.classList.remove('is-pointed');
 pointed=choice;
 pointed?.classList.add('is-pointed');
}
function hideGuide(){
 cancelIdle();cancelAnimationFrame(guideFrame);guideFrame=0;
 guideInput='';lastPointer=null;headingOrigin=null;
 guide.hidden=true;guide.removeAttribute('data-side');layerReach('',false);
 guideMountObserver?.disconnect();guideMountObserver=null;
 menu.removeAttribute('data-guide-input');
 highlight(null);
}
function layerReach(side,front){
 if(!frontReach)return;
 const active=side&&front?armGroups[side]:null;
 const previous=frontReach.firstElementChild;
 if(previous!==active){
  if(previous)armRig.append(previous);
  if(active)frontReach.append(active);
 }
 if(side)guide.dataset.reachLayer=front?'front':'back';else guide.removeAttribute('data-reach-layer');
}
function placeGuide(x,y,direction){
 guide.style.left=x+'px';guide.style.top=y+'px';
 if(direction)guide.dataset.side=direction;else{guide.removeAttribute('data-side');layerReach('',false)}
 guide.hidden=false;
 if(guideInput==='mouse')menu.dataset.guideInput='mouse';else menu.removeAttribute('data-guide-input');
}
function applyGuideFacing(now){
 const current=facing?.step(now),heading=current?.heading??-Math.PI/2;viewHeading=heading;
 const turn=(heading+Math.PI/2)*180/Math.PI;
 arrow.setAttribute('transform','rotate('+turn+' 15 14)');
 // Align the rotated SVG tip with the mouse; render the art at its native size.
 const dpr=devicePixelRatio,snap=value=>Math.round(value*dpr)/dpr;
 artX=snap(-26-19*Math.cos(heading));artY=snap(-21-19*Math.sin(heading));
 avatar.style.left=artX+'px';avatar.style.top=artY+'px';
 headX=snap(3*Math.cos(heading));headY=snap(3*Math.sin(heading));
 const pose='translate('+headX+' '+headY+')';
 head.setAttribute('transform',pose);armRig.setAttribute('transform',pose);frontReach.setAttribute('transform',pose);
 gaze.style.translate=(current?.lookX||'0px')+' '+(current?.lookY||'0px');
 if(current?.turning)queueGuide();
}
function aimAtTile(choice,x,y,menuBox,scaleX,scaleY){
 if(!choice)return '';
 const r=choice.getBoundingClientRect();
 // Express the center of the tile in the anchored, unrotated face's space.
 const tx=(r.left+r.width/2-menuBox.left)*scaleX-x-artX-11-headX;
 const ty=(r.top+r.height/2-menuBox.top)*scaleY-y-artY-7-headY;
 const side=Math.abs(tx-15)>2?(tx>15?'right':'left'):(guide.dataset.side||(choices.indexOf(choice)%2?'right':'left'));
 const mirror=side==='left'?-1:1;
 const dx=(tx-shoulders[side])*mirror,dy=ty-shoulderY;
 const angle=Math.atan2(dy,dx)*180/Math.PI;
 const distance=Math.hypot(dx,dy);
 const alignment=distance?(dx*mirror*Math.cos(viewHeading)+dy*Math.sin(viewHeading))/distance:0;
 const alreadyFront=guide.dataset.side===side&&guide.dataset.reachLayer==='front';
 layerReach(side,distance>4&&alignment<(alreadyFront?-.08:-.22));
 const arm=aimArms[side],reach=Math.max(2,Math.min(8,Math.round(Math.hypot(dx,dy)-12)));
 // Extend the narrow arm, not the glove. This lets the finger clear the
 // arrow's silhouette while still staying on the shoulder-to-tile axis.
 arm.setAttribute('transform','rotate('+angle+')');
 if(arm.dataset.reach!==String(reach)){
  arm.dataset.reach=reach;
  arm.querySelector('.cartoon-arm').setAttribute('d','M0 0Q'+(4.1+reach*.22)+' 3.1 '+(7.2+reach*.46)+' 1.6Q'+(8.6+reach*.7)+' 1 '+(10.3+reach)+' .1');
  for(const part of arm.querySelectorAll('.arm-point,.arm-invite,.glove-cuff'))
   part.setAttribute('transform','translate('+reach+' 0)');
 }
 return side;
}
function drawGuide(now){
 guideFrame=0;
 if(!menu.open)return;
 if(!ensureGuide()){waitForGuide();return}
 const box=menu.getBoundingClientRect();
 if(!box.width||!box.height){queueGuide();return}
 applyGuideFacing(now);
 const scaleX=menu.offsetWidth/box.width,scaleY=menu.offsetHeight/box.height;
 if(guideInput==='keyboard'&&pointed){
  const right=choices.indexOf(pointed)%2!==0;
  const x=tray.offsetLeft+pointed.offsetLeft+(right?8:pointed.offsetWidth-8);
  const y=tray.offsetTop+pointed.offsetTop+pointed.offsetHeight/2-12;
  placeGuide(x,y,aimAtTile(pointed,x,y,box,scaleX,scaleY));
  return;
 }
 if(!lastPointer)return;
 const {x,y}=lastPointer;
 // A modal receives pointer events on its backdrop too. Keep the avatar
 // there until the scene cursor is ready.
 if(x<box.left||x>box.right||y<box.top||y>box.bottom){
  if(guideInput==='mouse'){
   cancelIdle();highlight(null);placeGuide((x-box.left)*scaleX,(y-box.top)*scaleY,'');
  }
  return;
 }
 const localX=(x-box.left)*scaleX,localY=(y-box.top)*scaleY;
 placeGuide(localX,localY,aimAtTile(pointed,localX,localY,box,scaleX,scaleY));
}
function queueGuide(){
 if(!guideFrame)guideFrame=requestAnimationFrame(drawGuide);
}
function moveGuide(event){
 if(!menu.open)return;
 const current=event.target.closest('.game');
 const input=event.pointerType==='mouse'?'mouse':'touch';
 const x=event.clientX,y=event.clientY,choice=choices.includes(current)?current:null;
 if(input!=='mouse'||guideInput!=='mouse'||!headingOrigin)headingOrigin={x,y};
 else if(event.type==='pointermove'&&Math.hypot(x-headingOrigin.x,y-headingOrigin.y)>=2){
  facing?.steer(x-headingOrigin.x,y-headingOrigin.y,performance.now());
  headingOrigin={x,y};
 }
 guideInput=input;lastPointer={x,y};if(input==='mouse')lastMenuMouse=lastPointer;
 highlight(choice);trackIdle(choice,x,y,event.type==='pointerdown');
 queueGuide();
}
function nearMenu(x,y,box,animating){
 const pad=animating?splashSlop:edgeSlop;
 if(contains(box,x,y)){if(!animating)enteredMenu=true;return true}
 return contains(box,x,y,pad)||((animating||!enteredMenu)&&inApproach(x,y,box,pad));
}
menu.addEventListener('pointerenter',event=>{
 if(event.pointerType!=='mouse')return;
 moveGuide(event);
 if(nearMenu(event.clientX,event.clientY,menu.getBoundingClientRect(),
    !reduce.matches&&!menu.classList.contains('settled')))cancelHoverExit();
});
menu.addEventListener('pointermove',event=>{
 event.stopPropagation();
 if(event.pointerType!=='mouse')return;
 moveGuide(event);
 const {clientX:x,clientY:y}=event,box=menu.getBoundingClientRect();
 const animating=!reduce.matches&&!menu.classList.contains('settled');
 if(nearMenu(x,y,box,animating)){cancelHoverExit();return}
 if(animating)closeMenu('pointer-exit');
 else scheduleHoverExit();
});
menu.addEventListener('pointerdown',event=>{event.stopPropagation();moveGuide(event)});
menu.addEventListener('animationend',event=>{
 if(event.target!==pane||event.animationName!=='resurface')return;
 menu.classList.add('settled');
 if(lastMenuMouse){
  const {x,y}=lastMenuMouse;
  enteredMenu=contains(menu.getBoundingClientRect(),x,y);
 }
 queueGuide();
});
for(const choice of choices){
 choice.addEventListener('focus',()=>{
  if(!choice.matches(':focus-visible')&&guideInput!=='keyboard')return;
  cancelIdle();guideInput='keyboard';lastPointer=null;highlight(choice);queueGuide();
 });
}
menu.addEventListener('keydown',event=>{
 cancelHoverExit();
 const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[event.key];
 if(!delta||event.altKey||event.metaKey||event.ctrlKey)return;
 const current=choices.indexOf(shadow.activeElement);
 const target=current<0?(pointed?choices.indexOf(pointed):0):(current+delta+choices.length)%choices.length;
 event.preventDefault();
 cancelIdle();guideInput='keyboard';lastPointer=null;highlight(choices[target]);
 choices[target].focus();queueGuide();
});
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let sprayEnd=0,hoverTimer=0,gameCloseTimer=0,exitTimer=0,fadeTimer=0,hoverBlocked=false;
function cancelHoverExit(){
 clearTimeout(exitTimer);clearTimeout(fadeTimer);exitTimer=0;fadeTimer=0;
 menu.classList.remove('receding');
}
function scheduleHoverExit(){
 if(exitTimer||fadeTimer)return;
 exitTimer=setTimeout(()=>{
  exitTimer=0;
  if(!menu.open)return;
  if(reduce.matches){closeMenu('pointer-exit');return}
  menu.classList.add('receding');
  fadeTimer=setTimeout(()=>closeMenu('pointer-exit'),exitFade+34);
 },exitGrace);
}
pane.addEventListener('transitionend',event=>{
 if(event.target===pane&&event.propertyName==='opacity'&&menu.classList.contains('receding'))closeMenu('pointer-exit');
});
function positionMenu(){
 const b=trigger.getBoundingClientRect();
 const mx=b.left+b.width/2,my=b.top+b.height/2;
 const height=menu.offsetHeight,margin=innerHeight<=220?8:14;
 const left=Math.max(14,Math.min(innerWidth-menu.offsetWidth-14,mx-78));
 const bottom=Math.min(Math.max(margin,innerHeight-height-margin),Math.max(margin,innerHeight-my+26));
 menu.style.setProperty('--left',left+'px');menu.style.setProperty('--bottom',bottom+'px');
 const x=Math.max(0,Math.min(innerWidth,mx)),y=Math.max(0,Math.min(innerHeight,my));
 menu.style.setProperty('--source-x',(x-left)+'px');
 menu.style.setProperty('--source-y',(y-(innerHeight-bottom-height))+'px');
 return {x,y};
}
function clearSceneSpray(){
 clearTimeout(sprayEnd);sprayEnd=0;
 if(sceneSpray.firstChild)sceneSpray.replaceChildren();
}
function splashAcrossScene({x:ox,y:oy}){
 clearSceneSpray();
 if(reduce.matches)return;
 const width=innerWidth,height=innerHeight;
 const columns=width<600?4:6,rows=3;
 const pieces=document.createDocumentFragment(),random=(min,max)=>min+Math.random()*(max-min);
 const px=n=>Math.round(n)+'px',ms=n=>Math.round(n)+'ms';
 function waterspot(type,x,y){
  const el=document.createElement('i');
  el.className=type;
  el.style.setProperty('--x',(x/width*100).toFixed(2)+'%');
  el.style.setProperty('--y',(y/height*100).toFixed(2)+'%');
  pieces.append(el);
  return el.style;
 }
 // Jitter each landing point inside a different cell so the whole scene
 // gets wet without arranging the spray into a visible grid.
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const x=(col+random(.13,.87))*width/columns,y=(row+random(.13,.87))*height/rows;
  const lead=row===rows-1?0:random(0,62),flight=random(760,1140),dx=ox-x,dy=oy-y;
  const drop=waterspot('scene-drop',x,y);
  drop.setProperty('--size',px(random(5,width<600?13:21)));
  drop.setProperty('--delay',ms(lead));drop.setProperty('--flight',ms(flight));
  drop.setProperty('--dx',px(dx));drop.setProperty('--dy',px(dy));
  // Sample one continuous arc: fast launch, slower landing, no second burst.
  const lift=random(29,89);
  for(const [i,t] of [[1,.20/.72],[2,.40/.72],[3,.55/.72]]){
   const remain=(1-t)*(1-t);
   drop.setProperty('--arc-x'+i,px(dx*remain));
   drop.setProperty('--arc-y'+i,px(dy*remain-4*lift*t*(1-t)));
  }
  drop.setProperty('--tilt',Math.round(random(-37,37))+'deg');
  if((row+col)%2===0||Math.random()>.69){
   const ring=waterspot('scene-ripple',x,y);
   ring.setProperty('--ring',px(random(19,49)));ring.setProperty('--delay',ms(lead+flight*.71));
  }
 }
 sceneSpray.append(pieces);
 sprayEnd=setTimeout(clearSceneSpray,1870);
}
function handoffMouse(){
 const point=lastMenuMouse||priorSceneMouse;
 if(point)(stage.playerMenuFacing||facing)?.resumeMouse(point.x,point.y);
 priorSceneMouse=null;
 document.documentElement.removeAttribute('data-daily-dive-open');
 stage.removeAttribute('data-daily-dive-open');
}
function closeMenu(reason){
 const p=lastMenuMouse;
 hoverBlocked=!!p&&contains(trigger.getBoundingClientRect(),p.x,p.y);
 cancelHoverExit();clearTimeout(gameCloseTimer);clearSceneSpray();handoffMouse();menu.close(reason);
}
function open(origin){
 if(menu.open)return;
 priorSceneMouse=document.documentElement.classList.contains('realm-mouse')
  ?stage.playerMenuFacing?.location():null;
 cancelHoverExit();lastMenuMouse=origin||null;
 clearTimeout(hoverTimer);clearTimeout(gameCloseTimer);
 hoverBlocked=true;enteredMenu=false;hideGuide();
 trigger.setAttribute('aria-expanded','true');
 menu.classList.remove('settled','splash-live');
 menu.showModal();
 const source=positionMenu();
 splashAcrossScene(source);
 // The crest, backdrop and spray all begin with this one style change.
 menu.classList.add('splash-live');
 if(reduce.matches)menu.classList.add('settled');
 if(origin){
  guideInput='mouse';lastPointer=origin;headingOrigin=origin;drawGuide(performance.now());
 }else waitForGuide();
 // Suppress the scene sprite in the modal; suppress the native pointer
 // only once placeGuide has put a visible avatar at the latest mouse point.
 document.documentElement.classList.remove('realm-mouse');
 document.documentElement.setAttribute('data-daily-dive-open','');
 stage.setAttribute('data-daily-dive-open','');
}
trigger.addEventListener('pointerenter',event=>{
 if(event.pointerType!=='mouse'||hoverBlocked)return;
 clearTimeout(hoverTimer);
 hoverPoint={x:event.clientX,y:event.clientY};
 // Ignore a mouse passing over the waterfall on its way to another room.
 hoverTimer=setTimeout(()=>{if(hoverPoint&&trigger.matches(':hover'))open(hoverPoint)},125);
});
trigger.addEventListener('pointermove',event=>{
 if(event.pointerType==='mouse')hoverPoint={x:event.clientX,y:event.clientY};
});
trigger.addEventListener('pointerleave',()=>{
 clearTimeout(hoverTimer);hoverPoint=null;
 if(!menu.open)hoverBlocked=false;
});
function clickWater(event){
 event.stopPropagation();
 const mouse=event.pointerType==='mouse'||(!event.pointerType&&event.detail>0);
 open(mouse?{x:event.clientX,y:event.clientY}:null);
}
trigger.addEventListener('click',clickWater);
shadow.querySelector('.tail').addEventListener('click',clickWater);
menu.addEventListener('click',event=>{
 event.stopPropagation();
 if(event.defaultPrevented)return;
 if(event.target.closest('a.game[href]')){
  // Let the browser follow the link while the anchor is still visible.
  clearTimeout(gameCloseTimer);
  gameCloseTimer=setTimeout(()=>{if(menu.open)closeMenu('game-link')},0);
  return;
 }
 if(event.target!==menu)return;
 const r=menu.getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeMenu('backdrop');
});
menu.addEventListener('cancel',event=>{event.preventDefault();closeMenu('escape')});
menu.addEventListener('close',()=>{
 if(menu.open)return;
 cancelHoverExit();trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});
 menu.classList.remove('splash-live');clearSceneSpray();enteredMenu=false;if(stage.hasAttribute('data-daily-dive-open'))handoffMouse();hideGuide();lastMenuMouse=null;
 // Escape leaves the pointer where it was. Wait for a genuine exit before opening again.
 requestAnimationFrame(()=>{if(!menu.open&&!trigger.matches(':hover'))hoverBlocked=false});
});
trigger.addEventListener('keydown',event=>{
 if(event.key==='Escape')clearTimeout(hoverTimer);
});
window.addEventListener('resize',()=>{if(menu.open){positionMenu();queueGuide()}},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&menu.open){cancelIdle();queueGuide()}});
})();

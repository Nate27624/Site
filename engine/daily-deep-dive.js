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
// A single translucent sheet, with foam and suspended droplets painted into it.
const surface=`<svg class="water-sheet" viewBox="0 0 460 310" preserveAspectRatio="none" aria-hidden="true" focusable="false">
 <defs>
  <linearGradient id="pool-gradient" x1="0" x2=".62" y1="0" y2="1" gradientUnits="objectBoundingBox">
   <stop offset="0" stop-color="#377c88" stop-opacity=".9"/><stop offset=".33" stop-color="#1e5670" stop-opacity=".97"/>
   <stop offset=".72" stop-color="#12364f" stop-opacity=".98"/><stop offset="1" stop-color="#205669" stop-opacity=".96"/>
  </linearGradient>
  <linearGradient id="foam-edge" x1="0" x2="1" y1=".2" y2=".72">
   <stop offset="0" stop-color="#69bdce"/><stop offset=".31" stop-color="#dcfff6"/>
   <stop offset=".56" stop-color="#73c8dc"/><stop offset=".8" stop-color="#abf4ea"/><stop offset="1" stop-color="#438ba9"/>
  </linearGradient>
  <path id="pool-shape" d="M7 76C8 50 24 27 56 23C77 21 83 4 100 10C117 15 105 30 135 25C160 20 186 19 209 24C248 43 276 35 309 22C344 8 362 20 377 27C402 36 396 12 417 18C434 23 425 42 442 58C452 67 456 78 453 100C450 133 460 152 454 185C448 213 465 233 450 259C440 278 420 290 396 288C367 285 350 299 312 295C285 293 284 309 261 304C249 302 241 297 226 300C201 307 196 297 176 296C139 294 115 309 86 297C60 287 31 297 15 275C8 262 6 253 9 229C13 189 0 177 5 140C9 111 4 95 7 76Z"/>
  <clipPath id="pool-clip"><use href="#pool-shape"/></clipPath>
 </defs>
 <use href="#pool-shape" fill="url(#pool-gradient)" stroke="#16374b" stroke-width="5" vector-effect="non-scaling-stroke"/>
 <use href="#pool-shape" fill="none" stroke="url(#foam-edge)" stroke-width="1.65" vector-effect="non-scaling-stroke"/>
 <g clip-path="url(#pool-clip)" fill="none" stroke-linecap="round">
  <path d="M-12 52C45 53 66 26 105 34S162 21 202 31S247 58 294 39S347 20 381 34S408 31 473 78" stroke="#b0fcf0" stroke-width="2.2" opacity=".71"/>
  <path d="M-20 61C25 75 49 39 98 42S160 32 200 40S246 59 286 47S346 31 382 44S429 51 474 84" stroke="#75d6dc" stroke-width="5" opacity=".22"/>
  <path d="M-10 85C36 61 63 66 97 55S181 45 222 61S264 81 303 66S382 62 415 85S453 97 472 90" stroke="#abf8ec" stroke-width="1" opacity=".24"/>
  <path d="M-15 257C40 269 61 258 97 267S141 289 179 277S232 269 270 279S323 269 358 266S415 280 473 237" stroke="#8be5e3" stroke-width="3" opacity=".25"/>
  <path d="M-7 271C42 277 61 270 95 277S142 295 181 284S237 276 263 285S319 277 354 275S425 282 470 254" stroke="#adeee8" stroke-width="1.2" opacity=".44"/>
  <path d="M14 147Q31 145 31 130M448 139Q428 160 443 190M9 205Q24 225 25 240" stroke="#81dbe0" stroke-width="1.2" opacity=".42"/>
  <g stroke="#a4f2e9" opacity=".55">
   <circle cx="30" cy="77" r="4"/><circle cx="37" cy="65" r="1.6"/><circle cx="427" cy="82" r="3.2"/><circle cx="412" cy="72" r="1.8"/>
   <circle cx="26" cy="248" r="2.8"/><circle cx="37" cy="258" r="1.2"/><circle cx="407" cy="273" r="4"/><circle cx="418" cy="258" r="2"/>
  </g>
 </g>
 <g fill="#90dce1" stroke="#c9fff2" stroke-width="1">
  <path d="M63 11Q55 8 58 3Q61-2 71 8Q72 11 63 11Z" opacity=".69"/>
  <path d="M375 15Q363 11 368 2Q372 0 381 11Q383 16 375 15Z" opacity=".77"/>
  <path d="M440 27Q444 15 450 16Q455 20 449 25Q443 31 440 27Z" opacity=".73"/>
  <circle cx="447" cy="284" r="2.6" opacity=".7"/>
 </g>
</svg>`;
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
 .trigger span{position:relative;display:grid;justify-items:center;gap:0;color:#e4fff9;
  opacity:.62;transition:opacity .2s,transform .2s;text-shadow:0 1px 3px #143c77,0 0 5px #143c77;
  letter-spacing:.065em;font-size:clamp(9px,1.05vw,12px);font-weight:650;line-height:1.06;white-space:nowrap}
 .trigger:focus-visible{outline:none}
 .trigger:focus-visible span{text-decoration:underline;text-underline-offset:3px}
 .trigger svg{width:1.5em;height:1.5em;color:#d2fff6}
 .trigger:hover span,.trigger:focus-visible span,.trigger[aria-expanded="true"] span{opacity:1;transform:translateY(-2px)}
 .splash{position:absolute;z-index:1;pointer-events:none;width:0;height:0}
 .crest{position:absolute;left:-52px;top:-41px;width:104px;height:54px;overflow:visible;transform-origin:50% 81%;
  filter:drop-shadow(0 0 7px #5bdede80);animation:crest .54s ease-out both}
 .drop{position:absolute;display:block;pointer-events:none}
 .drop{width:var(--size);height:calc(var(--size)*1.4);border-radius:65% 30% 65% 45%;background:linear-gradient(#effff5,#66d5d7);
  animation:drop .58s ease-out both}
 @keyframes crest{0%{opacity:0;transform:translateY(9px) scale(.1,.25)}25%{opacity:1}65%{opacity:.72}100%{opacity:0;transform:translateY(-8px) scale(1.3,.82)}}
 @keyframes drop{0%{opacity:1;transform:translate(0,0) scale(.6)}48%{opacity:.94;transform:translate(var(--x),var(--lift)) scale(1)}100%{opacity:0;transform:translate(var(--drift),5px) scale(.35)}}
 dialog{pointer-events:auto;position:fixed;inset:auto auto var(--bottom,1.25rem) var(--left,1.25rem);margin:0;
  isolation:isolate;width:min(478px,calc(100vw - 18px));max-width:none;max-height:none;
  overflow:visible;color:#eafff9;padding:31px 31px 27px;border:none;background:transparent}
 .water-sheet{position:absolute;inset:-7px -1px -4px;width:calc(100% + 2px);height:calc(100% + 11px);z-index:-1;pointer-events:none;overflow:visible;filter:drop-shadow(0 12px 13px #0c1e33a6)}
 dialog[open]:not(.settled){animation:resurface .47s cubic-bezier(.15,.61,.27,1) both}
 dialog::backdrop{background:radial-gradient(ellipse at 18% 85%,#123b4d26,#07152252 72%)}
 @keyframes resurface{
  0%{transform:translateY(25px) scale(.9,.72);clip-path:ellipse(21% 16% at 34% 100%);opacity:0}
  45%{opacity:1;clip-path:ellipse(66% 66% at 39% 58%);transform:translateY(-4px) scale(1.014,1.035)}
  100%{transform:translateY(0) scale(1);clip-path:ellipse(80% 80% at 50% 50%);opacity:1}
 }
 header{position:relative;display:flex;align-items:center;gap:10px;padding:0 0 7px;
  background:radial-gradient(ellipse at 42% 98%,#a2eff257 0%,transparent 65%) bottom left/100% 1px no-repeat}
 header>span,.glyph{display:grid;place-items:center;flex:none;color:#d1fff5;
  background:radial-gradient(ellipse at 32% 22%,#b2ffef64,#57c0d05c 35%,#4c9db84a 59%,#1d5f7d92 81%,#9de8ee70 99%);
  border:1px solid #b5fff381;border-radius:57% 43% 52% 48% / 50% 58% 42% 50%;
  box-shadow:inset 1px 1px #e0fef669,inset -1px -2px #4facc962}
 header>span{width:37px;height:39px}
 header svg{width:24px;height:24px}
 h2:focus{outline:none}
 h2{margin:0;font:600 clamp(26px,4.2vw,33px)/1 Georgia,serif;letter-spacing:.25px;color:#f4fff7;text-shadow:0 2px 2px #21394c,0 0 14px #8be9e861}
 header p{color:#d2f2ee;font-size:12px;margin:5px 0 0;text-shadow:0 1px #194258}
 nav{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:9px}
 .game{position:relative;display:flex;align-items:center;gap:8px;min-height:63px;padding:7px 11px;text-decoration:none;color:#f4fff7;
  border:1px solid #8fd8daac;border-radius:23px 17px 23px 18px/27px 26px 24px 26px;
  background:radial-gradient(ellipse at 30% 0%,#78d3e363,transparent 63%),radial-gradient(ellipse at 85% 105%,#6ec4cc6c,transparent 53%),
   linear-gradient(140deg,#22637e,#1f4c67 52%,#265a73);
  box-shadow:inset 1px 1px #d5f8f760,inset -1px -3px #83e6ed22,0 3px 7px #132e4459;
  transition:transform .18s,border-color .18s,filter .18s}
 .game:nth-child(even){border-radius:18px 24px 17px 22px/24px 29px 25px 26px}
 .game::after{content:'';position:absolute;pointer-events:none;left:12%;top:5px;width:19%;height:3px;border-radius:90% 20% 80% 0%;
  border-top:1px solid #e4fff3a3;rotate:-3deg}
 .game:hover,.game:focus-visible,.game.is-pointed{border-color:#c6fff0;transform:translateY(-2px);filter:brightness(1.12)}
 dialog[data-guide-input=mouse],dialog[data-guide-input=mouse] *{cursor:none!important}
 .dive-guide{position:absolute;z-index:2;left:0;top:0;width:52px;height:47px;pointer-events:none}
 .menu-bot{position:absolute;display:block;width:52px;height:47px;overflow:visible;shape-rendering:geometricPrecision}
 .menu-bot .arm-point{display:none}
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
 .glyph svg{width:19px;height:19px;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}
 .krill .glyph{color:#ffe0b5}.globe .glyph{color:#dbeeca}.note .glyph{color:#ffcfbf}
 strong,small{display:block;text-shadow:0 1px #173a55}strong{font-size:13px;line-height:1.12}
 small{font-size:10px;color:#d2ebe9;line-height:1.17;margin-top:4px}
 @media(max-width:600px){dialog{inset:auto 0 max(12px,env(safe-area-inset-bottom)) 0;margin-inline:auto;padding:28px 20px 23px}.water-sheet{inset:-4px -1px -4px;height:calc(100% + 8px)}}
 @media(max-width:355px){dialog{padding-inline:17px}nav{gap:5px}.glyph{width:24px;height:25px}.game{gap:5px;padding:5px 7px}}
 @media(max-height:335px){
  dialog{padding-block:20px 16px}
  header{padding-bottom:4px}
  header p{margin-top:3px}
  nav{row-gap:6px;margin-top:6px}
  .game{min-height:49px;padding-block:5px}
 }
 @media(max-height:540px) and (max-width:600px){
  dialog{bottom:max(8px,env(safe-area-inset-bottom))}
 }
 @media(max-height:220px){
  dialog{padding-block:13px 12px}
  h2{font-size:22px}
  header>span{width:28px;height:29px}
  header p{display:none}
  .game{min-height:42px}
  .glyph{width:25px;height:25px}
  .game small{display:none}
 }

 @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
 </style>
 <button class="trigger" type="button" aria-label="Open Daily Dive at the waterfall" aria-expanded="false" aria-haspopup="dialog" aria-controls="dive-menu"><span>${ripples} Daily Dive</span></button>
 <div class="tail" aria-hidden="true"></div><div class="splash" aria-hidden="true"></div>
 <dialog id="dive-menu" aria-labelledby="dive-title">
  ${surface}
  <header><span>${ripples}</span><div><h2 id="dive-title" tabindex="-1" autofocus>Daily Dive</h2><p>Four daily games by the falls</p></div></header>
  <nav aria-label="Daily games">${games.map(([kind,name,desc,url,icon])=>`<a class="game ${kind}" href="${url}" target="_blank" rel="noopener noreferrer"><span class="glyph"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor">${icon}</svg></span><span><strong>${name}</strong><small>${desc}</small></span></a>`).join('')}</nav>
 </dialog>`;

const trigger=shadow.querySelector('.trigger'),menu=shadow.querySelector('dialog'),splash=shadow.querySelector('.splash');
// Bring the real player sprite above the modal backdrop, not a second cursor.
const choices=Array.from(menu.querySelectorAll('.game'));
const tray=menu.querySelector('nav');
const guide=document.createElement('span');
guide.className='dive-guide';guide.hidden=true;guide.setAttribute('aria-hidden','true');
const playerSVG=stage.querySelector('#layered-player .pointer-pal'),facing=stage.playerMenuFacing;
let avatar,arrow;
if(playerSVG){
 avatar=playerSVG.cloneNode(true);
 avatar.classList.add('menu-bot');avatar.removeAttribute('style');
 avatar.setAttribute('viewBox','-11 -7 52 47');
 arrow=avatar.querySelector('.pointer-arrow');arrow.removeAttribute('style');
 const arms=document.createElementNS('http://www.w3.org/2000/svg','g');
 const arm=`<g class="arm-rest">
  <path d="M8 17l-4 4 2 5" fill="none" stroke="#241d31" stroke-width="4.4"/>
  <path d="M8 17l-4 4 2 5" fill="none" stroke="#a0dcd0" stroke-width="2.15"/>
  <path d="M4.5 24.5q1-.9 2.6 0l1 2q-.6 2-2.7 1.5L4 26.6Z" fill="#ffe6a7" stroke-width="1.1"/>
  </g><g class="arm-point">
  <path d="M8 17 3 20-2 17" fill="none" stroke="#241d31" stroke-width="4.4"/>
  <path d="M8 17 3 20-2 17" fill="none" stroke="#9fe5d6" stroke-width="2.2"/>
  <path d="M-2 18q-.3 1.4-1.8 1.6q-2 .5-3-1.6l-2.3-1.5q-.8-.8-.2-1.4q.5-.6 1.3-.1l2.1 1.1q.1-1.25 1.2-1.2q1.5-.2 2.5 1Z" fill="#ffe5a8" stroke-width="1.15"/>
  </g><g class="arm-invite">
  <path d="M8 17 3 21-2 18" fill="none" stroke="#241d31" stroke-width="4.35"/>
  <path d="M8 17 3 21-2 18" fill="none" stroke="#a0dcd0" stroke-width="2.15"/>
  <circle cx="3" cy="21" r="1.1" fill="#6ea1a7" stroke-width=".6"/>
  <path class="hand-a" d="M-1.7 17Q-2.8 19.7-5.7 19L-8.2 17.6Q-9.7 16.7-9.1 15.8Q-8.6 15.2-7.8 15.6L-5.8 16.4Q-6.7 14.3-5.8 14.1Q-5 13.8-3.6 16Q-2.5 15.7-1.7 17Z" fill="#ffe6a7" stroke-width="1.05"/>
  <path class="hand-b" d="M-1.7 17Q-2.3 19.3-5.4 18.4L-8.7 16Q-10.1 14.8-9.2 14.1Q-8.8 13.7-7.8 14.4L-5.8 15.5Q-6.1 13.2-5.3 13.2Q-4.5 13.2-3.5 15.5Q-2 15.6-1.7 17Z" fill="#ffe6a7" stroke-width="1.05"/>
  </g>`;
 arms.innerHTML=`<g class="arm-left">${arm}</g><g class="arm-right" transform="translate(30 0) scale(-1 1)">${arm}</g>`;
 avatar.prepend(arms);guide.append(avatar);menu.append(guide);
}
let pointed=null,guideInput='',guideFrame=0,lastPointer=null,idleTimer=0,idleOrigin=null,headingOrigin=null;
let enteredMenu=false,deliberateMove=false,leaveTimer=0;
const mayDismiss=()=>deliberateMove&&(menu.classList.contains('settled')||reduce.matches);
function clearDeparture(){
 clearTimeout(leaveTimer);leaveTimer=0;
}
function closeAfterExit(){
 if(leaveTimer||!menu.open)return;
 leaveTimer=setTimeout(()=>{leaveTimer=0;if(menu.open)menu.close('pointer-exit')},200);
}
function approaching(x,y,box){
 // The menu opens above the entrance. Let the mouse travel between them.
 const button=trigger.getBoundingClientRect(),pad=12;
 return x>=Math.min(button.left,box.left)-pad&&x<=Math.max(button.right,box.right)+pad
  &&y>=Math.min(button.top,box.top)-pad&&y<=Math.max(button.bottom,box.bottom)+pad;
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
 guide.hidden=true;guide.removeAttribute('data-side');
 menu.removeAttribute('data-guide-input');
 highlight(null);
}
function placeGuide(x,y,direction){
 guide.style.left=x+'px';guide.style.top=y+'px';
 if(direction)guide.dataset.side=direction;else guide.removeAttribute('data-side');
 guide.hidden=false;
 if(guideInput==='mouse')menu.dataset.guideInput='mouse';else menu.removeAttribute('data-guide-input');
}
function applyGuideFacing(now){
 const current=facing?.step(now),heading=current?.heading??-Math.PI/2;
 const turn=(heading+Math.PI/2)*180/Math.PI;
 arrow.setAttribute('transform','rotate('+turn+' 15 14)');
 // Align the rotated SVG tip with the mouse; render the art at its native size.
 const dpr=devicePixelRatio,snap=value=>Math.round(value*dpr)/dpr;
 avatar.style.left=snap(-26-19*Math.cos(heading))+'px';
 avatar.style.top=snap(-21-19*Math.sin(heading))+'px';
 avatar.style.setProperty('--cap-pose',current?.cap||'none');
 const gaze=avatar.querySelector('.pointer-gaze');
 gaze.style.translate=(current?.lookX||'0px')+' '+(current?.lookY||'0px');
 if(current?.turning)queueGuide();
}
function drawGuide(now){
 guideFrame=0;
 if(!menu.open||!playerSVG)return;
 applyGuideFacing(now);
 if(guideInput==='keyboard'&&pointed){
  const right=choices.indexOf(pointed)%2!==0;
  const x=tray.offsetLeft+pointed.offsetLeft+(right?8:pointed.offsetWidth-8);
  placeGuide(x,tray.offsetTop+pointed.offsetTop+pointed.offsetHeight/2-12,right?'right':'left');
  return;
 }
 if(!lastPointer)return;
 const {x,y}=lastPointer;
 const box=menu.getBoundingClientRect();
 // A modal dialog also receives backdrop pointer events. Leave that cursor alone.
 if(x<box.left||x>box.right||y<box.top||y>box.bottom){
  if(guideInput==='mouse'&&mayDismiss()&&(enteredMenu||!approaching(x,y,box)))closeAfterExit();
  hideGuide();return;
 }
 if(guideInput==='mouse'){if(mayDismiss())enteredMenu=true;clearDeparture()}
 const scaleX=menu.offsetWidth/box.width,scaleY=menu.offsetHeight/box.height;
 let direction='';
 if(pointed){
  const r=pointed.getBoundingClientRect(),target=r.left+r.width/2;
  const distance=target-x;
  direction=Math.abs(distance)>5?(distance>0?'right':'left'):(guide.dataset.side||(choices.indexOf(pointed)%2?'right':'left'));
 }
 placeGuide((x-box.left)*scaleX,(y-box.top)*scaleY,direction);
}
function queueGuide(){
 if(!guideFrame)guideFrame=requestAnimationFrame(drawGuide);
}
function moveGuide(event){
 if(!playerSVG||!menu.open)return;
 const current=event.target.closest('.game');
 const input=event.pointerType==='mouse'?'mouse':'touch';
 const x=event.clientX,y=event.clientY,choice=choices.includes(current)?current:null;
 if(input!=='mouse'||guideInput!=='mouse'||!headingOrigin)headingOrigin={x,y};
 else if(event.type==='pointermove'&&Math.hypot(x-headingOrigin.x,y-headingOrigin.y)>=2){
  facing?.steer(x-headingOrigin.x,y-headingOrigin.y,performance.now());
  headingOrigin={x,y};
 }
 guideInput=input;lastPointer={x,y};
 highlight(choice);trackIdle(choice,x,y,event.type==='pointerdown');
 queueGuide();
}
menu.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')moveGuide(event)});
menu.addEventListener('pointermove',event=>{
 event.stopPropagation();
 if(event.pointerType==='mouse'){deliberateMove=true;moveGuide(event)}
});
menu.addEventListener('pointerdown',event=>{event.stopPropagation();moveGuide(event)});
menu.addEventListener('pointerleave',event=>{
 if(event.pointerType!=='mouse')return;
 if(enteredMenu&&mayDismiss())closeAfterExit();
 if(guideInput==='mouse')hideGuide();
});
menu.addEventListener('animationend',event=>{
 if(event.target===menu&&event.animationName==='resurface'){menu.classList.add('settled');queueGuide()}
});
for(const choice of choices){
 choice.addEventListener('focus',()=>{
  if(!choice.matches(':focus-visible')&&guideInput!=='keyboard')return;
  cancelIdle();guideInput='keyboard';lastPointer=null;highlight(choice);queueGuide();
 });
}
menu.addEventListener('keydown',event=>{
 const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[event.key];
 if(!delta||event.altKey||event.metaKey||event.ctrlKey)return;
 const current=choices.indexOf(shadow.activeElement);
 const target=current<0?(pointed?choices.indexOf(pointed):0):(current+delta+choices.length)%choices.length;
 event.preventDefault();
 cancelIdle();guideInput='keyboard';lastPointer=null;highlight(choices[target]);
 choices[target].focus();queueGuide();
});
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let opening=0,splashEnd=0,hoverTimer=0,hoverBlocked=false;
function positionSplash(){
 const b=trigger.getBoundingClientRect(),r=stage.getBoundingClientRect();
 splash.style.left=(b.left+b.width/2-r.left)+'px';
 splash.style.top=(b.top+b.height/2-r.top)+'px';
}
function positionMenu(){
 const b=trigger.getBoundingClientRect();
 const mx=b.left+b.width/2,my=b.top+b.height/2;
 const verticalMargin=innerHeight<=220?8:14;
 const fitBottom=Math.max(verticalMargin,innerHeight-menu.offsetHeight-verticalMargin);
 menu.style.setProperty('--left',Math.max(14,Math.min(innerWidth-menu.offsetWidth-14,mx-78))+'px');
 menu.style.setProperty('--bottom',Math.min(fitBottom,Math.max(verticalMargin,innerHeight-my+26))+'px');
}
function burst(){
 splash.innerHTML='<svg class="crest" viewBox="0 0 104 54" aria-hidden="true"><path d="M3 43Q17 42 17 34 9 26 13 19 23 20 31 34 39 37 43 29 44 23 40 12 39 4 45 2 54 6 55 22 56 35 64 30 69 25 73 13 80 9 83 16 85 23 77 32 76 38 89 35 96 32 102 39 95 45 77 46 66 52 54 51 33 46 19 48Z" fill="#73d9d9" stroke="#d4fff0" stroke-width="2"/><path d="M12 41Q26 39 34 43 43 47 54 43 60 40 71 42 83 43 93 39" fill="none" stroke="#e7fff0" stroke-width="2" stroke-linecap="round"/></svg>';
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
function reveal(){
 opening=0;
 menu.classList.remove('settled');hideGuide();enteredMenu=false;deliberateMove=false;clearDeparture();
 menu.showModal();
 if(playerSVG)stage.setAttribute('data-daily-dive-open','');
 positionMenu();
}
function open(){
 if(menu.open||opening)return;
 clearTimeout(hoverTimer);
 hoverBlocked=true;
 positionSplash();trigger.setAttribute('aria-expanded','true');
 if(reduce.matches)reveal();
 else{
  burst();
  opening=setTimeout(reveal,210);
 }
}
trigger.addEventListener('pointerenter',event=>{
 if(event.pointerType!=='mouse'||hoverBlocked)return;
 clearTimeout(hoverTimer);
 // Ignore a mouse passing over the waterfall on its way to another room.
 hoverTimer=setTimeout(()=>{if(trigger.matches(':hover'))open()},125);
});
trigger.addEventListener('pointerleave',()=>{
 clearTimeout(hoverTimer);
 if(!menu.open&&!opening)hoverBlocked=false;
});
trigger.addEventListener('click',event=>{event.stopPropagation();open()});
shadow.querySelector('.tail').addEventListener('click',event=>{
 event.stopPropagation();open();
 const r=stage.getBoundingClientRect();
 splash.style.left=(event.clientX-r.left)+'px';splash.style.top=(event.clientY-r.top)+'px';
});
menu.addEventListener('click',event=>{
 event.stopPropagation();
 if(event.target!==menu)return;
 const r=menu.getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)menu.close();
});
menu.addEventListener('close',()=>{
 trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});
 clearTimeout(splashEnd);splash.replaceChildren();clearDeparture();enteredMenu=false;deliberateMove=false;hideGuide();stage.removeAttribute('data-daily-dive-open');
 // Escape leaves the pointer where it was. Wait for a genuine exit before opening again.
 requestAnimationFrame(()=>{if(!menu.open&&!trigger.matches(':hover'))hoverBlocked=false});
});
trigger.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&opening){
  clearTimeout(opening);opening=0;clearTimeout(splashEnd);splash.replaceChildren();trigger.setAttribute('aria-expanded','false');
  if(!trigger.matches(':hover'))hoverBlocked=false;
 }
});
window.addEventListener('resize',()=>{if(menu.open){positionMenu();queueGuide()}if(opening)positionSplash()},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&menu.open){cancelIdle();queueGuide()}});
})();

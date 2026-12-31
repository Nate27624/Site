// The one authored pointer avatar is reused by the scene and menus.
export function createCursorView(){
const cursor=document.createElement('span');cursor.id='layered-player';cursor.hidden=true;cursor.setAttribute('aria-hidden','true');cursor.dataset.drive='flight';cursor.innerHTML='<span class="bot-trail"></span><span class="bot-wheel bot-wheel-left"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-wheel bot-wheel-right"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-thruster"></span>';
cursor.insertAdjacentHTML('beforeend',`<svg class="pointer-pal" viewBox="0 0 35 36" width="35" height="36" style="position:absolute;left:0;top:0;overflow:visible;z-index:4" stroke="#241d31" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
 <g class="pointer-arrow" style="transform-origin:15px 14px;transform:rotate(var(--arrow-turn))">
  <path fill="#fffbed" d="M15 -5L30 23 19 20 19 30 11 30 11 20 0 23Z"/>
  <path fill="#86dcd4" stroke="none" d="M2 21L7 13 5 19 12 18 12 28 18 28 18 29 12 29 12 19Z M18 18L25 19 22 10 28 21Z"/>
 </g>
 <g transform="translate(4.5 0)">
  <path stroke="#ff9981" d="M4.7 17h1M16.3 16.7h1"/>
  <g class="pointer-gaze">
   <g class="pointer-eyes" fill="#232137" stroke="none">
    <rect x="5.6" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <rect x="12.4" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <circle fill="white" cx="6.7" cy="12.5" r=".65"/><circle fill="white" cx="13.5" cy="12.5" r=".65"/>
   </g>
   <path class="pointer-happy" opacity="0" d="M5.5 14.5Q7 10.5 9 14.5M12 14.5Q14 10.5 15.5 14.5" fill="none" stroke-width="1.7"/>
   <path d="M9.4 16.8Q10.8 18.6 12.1 16.7" fill="none" stroke-width="1.25"/>
  </g>
  <g style="transform:var(--cap-pose)"><g class="pointer-hat" stroke-width="1.45">
   <g transform="rotate(23 15 8)">
    <path d="M9 8L10 2Q14 -.8 20 2L21 8Z" fill="#d78949"/>
    <path d="M12 2.8L16 2" stroke="#ffdc8e"/>
    <path d="M10 5.5H20" stroke="#533348" stroke-width="2.4"/>
    <path fill="#ffce78" d="M6 7Q15 6 24 7L23 9Q14 10 7 9Z"/>
   </g>
  </g>
 </g>
 </g>
</svg>`);
 return cursor;
}

export function applyCursorFacing(cursor,angle){
 const dx=Math.cos(angle),dy=Math.sin(angle),side=Math.abs(dx);
 const set=(k,v)=>cursor.style.setProperty('--'+k,String(v));
 cursor.dataset.heading=String(angle*180/Math.PI);
 set('arrow-turn',(angle+Math.PI/2)+'rad');
 const lean=-Math.tanh(3*dx);
 set('cap-pose','translate('+(lean*5-4.5)+'px,'+(-1+Math.min(0,dy))+ 'px) rotate('+(lean*21-23)+'deg)');
 set('look-x',dx*.85+'px');set('look-y',dy*.55+'px');
 set('wheel-perspective',.52+.48*side);
 set('wheel-slant',16*dx*dy+'deg');
 set('hub-visible',side);set('tread-visible',1-side);
 set('left-wheel-scale',1-.16*Math.max(0,dx));
 set('right-wheel-scale',1+.16*Math.min(0,dx));
}
